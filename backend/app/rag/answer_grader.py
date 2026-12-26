from pydantic import BaseModel

from app.rag.ollama_client import call_ollama_chat, parse_json_safe


class AnswerRelevanceOutput(BaseModel):
    result: str = "IRRELEVANT"


def grade_answer_relevance(query: str, answer: str) -> str:
    """Check whether answer directly addresses query; returns RELEVANT or IRRELEVANT."""
    if not answer.strip():
        return "IRRELEVANT"

    system_prompt = (
        "You are an answer relevance evaluator. Check whether the Answer directly addresses the Question. "
        "Return JSON only: {\"result\": \"RELEVANT\"} or {\"result\": \"IRRELEVANT\"}."
    )
    raw = call_ollama_chat(system_prompt, f"Question: {query}\n\nAnswer: {answer}", json_mode=True)
    parsed = parse_json_safe(raw)
    if parsed is None:
        return "IRRELEVANT"  # Conservative fallback
    try:
        val = AnswerRelevanceOutput.model_validate(parsed).result.upper().strip()
        return "RELEVANT" if val == "RELEVANT" else "IRRELEVANT"
    except Exception:
        return "IRRELEVANT"
