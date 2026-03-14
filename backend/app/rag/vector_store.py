"""
Interface et implémentations des bases vectorielles
Supporte Chroma (local) et Vertex AI (cloud)
"""
import uuid
import logging
from abc import ABC, abstractmethod
from typing import List, Optional, Dict, Any
from datetime import datetime

import chromadb
from chromadb.config import Settings as ChromaSettings

from app.rag.config import rag_config, VectorStoreType
from app.rag.models import DocumentChunk, KnowledgeSource, RetrievedChunk


logger = logging.getLogger(__name__)


class BaseVectorStore(ABC):
    """Interface abstraite pour vector store"""
    
    @abstractmethod
    async def add_documents(self, chunks: List[DocumentChunk]) -> None:
        """Ajoute des documents"""
        pass
    
    @abstractmethod
    async def search(
        self,
        query_embedding: List[float],
        top_k: int = 5,
        filters: Optional[Dict] = None
    ) -> List[RetrievedChunk]:
        """Recherche par similarité"""
        pass
    
    @abstractmethod
    async def delete_by_source(self, source: KnowledgeSource) -> None:
        """Supprime tous les documents d'une source"""
        pass
    
    @abstractmethod
    async def get_stats(self) -> Dict[str, Any]:
        """Statistiques de la collection"""
        pass


class ChromaVectorStore(BaseVectorStore):
    """
    Implémentation ChromaDB (local/persisté)
    Idéal pour développement et déploiements légers
    """
    
    def __init__(self):
        self.client = chromadb.PersistentClient(
            path=rag_config.CHROMA_PERSIST_DIRECTORY,
            settings=ChromaSettings(
                anonymized_telemetry=False
            )
        )
        self.collection = self.client.get_or_create_collection(
            name=rag_config.CHROMA_COLLECTION_NAME,
            metadata={"hnsw:space": "cosine"}
        )
        logger.info(f"ChromaDB initialisé: {rag_config.CHROMA_PERSIST_DIRECTORY}")
    
    async def add_documents(self, chunks: List[DocumentChunk]) -> None:
        """Ajoute documents à Chroma"""
        if not chunks:
            return
        
        # Préparation données
        ids = [c.id for c in chunks]
        documents = [c.content for c in chunks]
        embeddings = [c.embedding for c in chunks if c.embedding]
        metadatas = []
        
        for chunk in chunks:
            meta = {
                "source": chunk.source.value,
                "title": chunk.title or "",
                "url": chunk.url or "",
                "author": chunk.author or "",
                "created_at": chunk.created_at.isoformat() if chunk.created_at else "",
                **chunk.metadata
            }
            metadatas.append(meta)
        
        # Insertion par batch
        batch_size = 100
        for i in range(0, len(chunks), batch_size):
            end_idx = min(i + batch_size, len(chunks))
            
            self.collection.add(
                ids=ids[i:end_idx],
                documents=documents[i:end_idx],
                embeddings=embeddings[i:end_idx] if embeddings else None,
                metadatas=metadatas[i:end_idx]
            )
            
            logger.debug(f"Batch ajouté: {i}-{end_idx}")
        
        logger.info(f"{len(chunks)} documents ajoutés à Chroma")
    
    async def search(
        self,
        query_embedding: List[float],
        top_k: int = 5,
        filters: Optional[Dict] = None
    ) -> List[RetrievedChunk]:
        """Recherche vectorielle Chroma"""
        # Conversion filtres pour Chroma
        where_clause = None
        if filters:
            where_clause = self._build_chroma_filter(filters)
        
        results = self.collection.query(
            query_embeddings=[query_embedding],
            n_results=top_k,
            where=where_clause,
            include=["documents", "metadatas", "distances"]
        )
        
        # Conversion en RetrievedChunk
        chunks = []
        if results["ids"] and results["ids"][0]:
            for i, doc_id in enumerate(results["ids"][0]):
                metadata = results["metadatas"][0][i] if results["metadatas"] else {}
                
                chunk = RetrievedChunk(
                    id=doc_id,
                    content=results["documents"][0][i],
                    source=KnowledgeSource(metadata.get("source", "documentation")),
                    metadata={k: v for k, v in metadata.items() if k not in ["source"]},
                    score=1.0 - results["distances"][0][i],  # Conversion distance -> score
                    retrieval_score=1.0 - results["distances"][0][i],
                    distance=results["distances"][0][i],
                    title=metadata.get("title"),
                    url=metadata.get("url"),
                    author=metadata.get("author"),
                    created_at=datetime.fromisoformat(metadata["created_at"]) if metadata.get("created_at") else None
                )
                chunks.append(chunk)
        
        return chunks
    
    def _build_chroma_filter(self, filters: Dict) -> Dict:
        """Construit filtre Chroma à partir de filtres génériques"""
        chroma_filter = {}
        
        if "source" in filters:
            chroma_filter["source"] = {"$eq": filters["source"]}
        
        if "date_after" in filters:
            chroma_filter["created_at"] = {"$gte": filters["date_after"]}
        
        return chroma_filter if chroma_filter else None
    
    async def delete_by_source(self, source: KnowledgeSource) -> None:
        """Supprime par source"""
        self.collection.delete(
            where={"source": {"$eq": source.value}}
        )
        logger.info(f"Documents supprimés pour source: {source.value}")
    
    async def get_stats(self) -> Dict[str, Any]:
        """Statistiques collection"""
        count = self.collection.count()
        return {
            "total_documents": count,
            "collection_name": rag_config.CHROMA_COLLECTION_NAME,
            "store_type": "chroma"
        }


