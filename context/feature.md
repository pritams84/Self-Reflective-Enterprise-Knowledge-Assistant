# Feature Specification
## Self-Reflective Enterprise Knowledge Assistant

**Version:** 1.0  
**Aligned With:** `objective.md` (`FR-01`–`FR-13`), `architecture.md`, `trd.md`, `low-level-system-design.md`, `API.md`, `schema.md`, `constraint.md`

---

## 1. Purpose

This document catalogs all user-facing and system features of the **Self-Reflective Enterprise Knowledge Assistant**, organized by functional domain, mapped to API endpoints, database tables, and phased delivery milestones.

---

## 2. Feature Matrix Overview

| ID | Feature | Domain | Requirement Ref | Phase |
|---|---|---|---|---|
| `FEAT-01` | User Registration & JWT Login | Auth & RBAC | Security / `API.md` | Phase 1 (MVP) |
| `FEAT-02` | Role & Document-Level RBAC | Auth & RBAC | `architecture.md` §10 | Phase 1 (MVP) |
| `FEAT-03` | Multi-Format Document Upload | Ingestion | `FR-01` | Phase 1 (MVP) |
| `FEAT-04` | Automated Extraction, Cleaning & Chunking | Ingestion | `FR-02` | Phase 1 (MVP) |
| `FEAT-05` | Vector Indexing & Deduplication | Ingestion | `FR-03` | Phase 1 (MVP) |
| `FEAT-06` | Document Lifecycle & Deletion | Document Mgmt | `API.md` §5, `schema.md` | Phase 1 (MVP) |
| `FEAT-07` | Hybrid Search (Vector + BM25) & Reranking | Retrieval | `FR-04` | Phase 1 (MVP) |
| `FEAT-08` | Adaptive Retrieval Routing (Self-RAG) | Intelligence | `FR-05` | Phase 2 |
| `FEAT-09` | Document Relevance Grading | Intelligence | `FR-06` | Phase 2 |
| `FEAT-10` | Corrective Retrieval & Query Rewriting (CRAG) | Intelligence | `FR-07` | Phase 2 |
| `FEAT-11` | Grounded Answer Generation & Source Citations | Generation | `FR-08`, `FR-11` | Phase 1 (MVP) |
| `FEAT-12` | Faithfulness Verification & Regeneration | Generation | `FR-09`, `FR-10` | Phase 2 |
| `FEAT-13` | Evidence-Insufficient Abstention | Generation | `FR-12` | Phase 2 |
| `FEAT-14` | Query History & Execution Audit Logs | Observability | `FR-13`, `API.md` | Phase 1 (MVP) |
| `FEAT-15` | RAGAS Evaluation & Benchmark Suite | Evaluation | `trd.md` §13, `accuracy.md` | Phase 3 |
| `FEAT-16` | System Health & Dependency Monitoring | Operations | `API.md` §8 | Phase 1 (MVP) |

---

## 3. Detailed Feature Specifications

### 3.1 Authentication & Access Control

- **`FEAT-01` User Registration & JWT Login:**
  - Users register (`POST /api/v1/auth/register`), log in (`POST /api/v1/auth/login`) to receive a JWT Bearer token (`expires_in: 3600`), and inspect their profile (`GET /api/v1/auth/me`).
  - Passwords are stored as hashes in `users.password_hash`.
- **`FEAT-02` Role & Document-Level RBAC:**
  - Supports roles (`admin`, `employee`, `manager`, `hr`, `developer`) and per-document permissions (`READ`, `WRITE`, `ADMIN`) in `document_permissions`.
  - Document owners automatically receive `ADMIN` access.
  - Both Qdrant vector search and BM25 keyword search filter by authorized document IDs **before** chunks reach the LLM.

### 3.2 Document Management & Ingestion Pipeline

- **`FEAT-03` Multi-Format Document Upload:**
  - Accepts **PDF**, **DOCX**, and **TXT** files via `POST /api/v1/documents/upload` (`multipart/form-data`), returning HTTP `202 Accepted` for async processing.
  - Validates file size, MIME type, and content before ingestion.
- **`FEAT-04` Automated Extraction, Cleaning & Chunking:**
  - Extracts text via `PyMuPDF` (PDF), `python-docx` (DOCX), and Python file I/O (TXT).
  - Cleans noise and splits text into chunks (`CHUNK_SIZE = 800`, `CHUNK_OVERLAP = 150`) while preserving `page_number` and `section` metadata.
