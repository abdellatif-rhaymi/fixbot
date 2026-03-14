"""
Modèles de données pour le RAG
"""
from dataclasses import dataclass, field
from typing import Optional, Dict, Any, List
from datetime import datetime
from enum import Enum


class KnowledgeSource(Enum):
    DOCUMENTATION = "documentation"
    KNOWLEDGE_BASE = "knowledge_base"
    TICKETS = "tickets"
    ENTERPRISE_DATA = "enterprise_data"
    CODE_SNIPPETS = "code_snippets"


@dataclass
class DocumentChunk:
    """Chunk de document vectorisé"""
    id: str
    content: str
    source: KnowledgeSource
    metadata: Dict[str, Any] = field(default_factory=dict)
    embedding: Optional[List[float]] = None
    score: float = 0.0
    
    # Métadonnées temporelles
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None
    
    # Contexte
    title: Optional[str] = None
    url: Optional[str] = None
    author: Optional[str] = None
    
    def to_vector_store_format(self) -> Dict:
        """Format pour stockage vectoriel"""
        return {
            "id": self.id,
            "content": self.content,
            "embedding": self.embedding,
            "metadata": {
                "source": self.source.value,
                "title": self.title,
                "url": self.url,
                "author": self.author,
                "created_at": self.created_at.isoformat() if self.created_at else None,
                **self.metadata
            }
        }


@dataclass
class RetrievedChunk(DocumentChunk):
    """Chunk récupéré avec score de pertinence"""
    retrieval_score: float = 0.0
    rerank_score: Optional[float] = None
    distance: Optional[float] = None  # Distance vectorielle
    
    def final_score(self) -> float:
        """Score final combiné"""
        if self.rerank_score is not None:
            return 0.7 * self.rerank_score + 0.3 * self.retrieval_score
        return self.retrieval_score


@dataclass
class RAGQuery:
    """Requête RAG enrichie"""
    query: str
    user_id: Optional[str] = None
    session_id: Optional[str] = None
    
    # Filtres
    sources: Optional[List[KnowledgeSource]] = None
    time_range_days: Optional[int] = None
    metadata_filters: Dict[str, Any] = field(default_factory=dict)
    
    # Contexte utilisateur
    user_role: Optional[str] = None
    department: Optional[str] = None
    skill_level: Optional[str] = None  # beginner, intermediate, advanced
    
    # Options
    top_k: int = 5
    enable_reranking: bool = True
    enable_recency_boost: bool = True


@dataclass
class RAGResponse:
    """Réponse du système RAG"""
    query: str
    chunks: List[RetrievedChunk]
    context_string: str  # Contexte formaté pour LLM
    sources_used: List[KnowledgeSource]
    total_chunks_found: int
    processing_time_ms: float
    
    # Métadonnées
    reranking_applied: bool = False
    recency_boost_applied: bool = False
    
    def to_prompt_context(self, max_length: int = 4000) -> str:
        """Formate pour injection dans prompt"""
        context_parts = []
        for i, chunk in enumerate(self.chunks[:5], 1):
            source_label = f"[{chunk.source.value}]"
            if chunk.title:
                source_label += f" {chunk.title}"
            context_parts.append(
                f"{source_label}\n{chunk.content}\n"
            )
        
        full_context = "\n---\n".join(context_parts)
        if len(full_context) > max_length:
            full_context = full_context[:max_length] + "...[truncated]"
        
        return full_context