# 0002. Phase 1 database schema, authentication, and health API

**Date**: 2026-12-26
**Status**: Accepted

## Summary

This spec defines Phase 1 of the Self Reflective Enterprise Knowledge Assistant: setting up all eight PostgreSQL tables via SQLAlchemy and Alembic, initializing the Qdrant `enterprise_documents` collection, implementing JWT authentication and rate limiting, and upgrading the `/api/v1/health` endpoint to verify PostgreSQL, Qdrant, and Ollama. Phase 1 establishes the persistent data and security foundation for document ingestion and querying.

## Context

Phase 0 scaffolded the repository, virtual environment, and running Docker containers for PostgreSQL (`:5432`) and Qdrant (`:6333`), alongside host Ollama (`:11434`). Before building document ingestion (Phase 2) or RAG querying (Phase 3), the backend needs its canonical relational tables, vector collection, user authentication, admin bootstrap, structured `trace_id` logging, and dependency health checks.

## Requirements

**User stories**:
- As an employee, I want to register and log in so that I receive a JWT Bearer token to access private endpoints.
- As an operator, I want the system to seed an initial admin account from environment config and check PostgreSQL, Qdrant, and Ollama health so that the platform starts safely and monitors dependencies.

**Acceptance criteria**:
- **AC-1**: Alembic initial migration creates all 8 tables (`users`, `documents`, `document_permissions`, `document_chunks`, `queries`, `query_results`, `retrieval_logs`, `evaluation_logs`) with UUID primary keys, `visibility`, `stage`, `progress`, `trace_id`, indexes, and `updated_at` triggers/hooks, and `enterprise_documents` (768 dims, COSINE, `document_id` and `owner_id` keyword indexes) exists in Qdrant.
- **AC-2**: `POST /api/v1/auth/register` hashes passwords with Argon2id, assigns role `employee`, rejects any client supplied `role` field with HTTP `422`, and returns `409` on duplicate email.
- **AC-3**: `POST /api/v1/auth/login` verifies credentials, returns a signed `HS256` JWT (`expires_in: 3600`, `iss`, `aud`), and `GET /api/v1/auth/me` validates `exp`/`iss`/`aud` and rejects missing/invalid tokens or `is_active = false` users with HTTP `401`.
- **AC-4**: Startup/CLI admin bootstrap seeds the admin user from `ADMIN_EMAIL` and `ADMIN_PASSWORD` idempotently without public registration races.
- **AC-5**: Rate limiting enforces `5/minute` on `/api/v1/auth/login` and returns HTTP `429` with the standard error envelope and `trace_id` when exceeded.
- **AC-6**: `GET /api/v1/health` checks PostgreSQL, Qdrant, and Ollama, returning HTTP `200` when healthy and HTTP `503` (`DEPENDENCY_UNAVAILABLE`) when any core dependency is unreachable, while never exposing credentials or stack traces.

## Options considered

### Option 1: pwdlib (Argon2id), PyJWT, and slowapi in memory

Use `pwdlib[argon2]` for password hashing, `PyJWT` for Bearer tokens, and `slowapi` with an in memory store for single node rate limiting.

**Pros**:
- Modern Argon2id hashing with no 72 byte bcrypt truncation limit.
- Lightweight, actively maintained `PyJWT` library.
- Zero extra infrastructure containers needed for single node MVP rate limiting.

**Cons**:
- In memory rate limits reset on server restart and do not share across multiple worker processes.

### Option 2: bcrypt, python-jose, and Redis

Use `bcrypt`, `python-jose`, and add a Redis container for distributed rate limit counters.

**Pros**:
- Shared rate limit counters across multiple backend replicas.

**Cons**:
- `python-jose` maintenance has lagged and Redis adds operational overhead before multi replica scaling is needed.

## Decision

**Chosen option**: Option 1: pwdlib (Argon2id), PyJWT, and slowapi in memory

We will implement Phase 1 authentication with `pwdlib[argon2]` and `PyJWT`, rate limiting with `slowapi` (in memory), sync SQLAlchemy (`postgresql+psycopg://`) with Alembic migrations, and full dependency health checks.

## Rationale

Option 1 keeps the single node MVP simple and reliable while using modern, actively maintained Python security libraries (`pwdlib[argon2]` and `PyJWT`). Adding Redis can be deferred until horizontal scaling requires distributed rate limit state.

## Feature design

**Data model sketch**:
- `users`: `id` (UUID PK), `username`, `email` (unique), `password_hash`, `role` (`employee` default), `is_active` (`true` default), `created_at`, `updated_at`.
- `documents`, `document_permissions`, `document_chunks`, `queries`, `query_results`, `retrieval_logs`, `evaluation_logs`: exact canonical definitions per `context/schema.md` (including `visibility`, `stage`, `progress`, `trace_id`, and `tsvector` GIN index support for Phase 3 FTS).

