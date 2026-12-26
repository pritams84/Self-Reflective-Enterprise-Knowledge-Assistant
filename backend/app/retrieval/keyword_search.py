import uuid
from typing import Any, Dict, List

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.database.models import Document, DocumentChunk


def search_keywords(
    db: Session,
    query: str,
    authorized_document_ids: List[uuid.UUID],
    top_k: int = settings.retrieval_top_k,
) -> List[Dict[str, Any]]:
    """PostgreSQL Full-Text Search (tsvector) filtered strictly to authorized_document_ids."""
    if not authorized_document_ids or not query.strip():
        return []

    ts_query = func.plainto_tsquery("english", query)
    rank = func.ts_rank_cd(DocumentChunk.search_vector, ts_query)

    stmt = (
        select(DocumentChunk, Document.filename, rank.label("rank"))
        .join(Document, Document.id == DocumentChunk.document_id)
        .where(DocumentChunk.document_id.in_(authorized_document_ids))
        .where(DocumentChunk.search_vector.op("@@")(ts_query))
        .order_by(rank.desc())
        .limit(top_k)
    )

    rows = db.execute(stmt).all()
    hits: List[Dict[str, Any]] = []
    for chunk, filename, score in rows:
        hits.append(
            {
                "chunk_id": str(chunk.id),
                "document_id": str(chunk.document_id),
                "filename": filename,
                "page_number": chunk.page_number,
                "section": chunk.section,
                "content": chunk.content,
                "score": float(score or 0.0),
            }
        )
    return hits
