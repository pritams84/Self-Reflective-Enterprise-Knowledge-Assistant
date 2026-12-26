# System Constraints & Guardrails
## Self-Reflective Enterprise Knowledge Assistant

**Version:** 1.0  
**Scope:** Architectural, Security, Operational, Data, and Workflow Constraints  
**Aligned With:** `objective.md`, `architecture.md`, `trd.md`, `low-level-system-design.md`, `API.md`, `schema.md`

---

## 1. Purpose

This document defines the hard boundaries, invariants, operational limits, and security guardrails that govern the **Self-Reflective Enterprise Knowledge Assistant**. All implementation, configuration, and evaluation work must adhere to these constraints.

---

## 2. Architectural & Design Constraints

1. **Modular Monolith + LangGraph Orchestration:**
   - **Backend Runtime:** **Python 3.12** with **FastAPI** and **LangGraph** (React frontend and Node.js are deferred for the initial backend build).
   - Ingestion and query processing must remain decoupled pipelines.
   - LangGraph nodes must be modular so baseline RAG, Self-RAG, CRAG, and verification can be benchmarked independently.
2. **Dual-Database Separation:**
   - **PostgreSQL** (via SQLAlchemy) is the source of truth for structured metadata (`users`, `documents`, `document_permissions`, `document_chunks`, `queries`, `query_results`, `retrieval_logs`, `evaluation_logs`).
   - **Qdrant** is the source of truth for vector embeddings and similarity search.
   - Primary keys in PostgreSQL must use **UUID**.
3. **Embedding Consistency:**
   - A Qdrant collection must use a single, consistent embedding model and vector dimension (default: `BAAI/bge-base-en-v1.5`).
   - Changing the embedding model requires re-indexing existing documents.
   - Note: `BAAI/bge-base-en-v1.5` is English-focused; multilingual enterprise documents require switching to a multilingual embedding model before indexing.

---

## 3. Security & Access Control Constraints

1. **Authentication:**
   - All private API endpoints under `/api/v1` require **JWT Bearer Token** authentication (`Authorization: Bearer <access_token>`, default `expires_in: 3600` seconds).
2. **Authorization & RBAC:**
   - Allowed user roles: `admin`, `employee`, `manager`, `hr`, `developer`.
   - Allowed document permissions: `READ`, `WRITE`, `ADMIN` (unique per `(document_id, user_id)`).
   - Document owners automatically receive `ADMIN` access to their uploaded documents.
   - Users must never be able to access another user's query history or unauthorized documents.
3. **Security-First Retrieval (Pre-LLM Filtering):**
   - Document-level permissions **must be enforced before** retrieved chunks are passed to the LLM.
   - Both vector search (Qdrant) and keyword search (BM25) must filter by authorized document IDs.
   - A document belonging to one department or user must never leak into another user's context through semantic or keyword search.
4. **API & Input Hardening:**
   - Passwords must be hashed using `argon2id` or `bcrypt`; JWTs must validate `exp`, `iss`, `aud`, and reject `is_active = false` users (`401`).
   - Rate limiting must be enforced on `login` (`5/min`), `upload` (`10/min`), and `query` (`30/min`), returning HTTP `429` when exceeded.
   - Uploaded files must be validated for `MAX_FILE_SIZE_MB = 25`, magic-byte MIME sniffing, UUID-based storage filenames (preventing path traversal), and DOCX zip-bomb decompression limits before ingestion.
   - CORS must use an explicit `CORS_ORIGINS` allowlist (no wildcard `*` in production).
   - Stack traces, internal paths, and secrets must never be exposed in API error responses; errors must use the standard envelope with `trace_id`.

---

## 4. Document Ingestion & Data Constraints

1. **Supported File Formats:**
   - Only **PDF** (`PyMuPDF`), **DOCX** (`python-docx`), and **TXT** are supported in v1.0.
2. **Chunking Invariants:**
   - Initial configuration: `CHUNK_SIZE = 800` **characters** (~150–200 tokens), `CHUNK_OVERLAP = 150` **characters**. Keeping chunks ~150–200 tokens ensures they stay safely under the **512-token** context limit of `BAAI/bge-base-en-v1.5` and `BAAI/bge-reranker-base` without silent truncation.
   - Chunks must preserve `document_id`, `chunk_id`, `filename`, `page_number`, and `section` (where available), avoiding mid-sentence splits where possible.
3. **Deduplication & Lifecycle:**
   - Documents track status through: `UPLOADED` → `PROCESSING` → `COMPLETED` | `FAILED` → `DELETING` → `DELETED`.
   - Duplicate uploads by the same owner are prevented via `UNIQUE(owner_id, checksum)`.
   - Deleting a document must remove/invalidate both its PostgreSQL metadata/chunks and its Qdrant vectors.

---

## 5. RAG, Self-RAG & CRAG Workflow Constraints

1. **Bounded Execution (Anti-Loop Guardrails):**
   - Corrective retrieval retries are strictly bounded: `MAX_RETRIEVAL_RETRIES = 2`.
   - Answer regeneration attempts are strictly bounded: `MAX_REGENERATION_RETRIES = 2`.
   - When retry limits are exhausted without sufficient evidence or faithful verification, the system **must abstain** rather than hallucinate.
2. **Retrieval & Reranking Limits:**
   - Initial hybrid retrieval cap: `RETRIEVAL_TOP_K = 10` **per retriever** (Qdrant + BM25, up to 20 fused candidates via RRF).
   - Cross-encoder reranked context cap: `RERANK_TOP_K = 5` (using `BAAI/bge-reranker-base`).
3. **Evidence-First Generation & Abstention:**
   - Answers must be strictly grounded in retrieved enterprise context.
   - Every factual claim in a generated answer must be verifiable against the retrieved chunks; unsupported answers must trigger regeneration or abstention.
   - Every grounded answer must include traceable source citations (document ID, filename, page/section).
4. **Prompt Isolation:**
   - Separate prompts must be maintained for each evaluator and generation component (query analysis, relevance grading, query rewriting, answer generation, faithfulness grading, answer grading).

---

## 6. Observability, Reliability & Error-Handling Constraints

1. **End-to-End Traceability:**
   - Every API request and LangGraph workflow execution must carry a unique `trace_id`.
   - Execution logs must record: query received, retrieval decision, retrieved document IDs, relevance evaluation, query rewriting, corrective retrieval attempts, generation latency, faithfulness evaluation, regeneration count, and final response status.
2. **Graceful Degradation:**
   - Dependency outages (PostgreSQL, Qdrant, LLM provider) must return HTTP `503` (Dependency unavailable) cleanly without crashing the service.
   - LLM timeouts and embedding failures must use controlled retries; persistent failures must transition document status to `FAILED` (with `error_message`) or return a safe error/abstention response.

---

## 7. Infrastructure & Environment Constraints

1. **Runtime & Tooling:**
   - Python `3.12`, PostgreSQL `15+`, Qdrant, Docker & Docker Compose, Ollama (`qwen2.5:3b`). *(Node.js / React frontend deferred).*
2. **Hardware Baseline (Local Development — Concurrent `qwen2.5:3b` + `bge-base-en-v1.5` + `bge-reranker-base`):**
   - Minimum: 4 CPU cores, 8 GB RAM, 20 GB storage (using a hosted LLM API if running on CPU is too slow).
   - Recommended: 8 CPU cores, 16 GB RAM, 50 GB SSD (8 GB VRAM GPU optional for faster local inference).
3. **Deployment:**
   - Initial deployment must run cleanly via Docker Compose (FastAPI backend, PostgreSQL, Qdrant, and host Ollama).
