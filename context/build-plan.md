# Step-by-Step & Phase-by-Phase Build Plan
## Self-Reflective Enterprise Knowledge Assistant

**Version:** 1.0  
**Target Stack:** Python 3.12, FastAPI, LangGraph, PostgreSQL, Qdrant, Ollama (`qwen2.5:3b`), `BAAI/bge-base-en-v1.5`, `BAAI/bge-reranker-base` *(Frontend deferred / out of scope for now)*  
**Aligned With:** `objective.md`, `architecture.md`, `trd.md`, `low-level-system-design.md`, `API.md`, `schema.md`, `constraint.md`, `feature.md`, `testing.md`, `accuracy.md`, `deployment.md`

---

> **Canonical Layout & Roadmap:** `build-plan.md` defines the canonical repository layout (`backend/app/...`) and phase roadmap (Phases 0–6), superseding earlier layout/phase sketches in `architecture.md`, `trd.md`, and `low-level-system-design.md`.

## Build Strategy

Follow an **incremental, verifiable build** approach:
1. Stand up infrastructure and database foundations first.
2. Ship a working **Baseline RAG MVP** (Phase 3) before adding **Self-RAG + CRAG** intelligence (Phase 4).
3. Verify each phase with automated tests before moving to the next.

---

## Phase 0 — Project Scaffolding & Local Infrastructure

**Goal:** Create the repository structure and confirm PostgreSQL, Qdrant, and Ollama (`qwen2.5:3b`) are reachable.

### Steps
1. **Create Root Files:**
   - `.gitignore`, `.env.example`, `.env`, `README.md`, `docker-compose.yml` (`postgres`, `qdrant`, `backend`).
2. **Create `backend/` & `tests/` Skeleton:**
   - `backend/requirements.txt`, `backend/Dockerfile`, `backend/app/` (`api/routes/`, `core/`, `ingestion/`, `retrieval/`, `rag/`, `graph/`, `database/repositories/`, `services/`, `schemas/`), and `backend/tests/` (`pytest` configured upfront so every phase is verified as it is built).
3. **Create `evaluation/` & `data/` Skeletons:**
   - Create `evaluation/` and `data/uploads/` (skipping `frontend/` as it is deferred).
4. **Verify Infrastructure:**
   - Start `postgres` and `qdrant` via `docker compose up -d postgres qdrant`.
   - Confirm Ollama is serving `qwen2.5:3b` on `http://localhost:11434`.

**Exit Criteria:** `postgres` (`:5432`), `qdrant` (`:6333`), and `ollama` (`:11434`) are healthy and reachable.

---

## Phase 1 — Database Schema, Auth, RBAC & Health API

**Goal:** Implement persistent metadata storage, JWT authentication, and system health checks.

### Steps
1. **Core Configuration & Logging (`core/`):**
   - Implement `config.py` (Pydantic settings from `.env`), `logging.py` (`trace_id` structured logging), `exceptions.py` (standard JSON error envelope), and `security.py` (password hashing + JWT creation/verification with `expires_in: 3600`).
2. **Database Layer (`database/`):**
   - Configure **sync SQLAlchemy** (`postgresql+psycopg://`) (`postgres.py`) and Qdrant client (`qdrant.py`, collection `enterprise_documents` with `768` dims for `BAAI/bge-base-en-v1.5`).
   - Implement startup reconciliation to recover documents stuck in `PROCESSING` or `DELETING` after a crash/restart.
   - Define ORM models (`models.py`) for all 8 tables in `schema.md`: `users`, `documents`, `document_permissions`, `document_chunks`, `queries`, `query_results`, `retrieval_logs`, `evaluation_logs`.
   - Set up Alembic migrations and apply initial migration.
3. **Auth & Health Routes (`api/routes/`):**
   - `POST /api/v1/auth/register`
   - `POST /api/v1/auth/login`
   - `GET /api/v1/auth/me`
   - `GET /api/v1/health` (checks PostgreSQL, Qdrant, Ollama; returns `503` if any core dependency is down).
4. **Rate Limiting & Middleware:**
   - Add rate limiting on `/auth/login`, `/documents/upload`, and `/query` (HTTP `429`).

**Exit Criteria:** Users can register, log in with JWT, and `/api/v1/health` returns HTTP `200` in `< 500 ms`.

---

## Phase 2 — Document Ingestion Pipeline & Document APIs

**Goal:** Support uploading, validating, extracting, chunking, embedding, indexing, and deleting enterprise documents with RBAC.

### Steps
1. **Ingestion Modules (`ingestion/`):**
   - `extractor.py`: Extract text + `page_number` / `section` from PDF (`PyMuPDF`), DOCX (`python-docx`), and TXT.
   - `cleaner.py`: Normalize whitespace/encoding and strip noise.
   - `chunker.py`: Recursive character splitting (`CHUNK_SIZE=800`, `CHUNK_OVERLAP=150`) preserving metadata.
   - `embedder.py`: Generate vectors using `BAAI/bge-base-en-v1.5`.
   - `pipeline.py`: Orchestrate `UPLOADED` → `PROCESSING` → `COMPLETED` | `FAILED`, storing chunks in PostgreSQL (`document_chunks`) and vectors in Qdrant.
2. **Document Service & RBAC (`services/document_service.py`):**
   - Enforce file size, MIME type, and content validation.
   - Enforce `UNIQUE(owner_id, checksum)` deduplication.
   - Auto-grant `ADMIN` permission in `document_permissions` to the uploader.
