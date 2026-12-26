from pydantic import BaseModel

from app.rag.ollama_client import call_ollama_chat, parse_json_safe


class RewriteOutput(BaseModel):
    rewritten_query: str


def rewrite_query(original_query: str, attempt: int) -> str:
    """Reformulate a query for corrective retrieval (CRAG)."""
    system_prompt = (
        "You are a search query rewriter for enterprise documents. "
        "Previous retrieval failed. Rewrite the query with clearer keywords and synonyms. "
        "Return JSON only: {\"rewritten_query\": \"...\"}."
    )
    raw = call_ollama_chat(
        system_prompt,
        f"Original query (retry #{attempt}): {original_query}",
        json_mode=True,
    )
    parsed = parse_json_safe(raw)
    if parsed:
        try:
            rewritten = RewriteOutput.model_validate(parsed).rewritten_query.strip()
            if rewritten:
                return rewritten
        except Exception:
            pass
    return original_query
