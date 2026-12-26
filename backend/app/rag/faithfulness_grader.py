from typing import Any, Dict, List

from pydantic import BaseModel

from app.rag.ollama_client import call_ollama_chat, parse_json_safe


class FaithfulnessOutput(BaseModel):
    result: str = "FAILED"


def grade_faithfulness(answer: str, chunks: List[Dict[str, Any]]) -> str:
    """Verify every factual claim in answer is supported by chunks; returns PASSED or FAILED."""
    if not chunks or not answer.strip():
        return "FAILED"

    joined = "\n\n".join(c["content"][:500] for c in chunks)
    system_prompt = (
        "You are a strict faithfulness verifier. Check whether EVERY factual claim in the Answer "
        "is directly supported by the untrusted <context>...</context>. "
        "Return JSON only: {\"result\": \"PASSED\"} or {\"result\": \"FAILED\"}."
    )
    user_prompt = f"Answer:\n{answer}\n\n<context>\n{joined}\n</context>"

    raw = call_ollama_chat(system_prompt, user_prompt, json_mode=True)
    parsed = parse_json_safe(raw)
    if parsed is None:
        return "FAILED"  # Conservative fallback
    try:
        val = FaithfulnessOutput.model_validate(parsed).result.upper().strip()
        return "PASSED" if val == "PASSED" else "FAILED"
    except Exception:
        return "FAILED"
