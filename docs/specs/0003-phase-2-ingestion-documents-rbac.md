# 0003. Phase 2 document ingestion pipeline and RBAC APIs

**Date**: 2026-12-26
**Status**: Accepted

## Summary

This spec defines Phase 2 of the Self Reflective Enterprise Knowledge Assistant: uploading, validating, extracting, cleaning, chunking, embedding, and indexing PDF, DOCX, and TXT documents into PostgreSQL and Qdrant, alongside full document lifecycle, permission management, and deletion APIs. Ingestion also populates a PostgreSQL full text search `tsvector` column so Phase 3 hybrid search works immediately.

## Context

Phase 1 established all 8 PostgreSQL tables, Qdrant `enterprise_documents`, Argon2id + PyJWT authentication, and `/api/v1/health`. To support enterprise knowledge querying, users need a secure way to upload documents, track asynchronous indexing progress, share or revoke document permissions (`READ`, `WRITE`, `ADMIN`), and delete documents cleanly across both PostgreSQL and Qdrant.

## Requirements

**User stories**:
- As an authenticated user, I want to upload PDF, DOCX, or TXT files and monitor their indexing status so that my documents become searchable.
- As a document owner, I want to share or revoke per user permissions and delete documents so that access control is enforced and deleted data is purged from both databases.

**Acceptance criteria**:
- **AC-1**: `POST /api/v1/documents/upload` validates file size (`<= 25 MB`), extension (`pdf`, `docx`, `txt`), magic bytes, and DOCX decompression safety, saves with a UUID filename, enforces `UNIQUE(owner_id, checksum)` (`409 Conflict`), auto grants `ADMIN` permission to the owner, and returns HTTP `202` while running ingestion in the background.
- **AC-2**: Ingestion extracts text with `page_number` and `section` (`PyMuPDF` for PDF, `python-docx` for DOCX, UTF-8 for TXT), cleans noise, splits into chunks (`800` characters, `150` overlap, capped safely under 512 tokens), embeds with `BAAI/bge-base-en-v1.5`, stores vectors in Qdrant `enterprise_documents`, and stores chunks + `search_vector` (`tsvector`) in PostgreSQL `document_chunks`.
- **AC-3**: `GET /api/v1/documents` returns a paginated list of documents the user owns, has explicit permission for, or have `visibility = 'org'`; `GET /api/v1/documents/{id}` and `GET /api/v1/documents/{id}/status` enforce read access (`403` otherwise) and report `status`, `stage`, and `progress`.
- **AC-4**: `GET/POST/DELETE /api/v1/documents/{id}/permissions` allow only the owner or an `ADMIN` grantee to view, grant (`READ`/`WRITE`/`ADMIN`), or revoke permissions (preventing owner self revocation).
- **AC-5**: `DELETE /api/v1/documents/{id}` requires owner or `ADMIN` permission, transitions status `DELETING` → `DELETED`, deletes Qdrant vectors and PostgreSQL rows/file, and startup reconciliation recovers any rows left in `PROCESSING` or `DELETING`.

## Options considered

### Option 1: sentence-transformers directly, pure Python magic byte checks, and Phase 2 tsvector

Load `BAAI/bge-base-en-v1.5` via `sentence-transformers`, validate file headers and DOCX zip bounds in pure Python, and add `search_vector` (`tsvector` + GIN index) to `document_chunks` now.

**Pros**:
- Zero Windows `libmagic` DLL issues.
- Avoids extra LangChain wrapper dependencies for embeddings.
- `document_chunks` is ready for Phase 3 PostgreSQL FTS without backfilling later.

**Cons**:
- First embedding load downloads `BAAI/bge-base-en-v1.5` (~440 MB) into the local HuggingFace cache.

### Option 2: langchain-huggingface, python-magic-bin, and defer tsvector

Use `langchain-huggingface`, `python-magic-bin`, and add `tsvector` in Phase 3.

**Pros**:
- Slightly smaller Phase 2 Alembic migration.

**Cons**:
- Requires extra binary/wrapper dependencies and a Phase 3 backfill migration for existing chunks.

## Decision

**Chosen option**: Option 1: sentence-transformers directly, pure Python magic byte checks, and Phase 2 tsvector

We will implement Phase 2 using `PyMuPDF`, `python-docx`, `sentence-transformers` (`BAAI/bge-base-en-v1.5`), pure Python magic byte and zip bomb validation, and an Alembic migration adding `search_vector` (`tsvector` + GIN index) to `document_chunks`.

## Rationale

Option 1 avoids Windows native DLL headaches (`libmagic`), keeps the ingestion stack lean, and prepares `document_chunks.search_vector` during ingestion so Phase 3 hybrid search requires no chunk backfill.

## Feature design

**Data model sketch**:
- `documents`: existing Phase 1 columns (`id`, `owner_id`, `filename`, `file_type`, `storage_path`, `checksum`, `visibility`, `status`, `stage`, `progress`, `total_chunks`, `error_message`, `created_at`, `updated_at`).
- `document_permissions`: `(document_id, user_id)` unique with `permission IN ('READ', 'WRITE', 'ADMIN')`.
- `document_chunks`: existing Phase 1 columns plus `search_vector TSVECTOR` with a GIN index (`idx_document_chunks_fts`).

