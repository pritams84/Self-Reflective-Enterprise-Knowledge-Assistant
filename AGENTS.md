# AGENTS.md — Self-Reflective Enterprise Knowledge Assistant

## Stack & Runtime
- **Language / Framework:** Python 3.12 (`.venv/`), FastAPI, LangGraph (`StateGraph`), sync SQLAlchemy (`postgresql+psycopg://`), Alembic.
- **Databases:** Docker PostgreSQL 16 (`localhost:5433`, user `pritam`, db `ragdb`) + Docker Qdrant (`localhost:6333`, collection `enterprise_documents`, 768 dims, COSINE).
- **Local AI Models:** Host Ollama `qwen2.5:3b` (`http://localhost:11434`), `BAAI/bge-base-en-v1.5` embeddings, `BAAI/bge-reranker-base` cross-encoder reranker (CPU).
- **Web Search Fallback:** DuckDuckGo (`duckduckgo-search`, free, no API key) triggered after `MAX_RETRIEVAL_RETRIES=2` when `WEB_SEARCH_ENABLED=true`.
- **Frontend:** Deferred / out of scope for now.

## Key Conventions & Commands
- **Run Tests:** `.\.venv\Scripts\python.exe -m pytest backend\tests -c backend\pytest.ini -v` (18 tests across Phases 1–4 + 6).
- **Start Containers:** `docker compose up -d postgres qdrant`
- **Start API:** `.\.venv\Scripts\python.exe -m uvicorn app.main:app --app-dir backend --reload`
- **Run Evaluations:** `.\.venv\Scripts\python.exe evaluation\evaluate_retrieval.py` / `evaluate_faithfulness.py` / `benchmark.py`

## Canonical Specs
- REST Contracts: `context/API.md`
- Database Schema: `context/schema.md`
- Build Roadmap: `context/build-plan.md`
- Constraints & Guardrails: `context/constraint.md`
- GitHub Flow: `context/github-flow.md`