**API surface**:
| Endpoint | Method | Key inputs | Key outputs | Auth | Key errors |
|---|---|---|---|---|---|
| `/api/v1/auth/register` | POST | `username`, `email`, `password` | `user_id`, `username`, `email`, `role` | public | `409`, `422` |
| `/api/v1/auth/login` | POST | `email`, `password` | `access_token`, `token_type`, `expires_in` | public | `401`, `422`, `429` |
| `/api/v1/auth/me` | GET | Bearer header | `user_id`, `username`, `email`, `role` | bearer | `401` |
| `/api/v1/health` | GET | none | `api`, `postgresql`, `qdrant`, `llm_provider` | public | `503` |

**Value sourcing**:
| Action | Value produced / displayed | Source |
|---|---|---|
| Register | `role` | Hardcoded `"employee"` (rejects client `role`) |
| Login | `access_token`, `expires_in` | Signed by `PyJWT` using `JWT_SECRET_KEY`, `JWT_EXPIRES_IN` |
| Auth me | `user_id`, `username`, `email`, `role` | `users` table row matched by JWT `sub` claim |
| Health | `postgresql`, `qdrant`, `llm_provider` | Live probes (`SELECT 1`, Qdrant collections check, Ollama `/api/tags`) |
| All responses | `trace_id` | Request middleware UUID (`X-Trace-ID` header or generated) |

**Key invariants**:
- Every response (success and error) carries `trace_id` and never leaks stack traces or secrets.
- `users.updated_at` and `documents.updated_at` update automatically on row modification.
- Qdrant `enterprise_documents` collection uses `768` dimensions and `COSINE` distance.

**Security model**:
- Passwords hashed with Argon2id (`pwdlib`).
- JWT validates `exp`, `iss`, `aud`, and verifies `user.is_active == True` in PostgreSQL on each authenticated request.
- Admin account is seeded from `ADMIN_EMAIL` and `ADMIN_PASSWORD` on startup or CLI.

**Configuration required**:
- `JWT_SECRET_KEY`, `JWT_ALGORITHM`, `JWT_EXPIRES_IN`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `DATABASE_URL`, `QDRANT_URL`, `QDRANT_COLLECTION`, `OLLAMA_BASE_URL`, `CORS_ORIGINS`, `RATE_LIMIT_LOGIN`.

**Critical test scenarios**:
- Happy path: register → login → call `/auth/me` → expect `200` with user profile, verifies **AC-2**, **AC-3**.
- Admin bootstrap & schema: run Alembic migration + admin seed → confirm all 8 tables and Qdrant collection exist, verifies **AC-1**, **AC-4**.
- Failure & security: send `"role": "admin"` on `/auth/register` (`422`), deactivate user and call `/auth/me` (`401`), exceed `5/minute` on `/auth/login` (`429`), and simulate Qdrant/Ollama down on `/health` (`503`), verifies **AC-2**, **AC-3**, **AC-5**, **AC-6**.

## Build plan

1. **Core config, logging, exceptions & CORS (`core/`)**: Add `trace_id` middleware, standard JSON success/error envelopes, and `CORS_ORIGINS` middleware (satisfies **AC-5**, **AC-6**).
2. **SQLAlchemy models, Alembic migration & Qdrant init (`database/`)**: Define all 8 ORM models from `context/schema.md`, generate and apply Alembic migration to live PostgreSQL, and initialize Qdrant `enterprise_documents` collection (satisfies **AC-1**).
3. **Security, admin bootstrap & Auth routes (`core/security.py`, `api/routes/auth.py`)**: Implement Argon2id hashing, `PyJWT` tokens, `get_current_user` dependency, `slowapi` rate limiting, and `ADMIN_EMAIL` bootstrap (satisfies **AC-2**, **AC-3**, **AC-4**, **AC-5**).
4. **Health endpoint & Phase 1 pytest suite (`api/routes/health.py`, `tests/`)**: Implement live PostgreSQL/Qdrant/Ollama checks (`200`/`503`) and write/run Phase 1 API + security tests (satisfies **AC-1** to **AC-6**).

## Consequences

- `backend/requirements.txt` will add `pwdlib[argon2]`, `pyjwt`, and `slowapi`.
- Phase 1 establishes the live PostgreSQL tables and Qdrant collection needed by Phase 2 ingestion.

## Follow-up

- Confirm this spec, then run `/develop 0002-phase-1-database-auth-health.md` to implement Phase 1.
