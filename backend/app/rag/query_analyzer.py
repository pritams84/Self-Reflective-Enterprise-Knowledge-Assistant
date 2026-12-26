import re

from pydantic import BaseModel

from app.rag.ollama_client import call_ollama_chat, parse_json_safe

_GREETING_PATTERN = re.compile(
    r"^(hi|hello|hey|good\s+(morning|afternoon|evening)|thanks|thank\s+you|bye|ok|okay)[!.\s]*$",
    re.IGNORECASE,
)


class QueryAnalysisOutput(BaseModel):
    retrieval_required: bool = True


def analyze_query(query: str) -> bool:
    """Fast heuristic for greetings/chitchat; routes enterprise queries straight to retrieval."""
    cleaned = query.strip()
    if _GREETING_PATTERN.match(cleaned):
        return False
    if len(cleaned.split()) <= 2 and "?" not in cleaned and cleaned.lower() in {"hi", "hello", "hey", "yo"}:
        return False
    return True


def analyze_query_llm(query: str) -> bool:
    """Optional LLM-based query router (kept for ablation/fallback)."""
    system_prompt = (
        "You are a query router for an enterprise knowledge assistant. "
        "Decide if answering the user requires searching enterprise documents. "
        "Return JSON only: {\"retrieval_required\": true} or {\"retrieval_required\": false}. "
        "Only return false for simple greetings or chitchat."
    )
    raw = call_ollama_chat(system_prompt, f"Query: {query}", json_mode=True)
    parsed = parse_json_safe(raw)
    if parsed is None:
        return True
    try:
        return QueryAnalysisOutput.model_validate(parsed).retrieval_required
    except Exception:
        return True