3. **Document Routes (`api/routes/documents.py`):**
   - `POST /api/v1/documents/upload` (HTTP `202 Accepted` + background task; `409 Conflict` on duplicate)
   - `GET /api/v1/documents` (filtered by user permissions)
   - `GET /api/v1/documents/{id}` and `GET /api/v1/documents/{id}/status`
   - `GET/POST/DELETE /api/v1/documents/{id}/permissions`
   - `DELETE /api/v1/documents/{id}` (removes PostgreSQL rows + Qdrant vectors)

**Exit Criteria:** Uploading a PDF/DOCX/TXT indexes chunks into PostgreSQL and Qdrant; deleting removes both.

---

## Phase 3 — Baseline Hybrid Retrieval & Grounded Generation (MVP)

**Goal:** Deliver end-to-end RAG querying with pre-LLM permission filtering, hybrid search, reranking, and citations.

### Steps
1. **Retrieval Engine (`retrieval/`):**
   - `vector_search.py`: Qdrant semantic search filtered by authorized `document_id`s **before** returning chunks.
   - `keyword_search.py`: **PostgreSQL Full-Text Search (`tsvector` + GIN index)** scoped to the same authorized `document_id`s (eliminating dual-index drift on delete).
   - `fusion.py`: Reciprocal Rank Fusion (RRF) combining Vector + BM25 (`RETRIEVAL_TOP_K=10`).
   - `reranker.py`: Cross-encoder reranking with `BAAI/bge-reranker-base` (`RERANK_TOP_K=5`).
2. **Baseline Generation (`rag/answer_generator.py`):**
   - Prompt `qwen2.5:3b` via Ollama to answer strictly from retrieved context and output structured source citations (`document_id`, `filename`, `page_number`, `section`).
3. **Query & History APIs (`api/routes/query.py`, `history.py`):**
   - `POST /api/v1/query`
   - `GET /api/v1/query/{id}` and `GET /api/v1/query/{id}/evaluation`
   - `GET /api/v1/history` (strictly scoped to current user)

**Exit Criteria:** Authorized users can query uploaded documents and receive grounded answers with accurate citations; unauthorized documents are never retrieved.

---

## Phase 4 — Self-RAG & CRAG LangGraph Workflow

**Goal:** Upgrade the baseline RAG pipeline into a self-reflective, corrective LangGraph workflow with bounded retries and abstention.

### Steps
1. **LangGraph State (`graph/state.py`):**
   - Define `RAGState` (canonical in `low-level-system-design.md` §9.1: `trace_id`, `query`, `rewritten_query`, `user_id`, `authorized_document_ids`, `retrieval_required`, `retrieved_documents`, `relevant_documents`, `retrieval_quality`, `retrieval_retry_count`, `generated_answer`, `faithfulness_result`, `answer_relevance`, `regeneration_count`, `sources`, `final_answer`, `status`).
2. **Intelligence & Grading Modules (`rag/`):**
   - `query_analyzer.py`: Decide whether retrieval is required (Self-RAG routing).
   - `relevance_grader.py`: Grade each retrieved chunk for relevance.
   - `query_rewriter.py`: Reformulate query when retrieval is graded irrelevant/insufficient (CRAG).
   - `faithfulness_grader.py`: Verify every claim in the draft answer against retrieved chunks.
   - `answer_grader.py`: Check answer usefulness/relevance.
3. **Graph Nodes & Bounded Edges (`graph/nodes.py`, `edges.py`, `workflow.py`):**
   - Wire conditional edges enforcing `MAX_RETRIEVAL_RETRIES=2` and `MAX_REGENERATION_RETRIES=2`.
   - Route to explicit **Abstention** when evidence remains insufficient or retry limits are exhausted.
4. **Audit Logging:**
   - Persist `retrieval_logs` and `evaluation_logs` in PostgreSQL for every query.

**Exit Criteria:** Poor retrieval triggers CRAG rewriting; unsupported drafts trigger regeneration or abstention; all retries stay strictly within bounds.

---

## Phase 5 — React Frontend UI *(Deferred / Out of Scope for Now)*

> **Note:** Frontend development is deferred. Use FastAPI's built-in Swagger UI (`/docs`) or `curl`/Postman to test all endpoints during Phases 1–4.

*(To be built later: Auth views, Document upload/status dashboard, and Knowledge Assistant Chat UI with citations & history.)*

---

## Phase 6 — Testing, Accuracy Benchmarking & Release Gate

**Goal:** Verify correctness, security, and reliability before release.

### Steps
1. **Automated Test Suites (`backend/tests/` per `testing.md`):**
   - Run `unit/`, `integration/`, `api/`, `security/` (RBAC isolation, upload validation, rate limiting), and `e2e/` via `pytest`.
2. **Golden Dataset & Evaluation (`evaluation/` per `accuracy.md`):**
   - Build `evaluation/test_dataset.json` (5 query categories: factoid, multi-chunk, ambiguous, unanswerable, permission-restricted).
   - Implement `evaluate_retrieval.py`, `evaluate_faithfulness.py` (RAGAS), and `benchmark.py` (5-way ablation: Traditional RAG vs. Advanced RAG vs. CRAG vs. Self-RAG vs. Combined).
3. **Release Gate Check:**
   - Confirm `Faithfulness >= 0.90`, `Abstention Accuracy >= 0.95`, `Hallucination Rate <= 0.05`, and `0` permission leaks.

**Exit Criteria:** All `pytest` suites pass and `accuracy.md` reliability thresholds are met.
