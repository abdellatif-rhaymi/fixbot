"""
Configuration du système RAG
"""
from pydantic_settings import BaseSettings
from typing import List, Dict
from enum import Enum


class VectorStoreType(Enum):
    CHROMA = "chroma"
    VERTEX_AI = "vertex_ai"
    PINECONE = "pinecone"
    QDRANT = "qdrant"


class RAGConfig(BaseSettings):
    """Configuration RAG"""
    
    # Embedding
    EMBEDDING_MODEL: str = "text-embedding-005"
    EMBEDDING_DIMENSIONS: int = 768
    EMBEDDING_BATCH_SIZE: int = 100
    
    # Vector Store
    VECTOR_STORE_TYPE: VectorStoreType = VectorStoreType.CHROMA  # Local dev
    VERTEX_AI_INDEX_ENDPOINT: str = ""
    VERTEX_AI_INDEX: str = ""
    
    # Chroma (local/SQLite)
    CHROMA_PERSIST_DIRECTORY: str = "./data/chroma_db"
    CHROMA_COLLECTION_NAME: str = "fixbot_knowledge"
    
    # Retrieval
    TOP_K_DEFAULT: int = 5
    TOP_K_MAX: int = 20
    SIMILARITY_THRESHOLD: float = 0.7
    
    # Reranking
    RERANKING_ENABLED: bool = True
    RERANKING_MODEL: str = "cross-encoder/ms-marco-MiniLM-L-6-v2"
    RERANKING_TOP_K: int = 10
    
    # Sources disponibles
    ENABLED_SOURCES: List[str] = [
        "documentation",
        "knowledge_base", 
        "tickets",
        "enterprise_data",
        "code_snippets"
    ]
    
    # Boost temporel
    RECENCY_BOOST_ENABLED: bool = True
    RECENCY_DAYS_THRESHOLD: int = 90
    RECENCY_BOOST_FACTOR: float = 1.2
    
    class Config:
        env_prefix = "RAG_"


# Configuration par source
SOURCE_CONFIG: Dict[str, Dict] = {
    "documentation": {
        "description": "Documentation technique produit",
        "weight": 1.0,
        "recency_sensitive": True,
        "chunk_size": 1000,
        "chunk_overlap": 200
    },
    "knowledge_base": {
        "description": "Articles résolus support",
        "weight": 1.2,  # Plus important
        "recency_sensitive": True,
        "chunk_size": 800,
        "chunk_overlap": 150
    },
    "tickets": {
        "description": "Historique tickets support",
        "weight": 1.1,
        "recency_sensitive": True,
        "chunk_size": 600,
        "chunk_overlap": 100
    },
    "enterprise_data": {
        "description": "Données CRM, workflows, permissions",
        "weight": 0.9,
        "recency_sensitive": False,
        "chunk_size": 500,
        "chunk_overlap": 50
    },
    "code_snippets": {
        "description": "Exemples code, configurations",
        "weight": 1.0,
        "recency_sensitive": False,
        "chunk_size": 1200,
        "chunk_overlap": 300
    }
}


rag_config = RAGConfig()