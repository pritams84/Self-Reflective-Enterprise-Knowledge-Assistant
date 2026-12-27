# 0023. Tavily Primary Web Search with Free Fallback

**Date**: 2026-12-27
**Status**: Accepted

## Summary

This spec upgrades CRAG web search fallback (`backend/app/retrieval/web_search.py`) to use the Tavily Search REST API via `httpx` when `TAVILY_API_KEY` is configured, while keeping DuckDuckGo and Wikipedia as automatic zero key fallbacks. Zero new Python dependencies or database migrations are required.

## Context

DuckDuckGo text search returns short 1 to 2 line website descriptions that frequently fail strict RAG faithfulness checks on real time or broad questions. Tavily is purpose built for RAG and returns extracted page content, improving answer grounding and citation quality.

## Requirements

**User stories**:
- As a user, I want web fallback searches to return rich, accurate evidence so that out of scope questions receive grounded answers with valid sources.

**Acceptance criteria**:
- **AC-1**: `Settings` (`backend/app/core/config.py`) adds `tavily_api_key: str = ""` loaded from `.env` (with empty placeholder in `.env.example`).
- **AC-2**: `search_web_duckduckgo` (`backend/app/retrieval/web_search.py`) calls `POST https://api.tavily.com/search` via `httpx` first whenever `settings.tavily_api_key` is non empty, formatting results into standard `web_search` citation chunks.
- **AC-3**: If `tavily_api_key` is empty or Tavily fails/returns zero results, `search_web_duckduckgo` falls back seamlessly to `DDGS` -> `httpx` DuckDuckGo -> Wikipedia.
- **AC-4**: Live test with `"What is todays weather in Mumbai?"` (or similar real time query) returns `COMPLETED` with `hybrid+web` and verified citations, and `pytest backend/tests/test_phase4.py` passes.

## Decision

**Chosen option**: Call Tavily Search REST API directly with `httpx` inside `web_search.py`, keeping `DDGS` -> `httpx` DuckDuckGo -> Wikipedia as automatic fallbacks.

## Build plan

1. **Add `tavily_api_key` setting** in `backend/app/core/config.py`, `.env`, and `.env.example`. Satisfies **AC-1**.
2. **Add `_search_tavily` helper** in `backend/app/retrieval/web_search.py` and call it first when `tavily_api_key` is set. Satisfies **AC-2, AC-3**.
3. **Deploy to `rag_backend` and verify** with live query + `pytest backend/tests/test_phase4.py`. Satisfies **AC-4**.
