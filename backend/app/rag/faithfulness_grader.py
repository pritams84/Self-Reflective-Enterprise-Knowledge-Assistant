from typing import Any, Dict, List, Tuple

from pydantic import BaseModel

from app.rag.ollama_client import call_ollama_chat, parse_json_safe


class FaithfulnessOutput(BaseModel):
    result: str = "FAILED"


class CombinedVerificationOutput(BaseModel):
    faithfulness: str = "FAILED"
    answer_relevance: str = "IRRELEVANT"


def verify_answer_combined(
    query: str,
    answer: str,
    chunks: List[Dict[str, Any]],
) -> Tuple[str, str]:
    """Verify both faithfulness and answer relevance in one LLM call."""
    if not chunks or not answer.strip():
        return "FAILED", "IRRELEVANT"

    joined = "\n\n".join(c["content"][:400] for c in chunks)
    system_prompt = (
        "You are a strict RAG answer verifier. Perform two checks and return JSON only:\n"
        "1. faithfulness: 'PASSED' if EVERY factual claim in Answer is directly supported by <context>, else 'FAILED'.\n"
        "2. answer_relevance: 'RELEVANT' if Answer directly addresses the Question, else 'IRRELEVANT'.\n"
        'Return JSON only: {"faithfulness": "PASSED|FAILED", "answer_relevance": "RELEVANT|IRRELEVANT"}.'
    )
    user_prompt = f"Question:\n{query}\n\nAnswer:\n{answer}\n\n<context>\n{joined}\n</context>"

    raw = call_ollama_chat(system_prompt, user_prompt, json_mode=True)
    parsed = parse_json_safe(raw)
    if parsed is None:
        return "FAILED", "IRRELEVANT"
    try:
        out = CombinedVerificationOutput.model_validate(parsed)
        faith = "PASSED" if out.faithfulness.upper().strip() == "PASSED" else "FAILED"
        rel = "RELEVANT" if out.answer_relevance.upper().strip() == "RELEVANT" else "IRRELEVANT"
        return faith, rel
    except Exception:
        return "FAILED", "IRRELEVANT"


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
