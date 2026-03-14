"""
Service de génération d'embeddings
Utilise Vertex AI ou API Gemini directement
"""
import asyncio
import logging
from typing import List, Optional
from functools import lru_cache

from google import genai
from google.genai import types
from tenacity import retry, stop_after_attempt, wait_exponential

from app.config import settings
from app.rag.config import rag_config


logger = logging.getLogger(__name__)


class EmbeddingService:
    """
    Service de génération d'embeddings
    Supporte batching et caching
    """
    
    def __init__(self):
        self.client = genai.Client(
            api_key=settings.GOOGLE_API_KEY,
            vertexai=False
        )
        self.model = rag_config.EMBEDDING_MODEL
        self._cache = {}  # Cache simple LRU
        self._batch_semaphore = asyncio.Semaphore(5)  # Limite concurrence
    
    @retry(
        stop=stop_after_attempt(3),
        wait=wait_exponential(multiplier=1, min=2, max=10)
    )
    async def embed_text(
        self,
        text: str,
        task_type: str = "RETRIEVAL_QUERY"
    ) -> List[float]:
        """
        Génère embedding pour un texte
        
        Args:
            text: Texte à embedder
            task_type: Type de tâche (RETRIEVAL_QUERY, RETRIEVAL_DOCUMENT, etc.)
        """
        # Cache check
        cache_key = f"{text}:{task_type}"
        if cache_key in self._cache:
            return self._cache[cache_key]
        
        try:
            result = await self.client.aio.models.embed_content(
                model=self.model,
                contents=text,
                config=types.EmbedContentConfig(
                    task_type=task_type,
                    output_dimensionality=rag_config.EMBEDDING_DIMENSIONS
                )
            )
            
            embedding = result.embeddings[0].values
            
            # Cache (limité à 1000 entrées)
            if len(self._cache) < 1000:
                self._cache[cache_key] = embedding
            
            return embedding
            
        except Exception as e:
            logger.error(f"Erreur embedding: {e}")
            raise
    
    async def embed_batch(
        self,
        texts: List[str],
        task_type: str = "RETRIEVAL_DOCUMENT",
        batch_size: int = 100
    ) -> List[List[float]]:
        """
        Génère embeddings par batch pour optimiser les appels API
        """
        all_embeddings = []
        
        # Traitement par batch
        for i in range(0, len(texts), batch_size):
            batch = texts[i:i + batch_size]
            
            async with self._batch_semaphore:
                try:
                    # Appel API batch
                    result = await self.client.aio.models.embed_content(
                        model=self.model,
                        contents=batch,  # Liste de textes
                        config=types.EmbedContentConfig(
                            task_type=task_type,
                            output_dimensionality=rag_config.EMBEDDING_DIMENSIONS
                        )
                    )
                    
                    batch_embeddings = [e.values for e in result.embeddings]
                    all_embeddings.extend(batch_embeddings)
                    
                    logger.debug(f"Batch embeddings générés: {len(batch)}")
                    
                except Exception as e:
                    logger.error(f"Erreur batch embedding: {e}")
                    # Fallback: embed un par un
                    for text in batch:
                        emb = await self.embed_text(text, task_type)
                        all_embeddings.append(emb)
        
        return all_embeddings
    
    async def embed_query(self, query: str) -> List[float]:
        """Embedding optimisé pour requête"""
        return await self.embed_text(query, task_type="RETRIEVAL_QUERY")
    
    async def embed_document(self, text: str) -> List[float]:
        """Embedding optimisé pour document"""
        return await self.embed_text(text, task_type="RETRIEVAL_DOCUMENT")
    
    def clear_cache(self):
        """Vide le cache"""
        self._cache.clear()


# Singleton
_embedding_service: Optional[EmbeddingService] = None

async def get_embedding_service() -> EmbeddingService:
    """Retourne instance singleton"""
    global _embedding_service
    if _embedding_service is None:
        _embedding_service = EmbeddingService()
    return _embedding_service