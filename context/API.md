# API Specification
## Self-Reflective Enterprise Knowledge Assistant

**Version:** 1.0  
**Base URL:** `/api/v1`  
**Framework:** FastAPI  
**Authentication:** JWT Bearer Token  
**Response Format:** JSON

---

## 1. Overview

This document defines the **canonical** REST API contracts for the Enterprise Knowledge Assistant (superseding illustrative request/response examples in `trd.md`, `architecture.md`, and `low-level-system-design.md`).

The API supports:

- User authentication
- Document upload and management
- Document processing status
- Natural-language queries
- RAG workflow execution
- Source citations
- Query history
- Evaluation results
- System health monitoring

## 2. API Architecture

```mermaid
flowchart TD
    A[React Frontend] --> B[FastAPI]
    B --> C[JWT Authentication]
    C --> D[Authorization / RBAC]
    D --> E[API Routes]

    E --> F[Document Service]
    E --> G[Query Service]
    E --> H[History Service]

    F --> I[Ingestion Pipeline]
    G --> J[LangGraph Workflow]

    I --> K[(PostgreSQL)]
    I --> L[(Qdrant)]

    J --> K
    J --> L
    J --> M[LLM Provider]

    J --> N[Evaluation Service]
    N --> K
```

## 3. Common API Standards

### 3.1 Base URL

```text
http://localhost:8000/api/v1
```

### 3.2 Authentication Header

```http
Authorization: Bearer <access_token>
Content-Type: application/json
```

File uploads use `multipart/form-data`.

### 3.3 Standard Success Response

```json
{
  "success": true,
  "message": "Request completed successfully",
  "trace_id": "uuid",
  "data": {}
}
```

### 3.4 Standard Error Response

```json
{
  "success": false,
  "error": {
    "code": "DOCUMENT_NOT_FOUND",
    "message": "The requested document was not found",
    "trace_id": "uuid"
  }
}
```

## 4. Authentication APIs

### 4.1 Register User

**POST** `/auth/register`

Request:

```json
{
  "username": "pritam",
  "email": "pritam@example.com",
  "password": "StrongPassword123"
}
```

Response:

```json
{
  "success": true,
  "data": {
    "user_id": "uuid",
    "username": "pritam",
    "email": "pritam@example.com",
    "role": "employee"
  }
}
```

### 4.2 Login

**POST** `/auth/login`

Request:

```json
{
  "email": "user@example.com",
  "password": "StrongPassword123"
}
```

Response:

```json
{
  "success": true,
  "data": {
    "access_token": "jwt-token",
    "token_type": "bearer",
    "expires_in": 3600
  }
}
```

### 4.3 Get Current User

**GET** `/auth/me`

Authentication required.

Response:

```json
{
  "success": true,
  "data": {
    "user_id": "uuid",
    "username": "pritam",
    "email": "user@example.com",
    "role": "employee"
  }
}
```

## 5. Document APIs

### 5.1 Upload Document

**POST** `/documents/upload`

Authentication required.

Content type: `multipart/form-data`

Request fields:

| Field | Type | Required |
|---|---|---|
| file | File | Yes |
| visibility | String | No |

### 5.1.1 Document Permissions & RBAC Rules

- **Admin Bootstrap (No Public Race):** Admins are seeded explicitly via CLI or `ADMIN_EMAIL` + `ADMIN_PASSWORD` on startup; `/auth/register` always assigns `employee` and rejects any client-supplied `role` with `422`.
- **Visibility:** `private` (default, owner + explicit `document_permissions` only; `admin` does not bypass `private` document ACLs) or `org` (readable by all **authenticated users** regardless of role).
- **Duplicate Upload Policy:** Uploading a file whose `(owner_id, checksum)` already exists returns **HTTP `409 Conflict`** with the existing `document_id`.
- **Role × Permission Matrix:** `READ` allows listing/querying; `WRITE` allows updating metadata; `ADMIN` (owner or granted) allows sharing (`POST/DELETE /permissions`) and deletion (`DELETE /documents/{id}`). Inactive users (`is_active = false`) are rejected immediately on JWT validation (`401`).
- **Fail-Closed Empty Scope:** If `authorized_document_ids` is empty, retrieval **must not** run and the system immediately returns an insufficient-evidence response.
- **Prompt Injection Defense:** Retrieved chunk text is wrapped in `<context>...</context>` delimiters and treated strictly as untrusted data, never as system instructions.

### 5.5 Document Permission Management

