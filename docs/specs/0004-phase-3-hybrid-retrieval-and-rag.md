# 0004. Phase 3 hybrid retrieval, grounded generation, and query APIs

**Date**: 2026-12-26
**Status**: Accepted

## Summary

This spec defines Phase 3 of the Self Reflective Enterprise Knowledge Assistant (the Baseline RAG MVP): pre-LLM document authorization, hybrid retrieval combining Qdrant semantic search and PostgreSQL full text search via Reciprocal Rank Fusion, cross encoder reranking with `BAAI/bge-reranker-base`, grounded answer generation with `qwen2.5:3b` via Ollama, and the `/api/v1/query` and `/api/v1/history` endpoints.

## Context

Phase 2 completed document ingestion and RBAC permission management, storing chunks in `document_chunks` (with `search_vector`) and embeddings in Qdrant `enterprise_documents`. Phase 3 connects those indexed documents to natural language querying with strict pre-LLM permission filtering, traceable source citations, and persistent query history.

## Requirements

**User stories**:
- As an authenticated user, I want to ask natural language questions and receive grounded answers with page and section citations from only the documents I am allowed to read.
- As a user, I want to inspect my past queries and their full results and sources via query history.

**Acceptance criteria**:
- **AC-1**: `POST /api/v1/query` resolves `authorized_document_ids` for the caller first; if `document_ids` is supplied and contains any unauthorized, nonexistent, or non `COMPLETED` ID, it fails with `403`, `404`, or `409`; if the authorized scope is empty (`[]` or no accessible docs), retrieval and LLM calls are skipped and an `ABSTAINED` response is returned.
- **AC-2**: Hybrid retrieval executes Qdrant vector search (`RETRIEVAL_TOP_K = 10`) and PostgreSQL FTS `tsvector` search (`RETRIEVAL_TOP_K = 10`) filtered strictly to `authorized_document_ids`, merges via RRF (`RRF_K = 60`), and reranks with `BAAI/bge-reranker-base` (`RERANK_TOP_K = 5`).
- **AC-3**: `qwen2.5:3b` via Ollama generates an answer strictly from the `<context>...</context>` delimited chunks, returning structured `sources` (`document_id`, `filename`, `chunk_id`, `page_number`, `section`, `snippet`) and `execution` latency/method metrics.
- **AC-4**: Every query persists `queries`, `query_results` (including `sources` JSONB), and `retrieval_logs` linked by `trace_id`, and `POST /api/v1/query` enforces `30/minute` rate limiting (`429`).
- **AC-5**: `GET /api/v1/query/{query_id}` and `GET /api/v1/history` (paginated, `page_size` max `100`, `created_at DESC`) enforce strict user ownership (`403` if another user requests `GET /query/{id}`).

## Options considered

### Option 1: httpx Ollama client, sentence-transformers CrossEncoder, and query_results.sources JSONB

Call Ollama `/api/chat` directly with `httpx`, load `BAAI/bge-reranker-base` via `sentence_transformers.CrossEncoder`, and add a `sources` JSONB column to `query_results`.

**Pros**:
- Zero new pip packages required (`httpx` and `sentence-transformers` are already installed).
- Direct control over timeouts, JSON format mode, and error handling.
- Fast `GET /query/{id}` reads without reconstructing citations from `retrieval_logs`.

**Cons**:
- Requires one small Alembic migration adding `sources` to `query_results`.

### Option 2: langchain-ollama, FlagEmbedding, and reconstruct sources on read

Use `langchain-ollama` and `FlagEmbedding`, and reconstruct citations from `retrieval_logs` on read.

**Pros**:
- No schema migration on `query_results`.

**Cons**:
- Adds extra package weight and couples `GET /query/{id}` to `retrieval_logs` formatting.

## Decision

**Chosen option**: Option 1: httpx Ollama client, sentence-transformers CrossEncoder, and query_results.sources JSONB

We will implement Phase 3 using `httpx` for Ollama `/api/chat`, `sentence_transformers.CrossEncoder` for `BAAI/bge-reranker-base`, and an Alembic migration adding `sources` JSONB to `query_results`.

## Rationale

Option 1 keeps the dependency footprint minimal in `.venv`, gives clean timeout and structured output control over `qwen2.5:3b`, and makes `GET /query/{id}` fast and self contained.

## Feature design

