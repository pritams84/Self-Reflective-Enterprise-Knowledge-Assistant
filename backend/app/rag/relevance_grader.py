from typing import Any, Dict, List, Tuple

from pydantic import BaseModel

from app.rag.ollama_client import call_ollama_chat, parse_json_safe


class BatchRelevanceOutput(BaseModel):
    relevant_indices: List[int] = []


def grade_relevance_batch(
    query: str,
    chunks: List[Dict[str, Any]],
) -> Tuple[List[Dict[str, Any]], str]:
    """Use reranker scores as a fast gate; call LLM only for borderline chunks."""
    if not chunks:
        return [], "IRRELEVANT"

    scores = [c.get("rerank_score") for c in chunks]
    if all(s is not None for s in scores):
        max_score = max(scores)  # type: ignore[type-var]
        if max_score >= 1.0:
            relevant = [c for c in chunks if (c.get("rerank_score") or 0.0) >= 0.0] or chunks[:2]
            quality = "RELEVANT" if len(relevant) == len(chunks) else "PARTIAL"
            return relevant, quality
        if max_score <= -3.0:
            return [], "IRRELEVANT"

    numbered = "\n\n".join(
        f"[{i}] {c['content'][:500]}" for i, c in enumerate(chunks)
    )
    system_prompt = (
        "You are a document relevance grader. Given a query and numbered <context> chunks, "
        "return JSON with the 0-based indices of chunks that contain relevant evidence to answer the query: "
        "{\"relevant_indices\": [0, 2]}."
    )
    user_prompt = f"Query: {query}\n\n<context>\n{numbered}\n</context>"

    raw = call_ollama_chat(system_prompt, user_prompt, json_mode=True)
    parsed = parse_json_safe(raw)
    if parsed is None:
        return [], "IRRELEVANT"

    try:
        out = BatchRelevanceOutput.model_validate(parsed)
        valid_indices = {i for i in out.relevant_indices if 0 <= i < len(chunks)}
        relevant = [chunks[i] for i in sorted(valid_indices)]
    except Exception:
        return [], "IRRELEVANT"

    if not relevant:
        return [], "IRRELEVANT"
    quality = "RELEVANT" if len(relevant) == len(chunks) else "PARTIAL"
    return relevant, quality
