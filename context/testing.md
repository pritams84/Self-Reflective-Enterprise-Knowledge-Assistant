# Testing Strategy & Specification
## Self-Reflective Enterprise Knowledge Assistant

**Version:** 1.0  
**Test Framework:** `pytest`, `pytest-asyncio`, `httpx` (`AsyncClient` + `ASGITransport` / FastAPI `TestClient`)  
**Aligned With:** `trd.md`, `low-level-system-design.md`, `API.md`, `schema.md`, `constraint.md`

---

## 1. Purpose

This document defines the testing strategy, test suites, coverage targets, and verification scenarios required to ensure correctness, security, and bounded execution across the **Self-Reflective Enterprise Knowledge Assistant**.

---

## 2. Test Pyramid & Directory Layout

Tests live under `backend/tests/` and mirror the application modules:

```text
backend/tests/
├── conftest.py                  # Shared fixtures (test DB, Qdrant mock/ephemeral, JWT users)
├── unit/
│   ├── test_extractor.py        # PDF, DOCX, TXT extraction & metadata preservation
│   ├── test_cleaner.py          # Text normalization & noise removal
│   ├── test_chunker.py          # Chunk size (800), overlap (150), page/section metadata
│   ├── test_embedder.py         # Embedding dimension consistency & batching
│   ├── test_retrieval.py        # Vector search, BM25, RRF fusion, BGE reranker
│   ├── test_rag_graders.py      # Relevance, faithfulness, answer graders & query rewriter
│   └── test_graph_edges.py      # LangGraph conditional routing & retry bounds
├── integration/
│   ├── test_ingestion_pipeline.py
│   ├── test_query_workflow.py
│   ├── test_crag_recovery.py
│   ├── test_regeneration_and_abstention.py
│   └── test_document_deletion.py
├── api/
│   ├── test_auth_routes.py
│   ├── test_document_routes.py
│   ├── test_query_routes.py
│   ├── test_history_routes.py
│   └── test_health_routes.py
├── security/
│   ├── test_rbac_permissions.py
│   ├── test_retrieval_isolation.py
│   ├── test_upload_validation.py
│   └── test_rate_limiting.py
└── e2e/
    └── test_end_to_end_flows.py
```

---

## 3. Unit Testing

Unit tests must run **without external network calls** by mocking LLM providers and using in-memory/ephemeral stores where appropriate.

| Module | What to Test | Key Assertions |
|---|---|---|
| `ingestion/extractor.py` | PDF (`PyMuPDF`), DOCX (`python-docx`), TXT parsing | Preserves `page_number`, `filename`, handles empty/corrupt files cleanly |
| `ingestion/cleaner.py` | Whitespace, header/footer, encoding normalization | Output is deterministic; no loss of substantive text |
| `ingestion/chunker.py` | Recursive splitting (`CHUNK_SIZE=800`, `CHUNK_OVERLAP=150`) | Chunks stay within token limits; `chunk_index` is sequential; metadata preserved |
| `ingestion/embedder.py` | `BAAI/bge-base-en-v1.5` wrapper | Output vector dimensions match collection config |
| `retrieval/fusion.py` | Hybrid score fusion (Vector + BM25) | Deterministic ranking; deduplicates identical `chunk_id`s |
| `retrieval/reranker.py` | `BAAI/bge-reranker-base` scoring | Caps output at `RERANK_TOP_K=5`; preserves chunk metadata |
| `rag/*_grader.py` | Relevance, Faithfulness, Answer graders | Correctly parses structured LLM outputs; handles malformed responses safely |
| `graph/edges.py` | Conditional edge logic | Enforces `MAX_RETRIEVAL_RETRIES=2` and `MAX_REGENERATION_RETRIES=2`; routes to abstention when exhausted |

---

## 4. Integration Testing

Integration tests verify multi-component pipelines against real or containerized **PostgreSQL** and **Qdrant** instances.

1. **Upload → Extraction → Indexing:**
   - Upload a valid PDF/DOCX/TXT → verify `documents.status` transitions `UPLOADED` → `PROCESSING` → `COMPLETED`, `document_chunks` rows are created, and vectors exist in Qdrant with matching `vector_id`.
   - Re-uploading the same file by the same owner is rejected/deduplicated via `(owner_id, checksum)`.
2. **Query → Hybrid Retrieval → Generation:**
   - Submit a query against an indexed document → verify `queries`, `query_results`, `retrieval_logs`, and `evaluation_logs` are persisted in PostgreSQL with a shared `trace_id`.
