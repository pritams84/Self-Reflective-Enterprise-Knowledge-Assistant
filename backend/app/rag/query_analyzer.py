from pydantic import BaseModel

from app.rag.ollama_client import call_ollama_chat, parse_json_safe


class QueryAnalysisOutput(BaseModel):
    retrieval_required: bool = True


def analyze_query(query: str) -> bool:
    """Decide whether external enterprise document retrieval is required."""
    system_prompt = (
        "You are a query router for an enterprise knowledge assistant. "
        "Decide if answering the user requires searching enterprise documents. "
        "Return JSON only: {\"retrieval_required\": true} or {\"retrieval_required\": false}. "
        "Only return false for simple greetings or chitchat."
    )
    raw = call_ollama_chat(system_prompt, f"Query: {query}", json_mode=True)
    parsed = parse_json_safe(raw)
    if parsed is None:
        return True  # Conservative fallback
    try:
        return QueryAnalysisOutput.model_validate(parsed).retrieval_required
    except Exception:
        return True