**API surface**:
| Endpoint | Method | Key inputs | Key outputs | Auth | Key errors |
|---|---|---|---|---|---|
| `/api/v1/documents/upload` | POST | `file`, `visibility` | `document_id`, `status` | bearer | `409`, `413`, `415`, `429` |
| `/api/v1/documents` | GET | `page`, `page_size`, `status` | `items`, `pagination` | bearer | `401` |
| `/api/v1/documents/{id}` | GET | `id` | document metadata | bearer | `403`, `404` |
| `/api/v1/documents/{id}/status` | GET | `id` | `status`, `stage`, `progress` | bearer | `403`, `404` |
| `/api/v1/documents/{id}/permissions` | GET | `id` | `items` | bearer | `403`, `404` |
| `/api/v1/documents/{id}/permissions` | POST | `user_id`, `permission` | grant record | bearer | `403`, `404`, `422` |
| `/api/v1/documents/{id}/permissions/{user_id}` | DELETE | `id`, `user_id` | confirmation | bearer | `400`, `403`, `404` |
| `/api/v1/documents/{id}` | DELETE | `id` | confirmation | bearer | `403`, `404` |

**Value sourcing**:
| Action | Value produced / displayed | Source |
|---|---|---|
| Upload | `checksum`, `storage_path` | SHA256 of validated bytes; UUID filename under `UPLOAD_DIR` |
| Upload | `visibility` | Request form field (`"private"` default, or `"org"`) |
| Ingestion | `page_number`, `section`, `token_count` | Extractor metadata + tokenizer/word estimate |
| Status | `status`, `stage`, `progress` | `documents` table updated by ingestion pipeline |
| List/Get | authorized `items` | SQL filter: `owner_id == user.id` OR `visibility == 'org'` OR `document_permissions` match |

**Key invariants**:
- Failed magic byte, size, or zip bomb checks reject before saving or creating DB rows.
- Every uploaded document automatically grants `ADMIN` in `document_permissions` to `owner_id`.
- Deleting a document removes both Qdrant vectors (by `document_id`) and PostgreSQL rows/local file.

**Security model**:
- `READ` grants viewing/querying; `ADMIN` (or `owner_id`) grants sharing and deletion.
- `private` documents are invisible to all other users (including `admin` role) unless explicitly granted in `document_permissions`.
- Rate limiting enforces `10/minute` on `/api/v1/documents/upload`.

**Configuration required**:
- `UPLOAD_DIR`, `MAX_FILE_SIZE_MB`, `ALLOWED_EXTENSIONS`, `RATE_LIMIT_UPLOAD`, `EMBEDDING_MODEL`, `EMBEDDING_DEVICE`, `CHUNK_SIZE`, `CHUNK_OVERLAP`.

**Critical test scenarios**:
- Happy path: upload TXT/PDF/DOCX → wait/run pipeline → verify `COMPLETED`, chunks in PostgreSQL, vectors in Qdrant, verifies **AC-1**, **AC-2**.
- Duplicate & validation: upload same file twice (`409`), upload `.exe` or spoofed PDF header (`415`), upload oversized file (`413`), verifies **AC-1**.
- RBAC & deletion: User B cannot read User A's `private` doc (`403`), User A shares `READ` with User B (`200`), User B cannot `DELETE` with `READ` only (`403`), User A deletes doc and Qdrant + DB rows are removed, verifies **AC-3**, **AC-4**, **AC-5**.

## Build plan

1. **Migration & Config (`core/config.py`, `database/models.py`, Alembic)**: Add upload/chunking/embedding settings and Alembic migration adding `search_vector` (`tsvector` + GIN) to `document_chunks` (satisfies **AC-2**).
2. **Ingestion Modules (`ingestion/`)**: Implement `extractor.py`, `cleaner.py`, `chunker.py`, `embedder.py`, and `pipeline.py` (`UPLOADED` → `PROCESSING` → `COMPLETED` | `FAILED`) (satisfies **AC-1**, **AC-2**).
3. **Document Service, RBAC & Routes (`services/document_service.py`, `api/routes/documents.py`)**: Implement upload validation, `409` deduplication, startup reconciliation for stuck `PROCESSING`/`DELETING`, document CRUD, `/status`, `/permissions`, and `DELETE` across PostgreSQL + Qdrant (satisfies **AC-1**, **AC-3**, **AC-4**, **AC-5**).
4. **Phase 2 Pytest Suite (`tests/test_phase2.py`)**: Test upload validation, deduplication, ingestion pipeline (mocked embedder for fast CI + live DB/Qdrant), RBAC sharing/isolation, and deletion (satisfies **AC-1** to **AC-5**).

## Consequences

- `backend/requirements.txt` will add `pymupdf`, `python-docx`, and `sentence-transformers`.
- First run of `BAAI/bge-base-en-v1.5` downloads ~440 MB to local HuggingFace cache.

## Follow-up

- Confirm this spec, then run `/develop 0003-phase-2-ingestion-documents-rbac.md` to implement Phase 2.
