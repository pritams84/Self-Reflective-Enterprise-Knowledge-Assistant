import uuid
from typing import Any, Dict, List

from sqlalchemy.orm import Session

from app.core.config import settings
from app.retrieval.fusion import reciprocal_rank_fusion
from app.retrieval.keyword_search import search_keywords
from app.retrieval.reranker import rerank_chunks
from app.retrieval.vector_search import search_vectors


def hybrid_search(
    db: Session,
    query: str,
    authorized_document_ids: List[uuid.UUID],
    retrieval_top_k: int = settings.retrieval_top_k,
    rerank_top_k: int = settings.rerank_top_k,
) -> List[Dict[str, Any]]:
    """Execute authorized hybrid search (Qdrant + PostgreSQL FTS + RRF + CrossEncoder)."""
    if not authorized_document_ids:
        return []

    vector_hits = search_vectors(query, authorized_document_ids, top_k=retrieval_top_k)
    keyword_hits = search_keywords(db, query, authorized_document_ids, top_k=retrieval_top_k)
    fused = reciprocal_rank_fusion(vector_hits, keyword_hits)
    return rerank_chunks(query, fused, top_k=rerank_top_k)
