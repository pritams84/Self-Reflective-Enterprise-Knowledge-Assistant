# Database Schema Specification
## Self-Reflective Enterprise Knowledge Assistant

**Version:** 1.0  
**Primary Database:** PostgreSQL  
**Vector Database:** Qdrant  
**ORM:** SQLAlchemy  
**Primary Key Strategy:** UUID

---

## 1. Purpose

This document defines the **canonical** database schema and data relationships required by the Enterprise Knowledge Assistant (superseding simplified schema examples in `trd.md`, `architecture.md`, and `low-level-system-design.md`).

The system uses two databases:

| Database | Responsibility |
|---|---|
| PostgreSQL | Users, documents, permissions, chunks, queries, logs |
| Qdrant | Document embeddings and vector similarity search |

PostgreSQL stores structured metadata, while Qdrant stores vector representations of document chunks.

---

## 2. Entity Relationship Diagram

```mermaid
erDiagram
    USERS ||--o{ DOCUMENTS : owns
    USERS ||--o{ DOCUMENT_PERMISSIONS : receives
    DOCUMENTS ||--o{ DOCUMENT_PERMISSIONS : grants
    DOCUMENTS ||--o{ DOCUMENT_CHUNKS : contains
    USERS ||--o{ QUERIES : submits
    QUERIES ||--o| QUERY_RESULTS : produces
    QUERIES ||--o{ RETRIEVAL_LOGS : records
    QUERIES ||--o{ EVALUATION_LOGS : records

    USERS {
        UUID id PK
        VARCHAR username
        VARCHAR email
        TEXT password_hash
        VARCHAR role
        BOOLEAN is_active
    }

    DOCUMENTS {
        UUID id PK
        UUID owner_id FK
        VARCHAR filename
        VARCHAR file_type
        TEXT storage_path
        VARCHAR checksum
        VARCHAR visibility
        VARCHAR status
        VARCHAR stage
        INTEGER progress
        INTEGER total_chunks
    }

    DOCUMENT_PERMISSIONS {
        UUID id PK
        UUID document_id FK
        UUID user_id FK
        VARCHAR permission
    }

    DOCUMENT_CHUNKS {
        UUID id PK
        UUID document_id FK
        INTEGER chunk_index
        TEXT content
        INTEGER page_number
        VARCHAR section
        UUID vector_id
    }

    QUERIES {
        UUID id PK
        UUID trace_id
        UUID user_id FK
        TEXT original_query
        TEXT rewritten_query
        VARCHAR status
    }

    QUERY_RESULTS {
        UUID id PK
        UUID query_id FK
        TEXT answer
        VARCHAR verification_status
    }

    RETRIEVAL_LOGS {
        UUID id PK
        UUID query_id FK
        UUID trace_id
        VARCHAR retrieval_method
        JSONB retrieved_chunks
        VARCHAR relevance_result
    }

    EVALUATION_LOGS {
        UUID id PK
        UUID query_id FK
        UUID trace_id
        VARCHAR faithfulness_result
        VARCHAR relevance_result
        JSONB evaluation_details
    }
```

---

## 3. PostgreSQL Table Definitions

### 3.1 Users Table

Table: `users`

| Column | Data Type | Constraint |
|---|---|---|
| id | UUID | Primary Key |
| username | VARCHAR(100) | NOT NULL |
| email | VARCHAR(255) | UNIQUE, NOT NULL |
| password_hash | TEXT | NOT NULL |
| role | VARCHAR(30) | NOT NULL |
| is_active | BOOLEAN | DEFAULT TRUE |
| created_at | TIMESTAMPTZ | DEFAULT NOW() |
| updated_at | TIMESTAMPTZ | DEFAULT NOW() |

Allowed roles:

- admin
- employee
- manager
- hr
- developer

### 3.2 Documents Table

Table: `documents`

| Column | Data Type | Constraint |
|---|---|---|
| id | UUID | Primary Key |
| owner_id | UUID | FK → users.id |
| filename | VARCHAR(255) | NOT NULL |
| file_type | VARCHAR(20) | NOT NULL |
| storage_path | TEXT | NOT NULL |
| checksum | VARCHAR(128) | NOT NULL |
| visibility | VARCHAR(20) | NOT NULL DEFAULT 'private' |
| status | VARCHAR(30) | NOT NULL |
| stage | VARCHAR(30) | NULL |
| progress | INTEGER | DEFAULT 0 |
| total_chunks | INTEGER | DEFAULT 0 |
| error_message | TEXT | NULL |
| created_at | TIMESTAMPTZ | DEFAULT NOW() |
| updated_at | TIMESTAMPTZ | DEFAULT NOW() |

Document statuses:

