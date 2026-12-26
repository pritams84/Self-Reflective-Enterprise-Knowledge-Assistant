# 0001. Phase 0 project scaffolding and local infrastructure

**Date**: 2026-12-26
**Status**: Accepted

## Summary

This decision sets the Phase 0 scaffolding and local runtime setup for the Self Reflective Enterprise Knowledge Assistant. We will manage Python dependencies with `pip` and `requirements.txt` inside a virtual environment, manage database schema changes with Alembic, and run PostgreSQL and Qdrant in Docker while running the FastAPI backend on the host machine alongside host Ollama (`qwen2.5:3b`). This gives fast code reload and direct local model access without container networking friction.

## Context

The project specifications in `context/` define a Python 3.12 backend using FastAPI, LangGraph, sync SQLAlchemy (`postgresql+psycopg://`), PostgreSQL 15+, Qdrant (`enterprise_documents`), and local Ollama (`qwen2.5:3b`) plus `BAAI/bge-base-en-v1.5` and `BAAI/bge-reranker-base`. The React frontend is deferred for now.

Before creating the repository skeleton in Phase 0, three operational choices needed to be settled: how Python dependencies are managed, how PostgreSQL migrations are tracked, and whether the FastAPI server runs inside Docker or directly on the Windows host during development. Leaving these open would cause inconsistent environment setup and slower iteration on Windows.

## Options considered

### Option 1: Hybrid local dev with pip, venv, and Alembic

Run PostgreSQL and Qdrant in Docker Compose with persistent volumes, while running FastAPI in a local Python 3.12 virtual environment (`pip` with `requirements.txt`) and Alembic migrations against `localhost:5432` and `localhost:6333`. Ollama runs natively on the host at `http://localhost:11434`.

**Pros**:
- Instant FastAPI code reload on Windows without Docker bind mount lag.
- Direct `localhost:11434` access to host Ollama without `host.docker.internal` issues.
- Zero extra Python tooling beyond standard `venv` and `pip`.

**Cons**:
- Developers must activate the local `.venv` when running backend commands outside Docker.

### Option 2: Full Docker Compose with Poetry or uv

Containerize FastAPI alongside PostgreSQL and Qdrant from day one, using Poetry or `uv` for dependency locking and raw SQL init scripts for database tables.

**Pros**:
- Identical container environment for the API server and databases.
- Faster dependency resolution with `uv`.

**Cons**:
- Slower Windows file watch reload and HuggingFace model cache setup inside containers.
- Raw SQL init scripts do not track incremental schema changes cleanly across Phases 1 to 4.

## Decision

**Chosen option**: Option 1: Hybrid local dev with pip, venv, and Alembic

We will scaffold Phase 0 using `pip` with a Python 3.12 `.venv` and `requirements.txt`, Alembic for versioned PostgreSQL migrations, and a hybrid local setup where PostgreSQL and Qdrant run in Docker Compose while FastAPI and Ollama run on the host (with a `backend` Dockerfile included for containerized runs).

## Rationale

This option matches `context/build-plan.md` and `context/deployment.md` with minimal friction on Windows 11. Running PostgreSQL and Qdrant in Docker isolates database state and ports (`5432` and `6333`), while running FastAPI natively in `.venv` avoids Docker bind mount overhead and connects directly to host Ollama (`qwen2.5:3b`). Alembic provides clean, reversible migrations as tables evolve from Phase 1 through Phase 4.

## Proposed stack

| Layer | Choice | Reason |
|---|---|---|
| Language | Python 3.12 | Matches installed runtime and `context/build-plan.md` |
| Dependency manager | `pip` + `.venv` + `requirements.txt` | Built into Python with zero extra tools required |
| Framework | FastAPI + LangGraph | Async REST APIs with conditional RAG workflow orchestration |
| Primary DB | PostgreSQL 15+ (Docker) + sync SQLAlchemy (`psycopg`) | Stores metadata, permissions, FTS (`tsvector`), and audit logs |
| Migrations | Alembic | Versioned schema evolution across Phases 1 to 4 |
| Vector DB | Qdrant (Docker, `enterprise_documents`) | Stores 768 dimensional `BAAI/bge-base-en-v1.5` vectors |
| Local LLM & Models | Host Ollama (`qwen2.5:3b`) + local BGE embeddings/reranker | Zero cost, zero rate limits, and 100% private local inference |
| Testing | `pytest` + `httpx` | Configured in Phase 0 so every phase is verified as built |

## Consequences

- `docker-compose.yml` will define `postgres`, `qdrant`, and `backend` (with `extra_hosts` and `hf_cache` volume for optional full container runs).
- `.env` for local hybrid dev will point `DATABASE_URL`, `QDRANT_URL`, and `OLLAMA_BASE_URL` to `localhost`.
- A `backend/alembic/` configuration will be initialized in Phase 0 so Phase 1 models can be migrated immediately.

## Follow-up

- Confirm this spec to mark it `Accepted`, then run `/develop` on Phase 0 to scaffold the repository files and start `postgres` and `qdrant`.
