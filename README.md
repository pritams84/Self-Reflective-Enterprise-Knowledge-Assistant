# Self-Reflective Enterprise Knowledge Assistant

A modular RAG system combining **Hybrid Search**, **Cross-Encoder Reranking**, **Self-RAG**, **Corrective RAG (CRAG)**, and **LangGraph** orchestration.

## Local Development (Hybrid Mode)

1. Ensure **Docker Desktop** and **Ollama** (`ollama pull qwen2.5:3b`) are running.
2. Start PostgreSQL and Qdrant:
   ```powershell
   docker compose up -d postgres qdrant
   ```
3. Activate the Python 3.12 virtual environment and start FastAPI:
   ```powershell
   .\.venv\Scripts\Activate.ps1
   uvicorn app.main:app --app-dir backend --reload
   ```
4. Run tests:
   ```powershell
   pytest backend/tests
   ```