```text
UPLOADED
PROCESSING
COMPLETED
FAILED
DELETING
DELETED
```

A unique constraint on `(owner_id, checksum)` can prevent duplicate uploads by the same owner. If multiple users share documents, the deduplication policy should be adjusted accordingly.

### 3.3 Document Permissions Table

Table: `document_permissions`

| Column | Data Type | Constraint |
|---|---|---|
| id | UUID | Primary Key |
| document_id | UUID | FK → documents.id |
| user_id | UUID | FK → users.id |
| permission | VARCHAR(20) | NOT NULL |
| created_at | TIMESTAMPTZ | DEFAULT NOW() |

Allowed permissions:

```text
READ
WRITE
ADMIN
```

Unique constraint:

```sql
UNIQUE(document_id, user_id)
```

The owner should automatically have administrative access to their document.

### 3.4 Document Chunks Table

Table: `document_chunks`

| Column | Data Type | Constraint |
|---|---|---|
| id | UUID | Primary Key |
| document_id | UUID | FK → documents.id |
| chunk_index | INTEGER | NOT NULL |
| content | TEXT | NOT NULL |
| page_number | INTEGER | NULL |
| section | VARCHAR(255) | NULL |
| vector_id | UUID | UNIQUE |
| token_count | INTEGER | NULL |
| created_at | TIMESTAMPTZ | DEFAULT NOW() |

Unique constraint:

```sql
UNIQUE(document_id, chunk_index)
```

This table stores chunk metadata and text. The corresponding embedding is stored in Qdrant.

### 3.5 Queries Table

Table: `queries`

| Column | Data Type | Constraint |
|---|---|---|
| id | UUID | Primary Key |
| user_id | UUID | FK → users.id |
| original_query | TEXT | NOT NULL |
| rewritten_query | TEXT | NULL |
| status | VARCHAR(30) | NOT NULL |
| created_at | TIMESTAMPTZ | DEFAULT NOW() |
| completed_at | TIMESTAMPTZ | NULL |

Query statuses:

```text
PENDING
IN_PROGRESS
COMPLETED
ABSTAINED
FAILED
```

### 3.6 Query Results Table

Table: `query_results`

| Column | Data Type | Constraint |
|---|---|---|
| id | UUID | Primary Key |
| query_id | UUID | FK → queries.id, UNIQUE |
| answer | TEXT | NULL |
| verification_status | VARCHAR(30) | NULL |
| retrieval_retry_count | INTEGER | DEFAULT 0 |
| regeneration_count | INTEGER | DEFAULT 0 |
| created_at | TIMESTAMPTZ | DEFAULT NOW() |

Verification statuses:

```text
PASSED
FAILED
NOT_EVALUATED
ABSTAINED
```

### 3.7 Retrieval Logs Table

Table: `retrieval_logs`

| Column | Data Type | Constraint |
|---|---|---|
| id | UUID | Primary Key |
| query_id | UUID | FK → queries.id |
| retrieval_method | VARCHAR(30) | NOT NULL |
| retrieved_chunks | JSONB | NOT NULL |
| relevance_result | VARCHAR(30) | NULL |
| retrieval_attempt | INTEGER | DEFAULT 0 |
| latency_ms | INTEGER | NULL |
| created_at | TIMESTAMPTZ | DEFAULT NOW() |

Retrieval methods:

```text
VECTOR
BM25
HYBRID
CORRECTIVE
```

### 3.8 Evaluation Logs Table

Table: `evaluation_logs`

| Column | Data Type | Constraint |
|---|---|---|
| id | UUID | Primary Key |
| query_id | UUID | FK → queries.id |
| faithfulness_result | VARCHAR(30) | NULL |
| relevance_result | VARCHAR(30) | NULL |
| evaluation_details | JSONB | NULL |
| created_at | TIMESTAMPTZ | DEFAULT NOW() |

Evaluation results must be based on actual grader execution.

---

## 4. SQL Schema

