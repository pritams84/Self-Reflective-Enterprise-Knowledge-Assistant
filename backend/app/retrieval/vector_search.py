import uuid
from typing import Any, Dict, List

from qdrant_client.models import FieldCondition, Filter, MatchAny

from app.core.config import settings
from app.database.qdrant import get_qdrant_client
from app.ingestion.embedder import embed_texts


def search_vectors(
    query: str,
    authorized_document_ids: List[uuid.UUID],
    top_k: int = settings.retrieval_top_k,
) -> List[Dict[str, Any]]:
    """Semantic search in Qdrant filtered strictly to authorized_document_ids."""
    if not authorized_document_ids:
        return []

    query_vector = embed_texts([query])[0]
    doc_id_strs = [str(d) for d in authorized_document_ids]

    qdrant = get_qdrant_client()
    results = qdrant.query_points(
        collection_name=settings.qdrant_collection,
        query=query_vector,
        query_filter=Filter(
            must=[FieldCondition(key="document_id", match=MatchAny(any=doc_id_strs))]
        ),
        limit=top_k,
        with_payload=True,
    )

    hits: List[Dict[str, Any]] = []
    for pt in results.points:
        payload = pt.payload or {}
        hits.append(
            {
                "chunk_id": payload.get("chunk_id", str(pt.id)),
                "document_id": payload.get("document_id"),
                "filename": payload.get("filename"),
                "page_number": payload.get("page_number"),
                "section": payload.get("section"),
                "content": payload.get("content", ""),
                "score": float(pt.score) if pt.score is not None else 0.0,
            }
        )
    return hits