- **`FEAT-05` Vector Indexing & Deduplication:**
  - Generates embeddings with `BAAI/bge-base-en-v1.5` and stores vectors in Qdrant alongside chunk metadata in `document_chunks`.
  - Prevents duplicate uploads per owner via `UNIQUE(owner_id, checksum)`.
- **`FEAT-06` Document Lifecycle & Deletion:**
  - Tracks status (`UPLOADED` → `PROCESSING` → `COMPLETED` | `FAILED` → `DELETING` → `DELETED`).
  - Users can list (`GET /api/v1/documents`), inspect (`GET /api/v1/documents/{id}`), check status, and delete (`DELETE /api/v1/documents/{id}`) documents—removing both PostgreSQL records and Qdrant vectors.

### 3.3 Intelligent Retrieval & LangGraph Workflow

- **`FEAT-07` Hybrid Search & Cross-Encoder Reranking:**
  - Combines Qdrant semantic search and PostgreSQL FTS (`tsvector` + GIN) (`RETRIEVAL_TOP_K = 10` per retriever, up to 20 fused via RRF), then reranks with `BAAI/bge-reranker-base` (`RERANK_TOP_K = 5`).
- **`FEAT-08` Adaptive Retrieval Routing (Self-RAG):**
  - Query Analyzer decides whether external document retrieval is required, skipping unnecessary vector searches for conversational/non-document queries.
- **`FEAT-09` Document Relevance Grading:**
  - Evaluates retrieved chunks for relevance against the user query before passing context to the generator.
- **`FEAT-10` Corrective Retrieval & Query Rewriting (CRAG):**
  - When retrieved chunks are graded irrelevant or insufficient, rewrites the query and triggers corrective re-retrieval (bounded to `MAX_RETRIEVAL_RETRIES = 2`).

### 3.4 Answer Generation, Verification & Citations

- **`FEAT-11` Grounded Answer Generation & Source Citations:**
  - Generates answers strictly from verified retrieved context (`POST /api/v1/query`), returning inline/structured citations (`document_id`, `filename`, `page_number`, `section`).
- **`FEAT-12` Faithfulness Verification & Regeneration:**
  - Verifies that every claim in the draft answer is supported by retrieved chunks; triggers controlled regeneration if unsupported (bounded to `MAX_REGENERATION_RETRIES = 2`).
- **`FEAT-13` Evidence-Insufficient Abstention:**
  - Explicitly abstains when reliable evidence is unavailable or retry limits are exhausted, preventing hallucinations.

### 3.5 History, Observability, Evaluation & Operations

- **`FEAT-14` Query History & Execution Audit Logs:**
  - Persists queries (`queries`), final answers (`query_results`), retrieval traces (`retrieval_logs`), and verification scores (`evaluation_logs`) linked by `trace_id`.
  - Users can retrieve past queries (`GET /api/v1/history`, `GET /api/v1/query/{id}`) scoped strictly to their own user ID.
- **`FEAT-15` RAGAS Evaluation & Benchmark Suite:**
  - Evaluates `Faithfulness`, `Answer Relevancy`, `Context Precision`, `Context Recall`, retrieval metrics (`Precision@K`, `Recall@K`, `MRR`, `NDCG@K`), and 5-way ablation benchmarks (`evaluation/`).
- **`FEAT-16` System Health & Dependency Monitoring:**
  - `GET /api/v1/health` reports backend, PostgreSQL, Qdrant, and LLM availability; integrates with LangSmith and Python structured logging.

---

## 4. Phased Delivery Roadmap

1. **Phase 1 — Baseline RAG & Core Platform (MVP):**
   - `FEAT-01`–`FEAT-07`, `FEAT-11`, `FEAT-14`, `FEAT-16` (Auth, RBAC, Ingestion, Hybrid Search + Reranking, Grounded Answers with Citations, History, Health).
2. **Phase 2 — Self-Reflective & Corrective Intelligence:**
   - `FEAT-08`–`FEAT-10`, `FEAT-12`, `FEAT-13` (Adaptive Routing, Relevance Grading, CRAG Query Rewriting, Faithfulness Verification, Bounded Regeneration, Abstention).
3. **Phase 3 — Benchmarking & Continuous Reliability:**
   - `FEAT-15` (Golden Dataset, RAGAS Evaluation, 5-way Ablation Benchmarks, CI Release Gates).