```sql
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    username VARCHAR(100) NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    role VARCHAR(30) NOT NULL DEFAULT 'employee',
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE documents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_id UUID NOT NULL REFERENCES users(id),
    filename VARCHAR(255) NOT NULL,
    file_type VARCHAR(20) NOT NULL,
    storage_path TEXT NOT NULL,
    checksum VARCHAR(128) NOT NULL,
    visibility VARCHAR(20) NOT NULL DEFAULT 'private' CHECK (visibility IN ('private', 'org')),
    status VARCHAR(30) NOT NULL DEFAULT 'UPLOADED',
    stage VARCHAR(30),
    progress INTEGER NOT NULL DEFAULT 0 CHECK (progress BETWEEN 0 AND 100),
    total_chunks INTEGER DEFAULT 0,
    error_message TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),

    CONSTRAINT uq_owner_checksum
        UNIQUE(owner_id, checksum)
);

CREATE TABLE document_permissions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    document_id UUID NOT NULL
        REFERENCES documents(id) ON DELETE CASCADE,
    user_id UUID NOT NULL
        REFERENCES users(id) ON DELETE CASCADE,
    permission VARCHAR(20) NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),

    CONSTRAINT uq_document_user
        UNIQUE(document_id, user_id)
);

CREATE TABLE document_chunks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    document_id UUID NOT NULL
        REFERENCES documents(id) ON DELETE CASCADE,
    chunk_index INTEGER NOT NULL,
    content TEXT NOT NULL,
    page_number INTEGER,
    section VARCHAR(255),
    vector_id UUID UNIQUE,
    token_count INTEGER,
    created_at TIMESTAMPTZ DEFAULT NOW(),

    CONSTRAINT uq_document_chunk
        UNIQUE(document_id, chunk_index)
);

CREATE TABLE queries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    trace_id UUID NOT NULL,
    user_id UUID NOT NULL REFERENCES users(id),
    original_query TEXT NOT NULL,
    rewritten_query TEXT,
    status VARCHAR(30) NOT NULL DEFAULT 'PENDING',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    completed_at TIMESTAMPTZ
);

CREATE TABLE query_results (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    query_id UUID UNIQUE NOT NULL
        REFERENCES queries(id) ON DELETE CASCADE,
    answer TEXT,
    verification_status VARCHAR(30),
    retrieval_retry_count INTEGER DEFAULT 0,
    regeneration_count INTEGER DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE retrieval_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    query_id UUID NOT NULL
        REFERENCES queries(id) ON DELETE CASCADE,
    trace_id UUID NOT NULL,
    retrieval_method VARCHAR(30) NOT NULL,
    retrieved_chunks JSONB NOT NULL DEFAULT '[]',
    relevance_result VARCHAR(30),
    retrieval_attempt INTEGER DEFAULT 0,
    latency_ms INTEGER,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE evaluation_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    query_id UUID NOT NULL
        REFERENCES queries(id) ON DELETE CASCADE,
    trace_id UUID NOT NULL,
    faithfulness_result VARCHAR(30),
    relevance_result VARCHAR(30),
    evaluation_details JSONB,
    created_at TIMESTAMPTZ DEFAULT NOW()
);
```

---

## 5. Indexing Strategy

```sql
CREATE INDEX idx_documents_owner
ON documents(owner_id);

CREATE INDEX idx_documents_status
ON documents(status);

CREATE INDEX idx_document_chunks_document
ON document_chunks(document_id);

CREATE INDEX idx_queries_user
ON queries(user_id);

CREATE INDEX idx_queries_created
ON queries(created_at DESC);

CREATE INDEX idx_queries_status
ON queries(status);

CREATE INDEX idx_retrieval_query
ON retrieval_logs(query_id);

CREATE INDEX idx_evaluation_query
ON evaluation_logs(query_id);

CREATE INDEX idx_documents_visibility
ON documents(visibility);

CREATE INDEX idx_queries_trace
ON queries(trace_id);

CREATE INDEX idx_retrieval_trace
ON retrieval_logs(trace_id);

CREATE INDEX idx_evaluation_trace
ON evaluation_logs(trace_id);

CREATE INDEX idx_document_permissions_user
ON document_permissions(user_id);
```

> **`updated_at` Maintenance Rule:** All tables with `updated_at` (`users`, `documents`) must maintain it via SQLAlchemy `onupdate=func.now()` and/or a PostgreSQL `BEFORE UPDATE` trigger.

For filename search, consider PostgreSQL trigram indexes. For large-scale BM25 retrieval, use a dedicated search index or a PostgreSQL full-text search implementation.

---

## 6. Qdrant Schema

### Collection Name

```text
enterprise_documents
```

### Collection Configuration

| Property | Value |
|---|---|
| Collection | enterprise_documents (canonical; also used for `QDRANT_COLLECTION`) |
| Distance | COSINE |
| Vector size | Based on embedding model (e.g., 768 for `BAAI/bge-base-en-v1.5`) |
| Payload | Document and chunk metadata (`document_id`, `chunk_id`, `owner_id`, `filename`, `page_number`, `section`, `content`) |
| Payload Indexes | `document_id` (keyword), `owner_id` (keyword) |
| Point ID | UUID (stored in PostgreSQL `document_chunks.vector_id` as `UUID`) |

The vector size must be obtained from the selected embedding model rather than hardcoded independently.

### Example Qdrant Point

