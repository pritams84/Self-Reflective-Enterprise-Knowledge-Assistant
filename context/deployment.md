# Deployment Guide & Infrastructure Specification
## Self-Reflective Enterprise Knowledge Assistant

**Version:** 1.0  
**Orchestration:** Docker & Docker Compose  
**Aligned With:** `architecture.md`, `trd.md`, `low-level-system-design.md`, `API.md`, `schema.md`, `constraint.md`

---

## 1. Purpose

This document defines the container topology, environment configuration, startup/migration workflow, persistence strategy, health verification, and production hardening guidelines for deploying the **Self-Reflective Enterprise Knowledge Assistant**.

---

## 2. Service Topology

Initial deployment uses **Docker Compose** to coordinate the application services (PostgreSQL and Qdrant run in isolated containers with persistent volumes—no native local database install is required; the React frontend is deferred for now):

```plaintext
docker-compose
├── backend       (Python 3.12 / FastAPI / LangGraph — port 8000)
├── postgres      (PostgreSQL 15+ — port 5432, containerized)
├── qdrant        (Qdrant Vector DB — port 6333, containerized)
└── [frontend]    (React UI — deferred / out of scope for initial backend build)
```

> **LLM Service:** Ollama (`qwen2.5:3b`) runs natively on the host machine (`http://localhost:11434`, or `http://host.docker.internal:11434` from inside Docker containers). On **Linux**, `docker-compose.yml` must include `extra_hosts: ["host.docker.internal:host-gateway"]` on `backend`.

---

## 3. Prerequisites & Hardware Baseline

### 3.1 Software
- Docker & Docker Compose
- Python `3.12` (for local non-containerized development; Node.js/React deferred)

### 3.2 Hardware (Local / Single-Node — Concurrent `qwen2.5:3b` + `bge-base-en-v1.5` + `bge-reranker-base`)
- **Minimum (Hosted LLM API):** 4 CPU cores, 8 GB RAM, 20 GB storage.
- **Recommended (Local 3B LLM + BGE models):** 8 CPU cores, 16 GB RAM, 50 GB SSD (8 GB VRAM GPU optional for faster inference).

---

## 4. Environment Configuration

Copy `.env.example` to `.env` (never commit `.env` to version control) and configure with real secrets:

```env
# Application
APP_ENV=development
LOG_LEVEL=INFO

# Security / JWT
JWT_SECRET_KEY=<replace-with-strong-random-secret>
JWT_ALGORITHM=HS256
JWT_EXPIRES_IN=3600

# Databases
DATABASE_URL=postgresql+psycopg://user:password@postgres:5432/ragdb
QDRANT_URL=http://qdrant:6333
QDRANT_COLLECTION=enterprise_documents

# Admin Bootstrap
ADMIN_EMAIL=admin@example.com
ADMIN_PASSWORD=<replace-with-strong-admin-password>

# File Uploads & Security
UPLOAD_DIR=/app/data/uploads
MAX_FILE_SIZE_MB=25
ALLOWED_EXTENSIONS=pdf,docx,txt
CORS_ORIGINS=http://localhost:3000,http://localhost:8000
RATE_LIMIT_LOGIN=5/minute
RATE_LIMIT_UPLOAD=10/minute
RATE_LIMIT_QUERY=30/minute

# LLM & Models
LLM_PROVIDER=ollama
LLM_MODEL=qwen2.5:3b
OLLAMA_BASE_URL=http://localhost:11434   # Use http://host.docker.internal:11434 when backend runs in Docker
LLM_TIMEOUT_SECONDS=60
EMBEDDING_MODEL=BAAI/bge-base-en-v1.5
RERANKER_MODEL=BAAI/bge-reranker-base
EMBEDDING_DEVICE=cpu
HF_HOME=/root/.cache/huggingface

# RAG & LangGraph Guardrails
CHUNK_SIZE=800
CHUNK_OVERLAP=150
RETRIEVAL_TOP_K=10
RERANK_TOP_K=5
RRF_K=60
MAX_RETRIEVAL_RETRIES=2
MAX_REGENERATION_RETRIES=2

# Observability (Optional)
LANGCHAIN_TRACING_V2=true
LANGCHAIN_API_KEY=<optional-langsmith-key>
LANGCHAIN_PROJECT=enterprise-knowledge-assistant
```

> **Constraint:** Changing `EMBEDDING_MODEL` in an active environment requires re-indexing all documents in Qdrant so vector dimensions remain consistent.

---

## 5. Persistent Storage & Volumes

Mount named volumes / host directories so data survives container restarts:

| Volume / Path | Service | Purpose |
|---|---|---|
| `postgres_data` → `/var/lib/postgresql/data` | `postgres` | Users, documents, permissions, chunks, queries, evaluation logs |
| `qdrant_data` → `/qdrant/storage` | `qdrant` | Vector embeddings and payload indexes |
| `backend_uploads` → `/app/data/uploads` | `backend` | Raw uploaded PDF, DOCX, TXT files |
| `hf_cache` → `/root/.cache/huggingface` | `backend` | Persists `bge-base-en-v1.5` and `bge-reranker-base` (~1.5 GB) across rebuilds |

---

## 6. Deployment & Startup Workflow

1. **Build and Start Services:**
   ```bash
   docker compose up -d --build
   ```
2. **Run Database Migrations:**
   - Apply PostgreSQL schema migrations (SQLAlchemy / Alembic) so `users`, `documents`, `document_permissions`, `document_chunks`, `queries`, `query_results`, `retrieval_logs`, and `evaluation_logs` are initialized.
3. **Initialize Qdrant Collection:**
   - Ensure the target Qdrant collection exists with vector dimensions matching `EMBEDDING_MODEL` (e.g., `768` for `BAAI/bge-base-en-v1.5`).
4. **Verify System Health:**
   - Call `GET http://localhost:8000/api/v1/health` and confirm HTTP `200` (target < 500 ms) with healthy status for PostgreSQL, Qdrant, and LLM provider.
   - If any core dependency is unreachable, the API must return HTTP `503` (`Dependency unavailable`).

---

## 7. Observability & Monitoring

- **Request Tracing:** Every request generates/propagates a `trace_id` across FastAPI logs, PostgreSQL `retrieval_logs` / `evaluation_logs`, and LangSmith.
- **Workflow Tracing:** LangSmith captures LangGraph node transitions, CRAG retries, and faithfulness grading.
- **System Metrics:** Expose Prometheus metrics (request latency, retrieval latency, error rates, HTTP `429`/`503` counts) for Grafana dashboards.

---

## 8. Production Hardening Checklist

- [ ] Terminate TLS via a reverse proxy (Nginx / Traefik / Cloud ALB) in front of `frontend` and `backend`.
- [ ] Store `JWT_SECRET_KEY`, DB credentials, and LLM API keys in a secrets manager rather than plain `.env` files.
- [ ] Run containers as non-root users with read-only root filesystems where possible.
- [ ] Enforce API rate limiting on `/auth/login`, `/documents/upload`, and `/query`.
- [ ] Configure automated PostgreSQL backups and Qdrant collection snapshots.
- [ ] Run the pre-release evaluation gate (`context/accuracy.md`) before promoting new model or prompt versions.
