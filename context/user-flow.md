# User Flow Specification
## Self-Reflective Enterprise Knowledge Assistant

**Version:** 1.0  
**Aligned With:** `prd.md`, `API.md`, `low-level-system-design.md`

---

## 1. Authentication Flow

1. User registers via `POST /api/v1/auth/register` (always assigned `employee`; admins are seeded via CLI/`ADMIN_EMAIL`).
2. User logs in via `POST /api/v1/auth/login` → receives JWT `access_token`.
3. All subsequent requests include `Authorization: Bearer <access_token>`.

## 2. Document Upload & Permission Flow

1. User uploads a PDF/DOCX/TXT via `POST /api/v1/documents/upload` (`visibility`: `private` or `org`).
2. System validates size/MIME, computes checksum, stores file, and returns `202 Accepted`.
3. Background pipeline extracts, cleans, chunks (`800` chars / `150` overlap), embeds (`BAAI/bge-base-en-v1.5`), and indexes into Qdrant (`enterprise_documents`) + PostgreSQL (`document_chunks`).
4. Owner can share access via `POST /api/v1/documents/{id}/permissions`.

## 3. Query, Self-RAG & CRAG Flow

1. User submits a question via `POST /api/v1/query`.
2. Backend resolves `authorized_document_ids` for the user (if empty → fail-closed insufficient-evidence response).
3. LangGraph `query_analyzer` decides if retrieval is needed (`direct_answer` bypasses faithfulness grading).
4. Hybrid retriever (Qdrant + BM25, `top_k=10`) + `BAAI/bge-reranker-base` (`top_k=5`) fetch authorized chunks.
5. `grade_documents` evaluates relevance (`RELEVANT` | `PARTIAL` | `IRRELEVANT`); if `IRRELEVANT`, CRAG rewrites query and retries (max `2`). `PARTIAL` proceeds with the relevant subset.
6. `generate_answer` produces a cited response; `grade_faithfulness` verifies claims; if `FAILED`, regenerates (max `2`) or **abstains**.
7. User receives answer, citations, and `trace_id`, and can review past queries via `GET /api/v1/history`.