```json
{
  "id": "chunk-uuid",
  "vector": [0.12, 0.45, 0.67],
  "payload": {
    "document_id": "document-uuid",
    "chunk_id": "chunk-uuid",
    "owner_id": "user-uuid",
    "filename": "HR_Policy.pdf",
    "page_number": 4,
    "section": "Annual Leave",
    "content": "Employees receive 24 annual leaves."
  }
}
```

### Payload Indexes

Create indexes for frequently filtered fields:

```text
document_id
owner_id
```

Where the authorization design uses explicit user or tenant permissions, consider maintaining an indexed access-scope field or using a carefully designed permission filter.

The application must apply authorization filters before returning results to the LLM.

---

## 7. Database Relationships

```text
USERS
  |
  | 1:N
  v
DOCUMENTS
  |
  | 1:N
  v
DOCUMENT_CHUNKS
  |
  | 1:1 mapping through vector_id
  v
QDRANT POINTS

USERS
  |
  | 1:N
  v
QUERIES
  |
  +------ QUERY_RESULTS
  |
  +------ RETRIEVAL_LOGS
  |
  +------ EVALUATION_LOGS

USERS
  |
  +------ DOCUMENT_PERMISSIONS
              |
              v
          DOCUMENTS
```

---

## 8. Data Lifecycle

### Document Lifecycle

```text
UPLOAD
  |
  v
VALIDATE
  |
  v
EXTRACT
  |
  v
CHUNK
  |
  v
EMBED
  |
  v
STORE IN QDRANT
  |
  v
SAVE METADATA
  |
  v
COMPLETED
```

If processing fails, mark the document as `FAILED`, log the error, and clean up partial records or retry safely.

### Query Lifecycle

```text
QUERY CREATED
  |
  v
PENDING
  |
  v
IN_PROGRESS
  |
  +------ RETRIEVAL LOGS
  |
  +------ EVALUATION LOGS
  |
  v
ANSWER GENERATED
  |
  v
VERIFICATION
  |
  +------ COMPLETED
  |
  +------ ABSTAINED
  |
  +------ FAILED
```

---

## 9. Data Integrity and Security

1. Use foreign keys for relational integrity.
2. Use UUIDs for entity identifiers.
3. Use transactions for relational updates.
4. Store password hashes, never plaintext passwords.
5. Enforce document access permissions in application queries.
6. Filter Qdrant and BM25 retrieval using the authorized document scope.
7. Keep original files outside publicly accessible directories.
8. Delete Qdrant vectors when documents are deleted.
9. Keep query and evaluation logs access-controlled.
10. Use retention policies for logs and original documents.

### Deletion Consistency

PostgreSQL and Qdrant cannot share a single ACID transaction.

Use a deletion state machine:

```text
ACTIVE
  |
  v
DELETING
  |
  v
DELETE QDRANT POINTS
  |
  v
DELETE CHUNK METADATA
  |
  v
DELETE ORIGINAL FILE
  |
  v
DELETED
```

Use retries and reconciliation jobs if one storage operation fails. Do not mark a document fully deleted while its vectors remain searchable.

---

## 10. Future Schema Extensions

The following tables can be introduced when the application grows:

| Table | Purpose |
|---|---|
| organizations | Multi-tenant support |
| teams | Team-based document access |
| roles | Configurable roles |
| permissions | Fine-grained permissions |
| document_versions | Version history |
| ingestion_jobs | Background job tracking |
| query_feedback | User feedback |
| prompt_versions | Prompt version management |
| model_configs | Model configuration tracking |
| audit_logs | Security and activity tracking |

---

## 11. Schema Completion Checklist

- [ ] Users table
- [ ] Documents table
- [ ] Document permissions table
- [ ] Document chunks table
- [ ] Queries table
- [ ] Query results table
- [ ] Retrieval logs table
- [ ] Evaluation logs table
- [ ] Foreign keys
- [ ] Unique constraints
- [ ] Indexes
- [ ] Qdrant collection
- [ ] Qdrant payload indexes
- [ ] Document deletion consistency
- [ ] Authorization enforcement
- [ ] Database migration scripts
- [ ] Integration tests

---

## 12. Final Outcome

PostgreSQL acts as the source of truth for application entities and metadata, while Qdrant provides semantic retrieval.

The schema supports the complete lifecycle:

1. User authentication.
2. Document upload and processing.
3. Chunk storage and vector indexing.
4. Permission-aware hybrid retrieval.
5. LangGraph query execution.
6. Retrieval and answer evaluation.
7. Source citation tracking.
8. Query history and observability.
9. Safe document deletion.

This schema is the foundation for implementing the backend repositories, SQLAlchemy models, Alembic migrations, and Qdrant integration.