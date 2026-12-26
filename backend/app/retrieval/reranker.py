from functools import lru_cache
from typing import Any, Dict, List

from sentence_transformers import CrossEncoder

from app.core.config import settings


@lru_cache(maxsize=1)
def get_reranker() -> CrossEncoder:
    """Load and cache the cross-encoder reranker."""
    return CrossEncoder(settings.reranker_model, device=settings.embedding_device)


def rerank_chunks(
    query: str,
    chunks: List[Dict[str, Any]],
    top_k: int = settings.rerank_top_k,
) -> List[Dict[str, Any]]:
    """Rerank candidate chunks using BAAI/bge-reranker-base."""
    if not chunks:
        return []

    reranker = get_reranker()
    pairs = [(query, c["content"]) for c in chunks]
    scores = reranker.predict(pairs)

    scored = []
    for chunk, score in zip(chunks, scores):
        entry = dict(chunk)
        entry["rerank_score"] = float(score)
        scored.append(entry)

    scored.sort(key=lambda x: x["rerank_score"], reverse=True)
    return scored[:top_k]
