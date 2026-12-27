import html
import logging
import re
import uuid
from typing import Any, Dict, List

import httpx
from duckduckgo_search import DDGS

from app.core.config import settings

logger = logging.getLogger(__name__)


def _search_tavily(query: str, max_results: int) -> List[Dict[str, Any]]:
    """Primary RAG-optimized web search via Tavily REST API when TAVILY_API_KEY is set."""
    api_key = (settings.tavily_api_key or "").strip()
    if not api_key:
        return []
    hits: List[Dict[str, Any]] = []
    try:
        resp = httpx.post(
            "https://api.tavily.com/search",
            json={
                "api_key": api_key,
                "query": query,
                "max_results": max_results,
                "search_depth": "basic",
                "include_answer": True,
            },
            timeout=10.0,
        )
        resp.raise_for_status()
        data = resp.json()
        for item in (data.get("results") or [])[:max_results]:
            content = (item.get("content") or "").strip()
            url = item.get("url") or "web"
            title = (item.get("title") or "Web Result")[:255]
            if not content:
                continue
            hits.append(
                {
                    "chunk_id": str(uuid.uuid4()),
                    "document_id": "web_search",
                    "filename": url,
                    "page_number": None,
                    "section": title,
                    "content": content,
                    "score": float(item.get("score") or 1.0),
                }
            )
    except Exception as exc:
        logger.warning("Tavily web search failed (%s); falling back", exc)
    return hits


def _fallback_httpx_duckduckgo(query: str, max_results: int) -> List[Dict[str, Any]]:
    """Lightweight httpx fallback if DDGS/primp fails."""
    hits: List[Dict[str, Any]] = []
    try:
        resp = httpx.post(
            "https://html.duckduckgo.com/html/",
            data={"q": query},
            headers={"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"},
            timeout=10.0,
            follow_redirects=True,
        )
        resp.raise_for_status()
        text = resp.text
        links = re.findall(
            r'<a[^>]+class="result__a"[^>]+href="([^"]+)"[^>]*>(.*?)</a>',
            text,
            flags=re.DOTALL,
        )
        snippets = re.findall(
            r'<a[^>]+class="result__snippet"[^>]*>(.*?)</a>',
            text,
            flags=re.DOTALL,
        )
        for idx, (href, raw_title) in enumerate(links[:max_results]):
            title = html.unescape(re.sub(r"<[^>]+>", "", raw_title)).strip()[:255] or "Web Result"
            body = ""
            if idx < len(snippets):
                body = html.unescape(re.sub(r"<[^>]+>", "", snippets[idx])).strip()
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
    except Exception as exc:
        logger.warning("DuckDuckGo httpx fallback failed: %s", exc)
    return hits


def _fallback_wikipedia_search(query: str, max_results: int) -> List[Dict[str, Any]]:
    """Reliable zero-key Wikipedia search fallback when DuckDuckGo blocks/returns empty."""
    hits: List[Dict[str, Any]] = []
    try:
        resp = httpx.get(
            "https://en.wikipedia.org/w/api.php",
            params={
                "action": "query",
                "list": "search",
                "srsearch": query,
                "srlimit": max_results,
                "format": "json",
                "utf8": 1,
            },
            headers={"User-Agent": "EnterpriseKnowledgeAssistant/1.0"},
            timeout=10.0,
        )
        resp.raise_for_status()
        for item in resp.json().get("query", {}).get("search", [])[:max_results]:
            title = (item.get("title") or "Wikipedia").strip()[:255]
            snippet = html.unescape(re.sub(r"<[^>]+>", "", item.get("snippet") or "")).strip()
            if not snippet:
                continue
            slug = title.replace(" ", "_")
            hits.append(
                {
                    "chunk_id": str(uuid.uuid4()),
                    "document_id": "web_search",
                    "filename": f"https://en.wikipedia.org/wiki/{slug}",
                    "page_number": None,
                    "section": title,
                    "content": snippet,
                    "score": 1.0,
                }
            )
    except Exception as exc:
        logger.warning("Wikipedia fallback failed: %s", exc)
    return hits


def search_web_duckduckgo(
    query: str,
    max_results: int = settings.web_search_max_results,
) -> List[Dict[str, Any]]:
    """Fallback CRAG web search using DuckDuckGo (no API key required)."""
    if not query.strip():
        return []

    hits = _search_tavily(query, max_results)
    if hits:
        return hits

    hits = []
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
        if hits:
            return hits
    except Exception as exc:
        logger.warning("DDGS web search failed (%s); trying httpx fallback", exc)

    hits = _fallback_httpx_duckduckgo(query, max_results)
    if hits:
        return hits
    return _fallback_wikipedia_search(query, max_results)
