"""
API Endpoints pour le système RAG
"""
from typing import Optional, List
from fastapi import APIRouter, Depends, HTTPException, Query

from app.rag.rag_orchestrator import get_rag_orchestrator, RAGOrchestrator
from app.rag.models import RAGQuery, RAGResponse, KnowledgeSource
from app.api.v1.schemas.rag import (
    QueryRequest,
    QueryResponse,
    SearchResult,
    KnowledgeBaseStats
)


router = APIRouter(prefix="/rag", tags=["RAG"])


@router.post("/query", response_model=QueryResponse)
async def query_knowledge_base(
    request: QueryRequest,
    orchestrator: RAGOrchestrator = Depends(get_rag_orchestrator)
):
    """
    Requête sur la base de connaissances
    """
    try:
        rag_query = RAGQuery(
            query=request.query,
            user_id=request.user_id,
            sources=[KnowledgeSource(s) for s in request.sources] if request.sources else None,
            top_k=request.top_k or 5,
            enable_reranking=request.enable_reranking,
            enable_recency_boost=request.enable_recency_boost,
            user_role=request.user_role,
            department=request.department
        )
        
        result = await orchestrator.query(rag_query)
        
        return QueryResponse(
            query=result.query,
            results=[
                SearchResult(
                    content=chunk.content,
                    source=chunk.source.value,
                    title=chunk.title,
                    score=chunk.rerank_score or chunk.retrieval_score,
                    metadata=chunk.metadata
                )
                for chunk in result.chunks
            ],
            context=result.context_string,
            sources_used=[s.value for s in result.sources_used],
            processing_time_ms=result.processing_time_ms,
            total_found=result.total_chunks_found
        )
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/search")
async def search_get(
    q: str = Query(..., description="Requête de recherche"),
    source: Optional[str] = Query(None, description="Filtrer par source"),
    top_k: int = Query(5, ge=1, le=20),
    orchestrator: RAGOrchestrator = Depends(get_rag_orchestrator)
):
    """
    Recherche simple GET (pour tests rapides)
    """
    sources = [source] if source else None
    
    request = QueryRequest(
        query=q,
        sources=sources,
        top_k=top_k
    )
    
    return await query_knowledge_base(request, orchestrator)


@router.get("/stats", response_model=KnowledgeBaseStats)
async def get_stats(
    orchestrator: RAGOrchestrator = Depends(get_rag_orchestrator)
):
    """
    Statistiques de la base de connaissances
    """
    stats = await orchestrator.get_stats()
    return KnowledgeBaseStats(**stats)


@router.post("/index")
async def index_documents(
    documents: List[str],  # Liste de textes à indexer
    source: str = "documentation",
    orchestrator: RAGOrchestrator = Depends(get_rag_orchestrator)
):
    """
    Endpoint pour indexer nouveaux documents (admin)
    """
    from app.rag.models import DocumentChunk
    import uuid
    
    chunks = [
        DocumentChunk(
            id=str(uuid.uuid4()),
            content=doc,
            source=KnowledgeSource(source),
            metadata={"indexed_via": "api"}
        )
        for doc in documents
    ]
    
    await orchestrator.index_documents(chunks)
    
    return {"indexed": len(chunks)}