class VertexAIVectorStore(BaseVectorStore):
    """
    Implémentation Vertex AI Vector Search (cloud)
    Pour production à grande échelle
    """
    
    def __init__(self):
        from google.cloud import aiplatform
        
        aiplatform.init(
            project=rag_config.GOOGLE_CLOUD_PROJECT,
            location=rag_config.GOOGLE_CLOUD_LOCATION
        )
        
        self.index_endpoint = aiplatform.MatchingEngineIndexEndpoint(
            index_endpoint_name=rag_config.VERTEX_AI_INDEX_ENDPOINT
        )
        self.deployed_index_id = rag_config.VERTEX_AI_INDEX
        
        logger.info("Vertex AI Vector Search initialisé")
    
    async def add_documents(self, chunks: List[DocumentChunk]) -> None:
        """
        Pour Vertex AI, l'indexation se fait généralement
        via batch job ou streaming update
        """
        # Implémentation avec streaming index update
        # ou appel à Cloud Function d'indexation
        logger.info(f"{len(chunks)} documents à indexer (Vertex AI)")
        # TODO: Implémenter streaming update
    
    async def search(
        self,
        query_embedding: List[float],
        top_k: int = 5,
        filters: Optional[Dict] = None
    ) -> List[RetrievedChunk]:
        """Recherche Vertex AI Matching Engine"""
        # Conversion filtres en namespace (restricts)
        restricts = None
        if filters and filters.get("source"):
            restricts = [{"namespace": "source", "allow": [filters["source"]]}]
        
        response = self.index_endpoint.find_neighbors(
            deployed_index_id=self.deployed_index_id,
            queries=[query_embedding],
            num_neighbors=top_k,
            restrictions=restricts
        )
        
        # Conversion résultats
        chunks = []
        for neighbor in response[0]:  # Premier query
            # Récupération métadonnées depuis datapoint
            datapoint = neighbor.datapoint
            
            chunk = RetrievedChunk(
                id=datapoint.datapoint_id,
                content=datapoint.metadata.get("content", ""),
                source=KnowledgeSource(datapoint.metadata.get("source", "documentation")),
                metadata={k: v for k, v in datapoint.metadata.items() 
                         if k not in ["content", "source"]},
                distance=neighbor.distance,
                retrieval_score=1.0 / (1.0 + neighbor.distance),  # Conversion
                title=datapoint.metadata.get("title"),
                url=datapoint.metadata.get("url")
            )
            chunks.append(chunk)
        
        return chunks
    
    async def delete_by_source(self, source: KnowledgeSource) -> None:
        """Suppression par filtre"""
        # Vertex AI ne supporte pas suppression directe par filtre
        # Nécessite re-indexation ou soft delete
        logger.warning("Delete by source non implémenté pour Vertex AI")
    
    async def get_stats(self) -> Dict[str, Any]:
        """Statistiques index"""
        return {
            "index_endpoint": rag_config.VERTEX_AI_INDEX_ENDPOINT,
            "deployed_index": rag_config.VERTEX_AI_INDEX,
            "store_type": "vertex_ai"
        }


def create_vector_store() -> BaseVectorStore:
    """Factory pour créer le vector store approprié"""
    if rag_config.VECTOR_STORE_TYPE == VectorStoreType.CHROMA:
        return ChromaVectorStore()
    elif rag_config.VECTOR_STORE_TYPE == VectorStoreType.VERTEX_AI:
        return VertexAIVectorStore()
    else:
        raise ValueError(f"Type non supporté: {rag_config.VECTOR_STORE_TYPE}")


# Singleton
_vector_store: Optional[BaseVectorStore] = None

async def get_vector_store() -> BaseVectorStore:
    """Retourne instance singleton"""
    global _vector_store
    if _vector_store is None:
        _vector_store = create_vector_store()
    return _vector_store