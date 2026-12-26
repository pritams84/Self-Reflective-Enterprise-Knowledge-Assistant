import json
import time
from typing import Any, Dict, Optional

import httpx

from app.core.config import settings
from app.core.exceptions import AppException

_DEFAULT_OPENAI_COMPAT_URLS = {
    "groq": "https://api.groq.com/openai/v1",
    "openrouter": "https://openrouter.ai/api/v1",
}


def get_openai_compat_base_url() -> str:
    """Resolve the OpenAI-compatible base URL for cloud providers."""
    if settings.llm_api_base_url:
        return settings.llm_api_base_url.rstrip("/")
    return _DEFAULT_OPENAI_COMPAT_URLS.get(settings.llm_provider.lower(), "").rstrip("/")


def call_ollama_chat(
    system_prompt: str,
    user_prompt: str,
    json_mode: bool = False,
) -> str:
    """Call configured LLM provider (ollama, groq, or openrouter) with optional JSON mode."""
    provider = settings.llm_provider.lower().strip()

    if provider in ("groq", "openrouter"):
        if not settings.llm_api_key:
            raise AppException(
                503,
                "DEPENDENCY_UNAVAILABLE",
                f"LLM_API_KEY is not configured for provider '{provider}'",
            )
        base_url = get_openai_compat_base_url()
        payload: Dict[str, Any] = {
            "model": settings.llm_model,
            "messages": [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ],
            "temperature": 0.1,
        }
        if json_mode:
            payload["response_format"] = {"type": "json_object"}

        headers = {
            "Authorization": f"Bearer {settings.llm_api_key}",
            "Content-Type": "application/json",
        }
        try:
            last_exc: Optional[Exception] = None
            for attempt in range(4):
                resp = httpx.post(
                    f"{base_url}/chat/completions",
                    headers=headers,
                    json=payload,
                    timeout=float(settings.llm_timeout_seconds),
                )
                if resp.status_code == 429 and attempt < 3:
                    retry_after = resp.headers.get("retry-after")
                    delay = float(retry_after) if retry_after and retry_after.replace(".", "", 1).isdigit() else (2.0 * (2**attempt))
                    time.sleep(min(delay, 12.0))
                    continue
                resp.raise_for_status()
                return resp.json()["choices"][0]["message"]["content"].strip()
            raise last_exc or RuntimeError("Groq rate limit exceeded")
        except Exception as exc:
            raise AppException(503, "DEPENDENCY_UNAVAILABLE", f"LLM provider error ({provider}): {exc}")

    # Default: local Ollama
    payload = {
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
