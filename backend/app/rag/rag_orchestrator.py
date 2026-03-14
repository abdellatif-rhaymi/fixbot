"""
Orchestrateur RAG complet
Coordonne embedding, retrieval, reranking et génération contexte
"""
import asyncio
import logging
import time
from typing import List, Optional, Dict, Any
from datetime import datetime, timedelta

from app.rag.config import rag_config, SOURCE_CONFIG
from app.rag.models import (
    RAGQuery, RAGResponse, RetrievedChunk, 
    DocumentChunk, KnowledgeSource
)
from app.rag.embedding_service import get_embedding_service
from app.rag.vector_store import get_vector_store, BaseVectorStore
from app.rag.document_processor import DocumentProcessor


logger = logging.getLogger(__name__)


class RAGOrchestrator:
    """
    Orchestrateur RAG intelligent
    - Recherche parallèle multi-sources
    - Reranking cross-encoder
    - Boost temporel
    - Déduplication
    """
    
    def __init__(self):
        self.embedding_service = None
        self.vector_store: Optional[BaseVectorStore] = None
        self.processor = DocumentProcessor()
        self._initialized = False
        
        # Cache pour résultats fréquents (TTL 5 min)
        self._cache = {}
        self._cache_ttl = 300
    
    async def initialize(self):
        """Initialise les services"""
        if self._initialized:
            return
        
        self.embedding_service = await get_embedding_service()
        self.vector_store = await get_vector_store()
        
        self._initialized = True
        logger.info("RAG Orchestrator initialisé")
    
    async def query(self, rag_query: RAGQuery) -> RAGResponse:
        """
        Exécute requête RAG complète
        
        Flux:
        1. Génération embedding requête
        2. Recherche parallèle multi-sources
        3. Fusion et normalisation scores
        4. Reranking (optionnel)
        5. Boost temporel (optionnel)
        6. Déduplication
        7. Formatage contexte
        """
        start_time = time.time()
        
        await self.initialize()
        
        # 1. Embedding requête
        query_embedding = await self.embedding_service.embed_query(rag_query.query)
        
        # 2. Déterminer sources à consulter
        sources = rag_query.sources or [
            KnowledgeSource(s) for s in rag_config.ENABLED_SOURCES
        ]
        
        # 3. Recherche parallèle
        search_tasks = [
            self._search_source(source, query_embedding, rag_query)
            for source in sources
        ]
        results_by_source = await asyncio.gather(*search_tasks)
        
        # 4. Fusion et normalisation
        all_chunks = []
        for source, chunks in zip(sources, results_by_source):
            # Normalisation par source (poids configuré)
            weight = SOURCE_CONFIG.get(source.value, {}).get("weight", 1.0)
            for chunk in chunks:
                chunk.retrieval_score *= weight
                all_chunks.append(chunk)
        
        # Tri initial par score
        all_chunks.sort(key=lambda x: x.retrieval_score, reverse=True)
        
        # 5. Reranking (si activé et assez de résultats)
        reranking_applied = False
        if rag_query.enable_reranking and len(all_chunks) > 3:
            all_chunks = await self._rerank(rag_query.query, all_chunks)
            reranking_applied = True
        
        # 6. Boost temporel
        recency_boost_applied = False
        if rag_query.enable_recency_boost:
            all_chunks = self._apply_recency_boost(all_chunks)
            recency_boost_applied = True
        
        # 7. Déduplication et sélection finale
        final_chunks = self._deduplicate_and_select(
            all_chunks, 
            rag_query.top_k
        )
        
        # 8. Construction réponse
        processing_time = (time.time() - start_time) * 1000
        
        response = RAGResponse(
            query=rag_query.query,
            chunks=final_chunks,
            context_string=self._format_context(final_chunks),
            sources_used=list(set(c.source for c in final_chunks)),
            total_chunks_found=len(all_chunks),
            processing_time_ms=processing_time,
            reranking_applied=reranking_applied,
            recency_boost_applied=recency_boost_applied
        )
        
        logger.info(
            f"RAG Query: '{rag_query.query[:50]}...' | "
            f"Sources: {len(sources)} | "
            f"Results: {len(final_chunks)}/{len(all_chunks)} | "
            f"Time: {processing_time:.1f}ms"
        )
        
        return response
    
    async def _search_source(
        self,
        source: KnowledgeSource,
        query_embedding: List[float],
        rag_query: RAGQuery
    ) -> List[RetrievedChunk]:
        """Recherche sur une source spécifique avec filtres"""
        
        # Construction filtres
        filters = {"source": source.value}
        
        # Filtre temporel
        if rag_query.time_range_days:
            cutoff_date = datetime.utcnow() - timedelta(
                days=rag_query.time_range_days
            )
            filters["date_after"] = cutoff_date.isoformat()
        
        # Filtres métadonnées additionnels
        if rag_query.metadata_filters:
            filters.update(rag_query.metadata_filters)
        
        # Filtres spécifiques utilisateur
        if source == KnowledgeSource.ENTERPRISE_DATA and rag_query.user_id:
            filters["user_id"] = rag_query.user_id
        
        try:
            chunks = await self.vector_store.search(
                query_embedding=query_embedding,
                top_k=rag_config.TOP_K_MAX,  # Récupère plus pour reranking
                filters=filters if filters else None
            )
            
            # Taggage source
            for chunk in chunks:
                chunk.source = source
            
            return chunks
            
        except Exception as e:
            logger.error(f"Erreur recherche source {source.value}: {e}")
            return []
    
    async def _rerank(
        self,
        query: str,
        chunks: List[RetrievedChunk]
    ) -> List[RetrievedChunk]:
        """
        Reranking avec cross-encoder (simplifié)
        En production: utiliser modèle dédié comme BGE-reranker
        """
        # Simulation reranking: ajustement score basé sur mots-clés
        query_terms = set(query.lower().split())
        
        for chunk in chunks:
            chunk_terms = set(chunk.content.lower().split())
            term_overlap = len(query_terms & chunk_terms)
            
            # Bonus pour overlap termes exacts
            bonus = min(term_overlap * 0.05, 0.3)
            chunk.rerank_score = chunk.retrieval_score + bonus
        
        # Retri par rerank_score
        chunks.sort(key=lambda x: x.rerank_score or 0, reverse=True)
        
        return chunks
    
    def _apply_recency_boost(self, chunks: List[RetrievedChunk]) -> List[RetrievedChunk]:
        """Applique boost aux contenus récents"""
        now = datetime.utcnow()
        threshold = timedelta(days=rag_config.RECENCY_DAYS_THRESHOLD)
        
        for chunk in chunks:
            if chunk.created_at:
                age = now - chunk.created_at
                
                if age < timedelta(days=30):
                    # Très récent: boost maximal
                    boost = rag_config.RECENCY_BOOST_FACTOR
                elif age < threshold:
                    # Récent: boost linéaire dégressif
                    days_old = age.days
                    boost = 1.0 + (rag_config.RECENCY_BOOST_FACTOR - 1.0) * \
                           (1 - days_old / rag_config.RECENCY_DAYS_THRESHOLD)
                else:
                    # Ancien: pas de boost
                    boost = 1.0
                
                # Application boost au score final
                if chunk.rerank_score:
                    chunk.rerank_score *= boost
                else:
                    chunk.retrieval_score *= boost
        
        # Retri
        chunks.sort(
            key=lambda x: x.rerank_score or x.retrieval_score, 
            reverse=True
        )
        
        return chunks
    
    def _deduplicate_and_select(
        self,
        chunks: List[RetrievedChunk],
        top_k: int
    ) -> List[RetrievedChunk]:
        """
        Déduplication sémantique et sélection finale
        """
        if not chunks:
            return []
        
        final = [chunks[0]]
        
        for chunk in chunks[1:]:
            if len(final) >= top_k:
                break
            
            # Vérifier duplication avec chunks déjà sélectionnés
            is_duplicate = False
            for selected in final:
                similarity = self._calculate_similarity(chunk.content, selected.content)
                
                if similarity > 0.85:  # Seuil duplication
                    is_duplicate = True
                    
                    # Garder meilleur score si très similaire
                    current_score = chunk.rerank_score or chunk.retrieval_score
                    selected_score = selected.rerank_score or selected.retrieval_score
                    
                    if current_score > selected_score:
                        final[final.index(selected)] = chunk
                    break
            
            if not is_duplicate:
                final.append(chunk)
        
        return final
    
    def _calculate_similarity(self, text1: str, text2: str) -> float:
        """
        Calcul similarité simple (Jaccard sur n-grams)
        En production: utiliser embeddings pour similarité sémantique
        """
        # Tokenization simple
        def get_ngrams(text, n=3):
            words = text.lower().split()
            return set(' '.join(words[i:i+n]) for i in range(len(words)-n+1))
        
        ngrams1 = get_ngrams(text1)
        ngrams2 = get_ngrams(text2)
        
        if not ngrams1 or not ngrams2:
            return 0.0
        
        intersection = len(ngrams1 & ngrams2)
        union = len(ngrams1 | ngrams2)
        
        return intersection / union if union > 0 else 0.0
    
    def _format_context(self, chunks: List[RetrievedChunk]) -> str:
        """Formate chunks pour injection dans prompt LLM"""
        context_parts = []
        
        for i, chunk in enumerate(chunks, 1):
            # En-tête avec source et score
            header = f"[{i}] Source: {chunk.source.value}"
            if chunk.title:
                header += f" | {chunk.title}"
            
            score = chunk.rerank_score or chunk.retrieval_score
            header += f" (pertinence: {score:.2f})"
            
            # Contenu
            content = chunk.content.strip()
            
            context_parts.append(f"{header}\n{content}\n")
        
        return "\n---\n".join(context_parts)
    
    async def index_documents(
        self,
        chunks: List[DocumentChunk],
        batch_size: int = 100
    ):
        """
        Indexe documents dans vector store
        Utilisé pour initialisation/mise à jour base
        """
        await self.initialize()
        
        # Génération embeddings par batch
        total = len(chunks)
        for i in range(0, total, batch_size):
            batch = chunks[i:i + batch_size]
            
            # Embeddings
            texts = [c.content for c in batch]
            embeddings = await self.embedding_service.embed_batch(
                texts,
                task_type="RETRIEVAL_DOCUMENT"
            )
            
            # Association
            for chunk, embedding in zip(batch, embeddings):
                chunk.embedding = embedding
            
            # Indexation
            await self.vector_store.add_documents(batch)
            
            logger.info(f"Indexé: {min(i+batch_size, total)}/{total}")
        
        logger.info(f"Indexation complète: {total} documents")
    
    async def get_stats(self) -> Dict[str, Any]:
        """Statistiques système RAG"""
        await self.initialize()
        
        store_stats = await self.vector_store.get_stats()
        
        return {
            **store_stats,
            "embedding_model": rag_config.EMBEDDING_MODEL,
            "embedding_dimensions": rag_config.EMBEDDING_DIMENSIONS,
            "top_k_default": rag_config.TOP_K_DEFAULT,
            "reranking_enabled": rag_config.RERANKING_ENABLED,
            "recency_boost_enabled": rag_config.RECENCY_BOOST_ENABLED
        }


# Singleton
_orchestrator: Optional[RAGOrchestrator] = None

async def get_rag_orchestrator() -> RAGOrchestrator:
    """Retourne instance singleton"""
    global _orchestrator
    if _orchestrator is None:
        _orchestrator = RAGOrchestrator()
    return _orchestrator


# Fonction utilitaire pour requête rapide
async def rag_query(
    query: str,
    user_id: Optional[str] = None,
    top_k: int = 5
) -> RAGResponse:
    """Requête RAG simplifiée"""
    orchestrator = await get_rag_orchestrator()
    
    rag_q = RAGQuery(
        query=query,
        user_id=user_id,
        top_k=top_k
    )
    
    return await orchestrator.query(rag_q)