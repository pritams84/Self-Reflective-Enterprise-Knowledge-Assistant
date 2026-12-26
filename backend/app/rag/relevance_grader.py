from typing import Any, Dict, List, Tuple

from pydantic import BaseModel

from app.rag.ollama_client import call_ollama_chat, parse_json_safe


class BatchRelevanceOutput(BaseModel):
    relevant_indices: List[int] = []


def grade_relevance_batch(
    query: str,
    chunks: List[Dict[str, Any]],
) -> Tuple[List[Dict[str, Any]], str]:
    """Batch-grade top-K chunks in a single LLM call; returns (relevant_chunks, quality)."""
    if not chunks:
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
        return [], "IRRELEVANT"  # Conservative fallback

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