- **GET** `/documents/{id}/permissions` (owner/`ADMIN` only) → HTTP `200` returning `{ "items": [{ "user_id": "uuid", "permission": "READ|WRITE|ADMIN" }] }`.
- **POST** `/documents/{id}/permissions` (owner/`ADMIN` only) → Request `{ "user_id": "uuid", "permission": "READ|WRITE|ADMIN" }` → HTTP `200` (upsert grant).
- **DELETE** `/documents/{id}/permissions/{user_id}` (owner/`ADMIN` only) → HTTP `200` (revokes grant; owner's own `ADMIN` access cannot be revoked).

Response — HTTP 202:

```json
{
  "success": true,
  "message": "Document accepted for processing",
  "data": {
    "document_id": "uuid",
    "filename": "HR_Policy.pdf",
    "status": "uploaded"
  }
}
```

### 5.2 List Documents

**GET** `/documents`

Query parameters:

| Parameter | Type | Description |
|---|---|---|
| page | Integer | Page number |
| page_size | Integer | Records per page |
| status | String | Filter by status |
| search | String | Filename search |

Response:

```json
{
  "success": true,
  "data": {
    "items": [
      {
        "document_id": "uuid",
        "filename": "HR_Policy.pdf",
        "file_type": "pdf",
        "status": "completed",
        "total_chunks": 25
      }
    ],
    "pagination": {
      "page": 1,
      "page_size": 10,
      "total": 1
    }
  }
}
```

### 5.3 Get Document Details

**GET** `/documents/{document_id}`

Response:

```json
{
  "success": true,
  "data": {
    "document_id": "uuid",
    "filename": "HR_Policy.pdf",
    "file_type": "pdf",
    "status": "completed",
    "total_chunks": 25,
    "created_at": "2026-12-26T10:00:00Z"
  }
}
```

### 5.4 Get Processing Status

**GET** `/documents/{document_id}/status`

Response:

```json
{
  "success": true,
  "data": {
    "document_id": "uuid",
    "status": "processing",
    "stage": "embedding",
    "progress": 70
  }
}
```

Progress is an optional estimated processing indicator, not a guarantee of exact completion percentage.

### 5.5 Delete Document

**DELETE** `/documents/{document_id}`

Response:

```json
{
  "success": true,
  "message": "Document deletion accepted"
}
```

Deletion must remove or invalidate its source file, PostgreSQL metadata, and Qdrant vectors. The operation should be idempotent.

## 6. Query APIs

### 6.1 Ask Question

**POST** `/query`

Authentication required.

Request:

```json
{
  "query": "What is the annual leave policy?",
  "document_ids": [],
  "include_sources": true
}
```

`document_ids` is optional: `null`/omitted searches all authorized `COMPLETED` documents; `[]` searches none (fail-closed); an explicit list containing any unauthorized, nonexistent, or non-`COMPLETED` ID fails the request with `403`, `404`, or `409`.

Response — HTTP 200:

```json
{
  "success": true,
  "trace_id": "uuid",
  "data": {
    "query_id": "uuid",
    "status": "COMPLETED",
    "answer": "Employees receive 24 annual leaves per year.",
    "sources": [
      {
        "document_id": "uuid",
        "filename": "HR_Policy.pdf",
        "chunk_id": "uuid",
        "page_number": 4,
        "section": "Annual Leave Policy",
        "snippet": "Employees receive 24 annual leaves."
      }
    ],
    "verification": {
      "faithfulness": "PASSED",
      "answer_relevance": "RELEVANT"
    },
    "execution": {
      "retrieval_method": "hybrid",
      "retrieval_retries": 0,
      "regeneration_count": 0,
      "latency_ms": 3200
    }
  }
}
```

> **Enum Serialization:** API responses serialize canonical uppercase `StrEnum` values (`COMPLETED`, `ABSTAINED`, `FAILED`, `PASSED`, `RELEVANT`, `IRRELEVANT`, `PARTIAL`) matching `schema.md` and `RAGState`.

The example values are illustrative. Verification statuses and execution metrics must be populated from actual workflow execution.

### 6.2 Get Query Details

**GET** `/query/{query_id}`

Response:

```json
{
  "success": true,
  "trace_id": "uuid",
  "data": {
    "query_id": "uuid",
    "query": "What is the annual leave policy?",
    "rewritten_query": null,
    "answer": "Employees receive 24 annual leaves per year.",
    "sources": [],
    "verification": {
      "faithfulness": "PASSED",
      "answer_relevance": "RELEVANT"
    },
    "execution": {
      "retrieval_method": "hybrid",
      "retrieval_retries": 0,
      "regeneration_count": 0
    },
    "status": "COMPLETED",
    "created_at": "2026-12-26T10:00:00Z"
  }
}
```

### 6.3 Query History

**GET** `/history`

Query parameters (`page` defaults to `1`, `page_size` defaults to `10` with max `100`, sorted by `created_at DESC`; `start_date`/`end_date` are inclusive ISO-8601 dates):

| Parameter | Type |
|---|---|
| page | Integer |
| page_size | Integer |
| status | String |
| start_date | Date |
| end_date | Date |

Response:

```json
{
  "success": true,
  "data": {
    "items": [
      {
        "query_id": "uuid",
        "query": "What is the annual leave policy?",
        "status": "completed",
        "created_at": "2026-12-26T10:00:00Z"
      }
    ],
    "pagination": {
      "page": 1,
      "page_size": 10,
      "total": 1
    }
  }
}
```

## 7. Evaluation APIs

### 7.1 Get Query Evaluation

**GET** `/query/{query_id}/evaluation`

Response:

```json
{
  "success": true,
  "data": {
    "query_id": "uuid",
    "retrieval_quality": "RELEVANT",
    "faithfulness": "PASSED",
    "answer_relevance": "RELEVANT",
    "retrieval_retry_count": 0,
    "regeneration_count": 0
  }
}
```

Only expose metrics that were actually computed.

## 8. Health APIs

### 8.1 System Health

**GET** `/health`

Response — HTTP `200` (all dependencies healthy) or HTTP `503` (any core dependency unavailable):

```json
{
  "success": true,
  "trace_id": "uuid",
  "data": {
    "api": "healthy",
    "postgresql": "healthy",
    "qdrant": "healthy",
    "llm_provider": "healthy"
  }
}
```

On dependency outage (HTTP `503`):

```json
{
  "success": false,
  "error": {
    "code": "DEPENDENCY_UNAVAILABLE",
    "message": "One or more core dependencies are unavailable",
    "trace_id": "uuid",
    "details": { "postgresql": "healthy", "qdrant": "unhealthy", "llm_provider": "healthy" }
  }
}
```

Avoid exposing credentials, internal hostnames, or sensitive infrastructure details.

## 9. HTTP Status Codes

| Status | Meaning |
|---|---|
| 200 | Successful request |
| 202 | Accepted for asynchronous processing |
| 400 | Invalid request |
| 401 | Authentication required |
| 403 | Permission denied |
| 404 | Resource not found |
| 409 | Duplicate or conflicting resource |
| 413 | File too large |
| 415 | Unsupported file format |
| 422 | Request validation failed |
| 429 | Rate limit exceeded |
| 500 | Internal server error |
| 503 | Dependency unavailable |

## 10. API to Service Mapping

| API | Service | Main Responsibility |
|---|---|---|
| POST `/auth/login` | AuthService | Authenticate user |
| POST `/documents/upload` | DocumentService | Accept document |
| GET `/documents` | DocumentService | List authorized documents |
| GET `/documents/{id}` | DocumentService | Fetch metadata |
| GET `/documents/{id}/status` | DocumentService | Fetch ingestion stage & progress |
| GET `/documents/{id}/permissions` | DocumentService | List document grants |
| POST `/documents/{id}/permissions` | DocumentService | Grant/update permission |
| DELETE `/documents/{id}/permissions/{user_id}` | DocumentService | Revoke permission |
| DELETE `/documents/{id}` | DocumentService | Delete document |
| POST `/query` | QueryService | Execute LangGraph |
| GET `/query/{id}` | QueryService | Fetch result |
| GET `/query/{id}/evaluation` | QueryService | Fetch evaluation metrics |
| GET `/history` | HistoryService | Fetch query history |
| GET `/health` | HealthService | Check dependencies |

## 11. API Security Requirements

- All private endpoints require JWT authentication.
- Authorization is checked on every document and query resource.
- Users cannot access another user's query history.
- Document IDs provided by users must be permission-checked.
- Rate-limit login, upload, and query endpoints.
- Validate uploaded file size, MIME type, and file content.
- Never expose stack traces or secrets in API responses.
- Enforce permissions in both vector and keyword retrieval.

## 12. Final API Checklist

- [ ] Authentication APIs
- [ ] Document upload API
- [ ] Document listing API
- [ ] Document detail API
- [ ] Document processing status API
- [ ] Document deletion API
- [ ] Query API
- [ ] Query detail API
- [ ] Query history API
- [ ] Query evaluation API
- [ ] Health API
- [ ] JWT authentication
- [ ] Document-level RBAC
- [ ] Request validation
- [ ] Standard error handling
- [ ] API integration tests