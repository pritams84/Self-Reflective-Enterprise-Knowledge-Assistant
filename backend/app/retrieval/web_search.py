import uuid
from typing import Any, Dict, List

from duckduckgo_search import DDGS

from app.core.config import settings


def search_web_duckduckgo(
    query: str,
    max_results: int = settings.web_search_max_results,
) -> List[Dict[str, Any]]:
    """Fallback CRAG web search using DuckDuckGo (no API key required)."""
    if not query.strip():
        return []

    hits: List[Dict[str, Any]] = []
    try:
        with DDGS() as ddgs:
            results = ddgs.text(query, max_results=max_results)
            for item in results or []:
                body = (item.get("body") or "").strip()
                href = item.get("href") or "web"
                title = (item.get("title") or "Web Result")[:255]
                if not body:
                    continue
                hits.append(
                    {
                        "chunk_id": str(uuid.uuid4()),
                        "document_id": "web_search",
                        "filename": href,
                        "page_number": None,
                        "section": title,
                        "content": body,
                        "score": 1.0,
                    }
                )
    except Exception:
        return []
    return hits