3. **Poor Retrieval → Corrective Retrieval (CRAG):**
   - Simulate irrelevant initial chunks → verify `query_rewriter` triggers, `retrieval_retry_count` increments (up to `2`), and improved chunks are passed to generation.
4. **Unsupported Answer → Regeneration / Abstention:**
   - Simulate an unfaithful draft answer → verify `faithfulness_grader` rejects it, `regenerate_answer` runs (up to `2` times), and if still unsupported, the system **abstains** rather than returning hallucinated claims.
5. **Document Deletion → Vector Deletion:**
   - Delete a document → verify PostgreSQL records and Qdrant vectors for all associated chunks are removed/invalidated.

---

## 5. API Contract Testing (`/api/v1`)

Verify every endpoint in `API.md` against:
- **Standard Success Envelope:** `{ "success": true, "message": "...", "data": ... }`
- **Standard Error Envelope:** `{ "success": false, "error": { "code": "...", "message": "...", "trace_id": "..." } }`
- **Status Codes:**
  - `202 Accepted` on `POST /documents/upload`
  - `401 Unauthorized` when JWT is missing/expired
  - `403 Forbidden` when accessing unauthorized documents
  - `404 Not Found` for nonexistent document/query IDs
  - `429 Too Many Requests` when rate limit is exceeded
  - `503 Service Unavailable` when PostgreSQL, Qdrant, or LLM dependency is down

---

## 6. Security & RBAC Testing

Security tests validate the hard guardrails in `constraint.md`:

| Test Case | Expected Outcome |
|---|---|
| User A (with `READ` only) attempts `DELETE /documents/{id}` | Rejected with HTTP `403` |
| User A submits `POST /query` with mixed `[authorized_id, unauthorized_id]` | Rejected with HTTP `403` (fail-closed) |
| Client sends `"role": "admin"` in `POST /auth/register` | Rejected with HTTP `422` |
| Unauthenticated request to `/documents`, `/query`, `/history` | Rejected with HTTP `401` |
| User A queries a document owned solely by User B (no `READ` permission) | Document chunks are **excluded before** reaching the LLM; User A receives no leaked content |
| User A requests `GET /history` or `GET /query/{id}` belonging to User B | Rejected with HTTP `403` |
| Upload `.exe`, `.sh`, spoofed MIME type, or oversized file | Rejected at validation before ingestion |
| Burst requests to `/auth/login`, `/documents/upload`, `/query` | Throttled with HTTP `429` |
| Trigger internal exception | Response contains `trace_id` and error code, **never** stack traces or secrets |

---

## 7. End-to-End (E2E) Scenarios

| Scenario | Input / Setup | Expected Behaviour |
|---|---|---|
| Upload PDF & Query | Upload `HR_Policy.pdf`, ask `"How many annual leaves do employees receive?"` | Grounded answer returned with citation (`HR_Policy.pdf`, page number) |
| Upload DOCX | Upload SOP `.docx` | Text extracted, chunked, and searchable |
| Direct / No-Retrieval Query | Greeting or general non-document conversational query | Retrieval router routes to `direct_answer`, skipping vector search & faithfulness check |
| Irrelevant Retrieval | Query matches weak/unrelated chunks | Relevance grader rejects chunks; CRAG rewrites query and re-retrieves |
| Missing Information | Ask `"What is the CEO's personal phone number?"` (not in corpus) | System abstains with an insufficient-evidence response |
| Contradictory / Unsupported Draft | LLM draft introduces an unverified claim | Faithfulness grader flags `UNSUPPORTED`; triggers regeneration or abstention |

---

## 8. Performance & Reliability Targets

Validate against `trd.md` engineering targets:
- `GET /api/v1/health`: **< 500 ms**
- Retrieval stage (hybrid search + reranking): **< 1 second**
- End-to-end warm query response: **< 10 seconds**
- Concurrent queries: **5+ concurrent requests** without DB connection pool exhaustion or Qdrant timeouts.

---

## 9. CI/CD Test Execution Gates

- **On Every PR (Fast Suite):** Run `unit/`, `api/` (with mocked LLM), and `security/` suites. All tests must pass.
- **Nightly / Pre-Release (Full Suite):** Run `integration/` and `e2e/` against containerized PostgreSQL + Qdrant, followed by the `accuracy.md` RAGAS benchmark suite.