**Data model sketch**:
- `query_results`: add `sources JSONB NOT NULL DEFAULT '[]'` alongside `answer`, `verification_status`, `retrieval_retry_count`, `regeneration_count`.
- `queries` and `retrieval_logs`: populated per query with shared `trace_id`.

**API surface**:
| Endpoint | Method | Key inputs | Key outputs | Auth | Key errors |
|---|---|---|---|---|---|
| `/api/v1/query` | POST | `query`, `document_ids`, `include_sources` | `query_id`, `status`, `answer`, `sources`, `execution` | bearer | `403`, `404`, `409`, `422`, `429`, `503` |
| `/api/v1/query/{query_id}` | GET | `query_id` | full query, `answer`, `sources`, `status` | bearer | `403`, `404` |
| `/api/v1/history` | GET | `page`, `page_size`, `status`, `start_date`, `end_date` | `items`, `pagination` | bearer | `401`, `422` |

**Value sourcing**:
| Action | Value produced / displayed | Source |
|---|---|---|
| Query | `authorized_document_ids` | `document_service.get_authorized_document_ids` |
| Query | `sources` | Top `RERANK_TOP_K=5` chunks after RRF + CrossEncoder reranking |
| Query | `answer` | `qwen2.5:3b` via Ollama `/api/chat` (or abstention message if empty scope) |
| Query | `latency_ms` | Wall clock timer around query execution |
| History | `items` | `queries` joined with `query_results` where `queries.user_id == current_user.id` |

**Key invariants**:
- Both Qdrant and PostgreSQL FTS filter by `authorized_document_ids` **before** any chunk reaches the LLM.
- Empty `authorized_document_ids` short circuits immediately to `ABSTAINED`.
- `GET /history` and `GET /query/{id}` never expose another user's queries.

**Security model**:
- Prompt injection defense: retrieved chunk text is wrapped in `<context>...</context>` delimiters and instructed to be treated strictly as untrusted data.
- Rate limit `30/minute` enforced on `/api/v1/query`.

**Configuration required**:
- `RETRIEVAL_TOP_K`, `RERANK_TOP_K`, `RRF_K`, `RERANKER_MODEL`, `OLLAMA_BASE_URL`, `LLM_MODEL`, `LLM_TIMEOUT_SECONDS`, `RATE_LIMIT_QUERY`.

**Critical test scenarios**:
- Happy path: upload doc → `POST /query` → grounded answer with `sources` (`page_number`, `section`) → `GET /query/{id}` and `GET /history`, verifies **AC-2**, **AC-3**, **AC-4**, **AC-5**.
- Fail closed & mixed IDs: query with empty scope returns `ABSTAINED` without calling LLM; query with unauthorized doc ID returns `403`, verifies **AC-1**.
- History isolation: User B calling `GET /query/{id}` for User A's query returns `403`, verifies **AC-5**.

## Build plan

1. **Migration & Config (`core/config.py`, `database/models.py`, Alembic)**: Add `reranker_model`, `retrieval_top_k`, `rerank_top_k`, `rrf_k` settings and Alembic migration adding `sources` JSONB to `query_results` (satisfies **AC-4**).
2. **Hybrid Retrieval Engine (`retrieval/`)**: Implement `vector_search.py`, `keyword_search.py` (PostgreSQL `tsvector` FTS), `fusion.py` (RRF), `reranker.py` (`CrossEncoder`), and `hybrid_search.py` (satisfies **AC-2**).
3. **Grounded Generator, Query Service & Routes (`rag/answer_generator.py`, `services/query_service.py`, `api/routes/query.py`, `history.py`)**: Implement Ollama `/api/chat` client, RBAC scope checks, query persistence, and `/query` + `/history` routes (satisfies **AC-1**, **AC-3**, **AC-4**, **AC-5**).
4. **Phase 3 Pytest Suite (`tests/test_phase3.py`)**: Test hybrid retrieval, RRF fusion, fail closed empty scope, mixed `document_ids` `403`, grounded answer with citations, and history isolation (satisfies **AC-1** to **AC-5**).

## Consequences

- `query_results` gains a `sources` JSONB column via Alembic migration.
- First run of `BAAI/bge-reranker-base` downloads the reranker model into local HuggingFace cache (unit/API tests mock the reranker and Ollama for fast deterministic CI).

## Follow-up

- Confirm this spec, then run `/develop 0004-phase-3-hybrid-retrieval-and-rag.md` to implement Phase 3.
