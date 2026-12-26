import json
from typing import Any, Dict, Optional

import httpx

from app.core.config import settings
from app.core.exceptions import AppException


def call_ollama_chat(
    system_prompt: str,
    user_prompt: str,
    json_mode: bool = False,
) -> str:
    """Call host Ollama /api/chat with optional JSON format mode."""
    payload: Dict[str, Any] = {
        "model": settings.llm_model,
        "messages": [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_prompt},
        ],
        "stream": False,
    }
    if json_mode:
        payload["format"] = "json"

    try:
        resp = httpx.post(
            f"{settings.ollama_base_url}/api/chat",
            json=payload,
            timeout=float(settings.llm_timeout_seconds),
        )
        resp.raise_for_status()
        return resp.json()["message"]["content"].strip()
    except Exception as exc:
        raise AppException(503, "DEPENDENCY_UNAVAILABLE", f"LLM provider error: {exc}")


def parse_json_safe(raw: str) -> Optional[Dict[str, Any]]:
    """Parse JSON safely, returning None on malformed output."""
    try:
        data = json.loads(raw)
        return data if isinstance(data, dict) else None
    except Exception:
        return None
