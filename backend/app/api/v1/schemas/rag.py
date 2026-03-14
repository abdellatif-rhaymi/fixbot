"""
Schémas Pydantic pour API RAG
"""
from typing import Optional, List, Dict, Any
from pydantic import BaseModel, Field


class QueryRequest(BaseModel):
    """Requête de recherche"""
    query: str = Field(..., description="Question ou recherche")
    user_id: Optional[str] = Field(None, description="ID utilisateur pour personnalisation")
    sources: Optional[List[str]] = Field(
        None, 
        description="Sources à consulter (documentation, tickets, etc.)"
    )
    top_k: int = Field(5, ge=1, le=20, description="Nombre de résultats")
    enable_reranking: bool = Field(True, description="Activer reranking")
    enable_recency_boost: bool = Field(True, description="Booster contenus récents")
    user_role: Optional[str] = Field(None, description="Rôle utilisateur")
    department: Optional[str] = Field(None, description="Département")


class SearchResult(BaseModel):
    """Résultat de recherche"""
    content: str
    source: str
    title: Optional[str] = None
    score: float
    metadata: Dict[str, Any] = {}


class QueryResponse(BaseModel):
    """Réponse complète"""
    query: str
    results: List[SearchResult]
    context: str = Field(..., description="Contexte formaté pour LLM")
    sources_used: List[str]
    processing_time_ms: float
    total_found: int


class KnowledgeBaseStats(BaseModel):
    """Statistiques base de connaissances"""
    total_documents: Optional[int] = None
    embedding_model: str
    embedding_dimensions: int
    top_k_default: int
    reranking_enabled: bool
    recency_boost_enabled: bool
    store_type: Optional[str] = None