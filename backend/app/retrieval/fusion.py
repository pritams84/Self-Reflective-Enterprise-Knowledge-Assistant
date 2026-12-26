from typing import Any, Dict, List

from app.core.config import settings


def reciprocal_rank_fusion(
    vector_hits: List[Dict[str, Any]],
    keyword_hits: List[Dict[str, Any]],
    k: int = settings.rrf_k,
) -> List[Dict[str, Any]]:
    """Combine vector and keyword hits using Reciprocal Rank Fusion (RRF)."""
    scores: Dict[str, float] = {}
    docs_by_id: Dict[str, Dict[str, Any]] = {}

    for rank, item in enumerate(vector_hits, start=1):
        cid = item["chunk_id"]
        docs_by_id[cid] = item
        scores[cid] = scores.get(cid, 0.0) + 1.0 / (k + rank)

    for rank, item in enumerate(keyword_hits, start=1):
        cid = item["chunk_id"]
        if cid not in docs_by_id:
            docs_by_id[cid] = item
        scores[cid] = scores.get(cid, 0.0) + 1.0 / (k + rank)

    sorted_ids = sorted(scores.keys(), key=lambda cid: scores[cid], reverse=True)
    fused: List[Dict[str, Any]] = []
    for cid in sorted_ids:
        entry = dict(docs_by_id[cid])
        entry["rrf_score"] = scores[cid]
        fused.append(entry)
    return fused
