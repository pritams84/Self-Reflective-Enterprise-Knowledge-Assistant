# Frontend Architecture Specification
## Self-Reflective Enterprise Knowledge Assistant

**Version:** 1.0  
**Backend Contract:** `context/API.md` (`/api/v1`)  
**Status:** Planned (Phase 5)

---

## 1. Overview & Goals

The frontend is a **React + TypeScript** Single Page Application (SPA) that provides an enterprise interface for:
- User authentication (Register, Login, Profile)
- Document upload, live ingestion progress tracking, and RBAC permission sharing
- Natural-language querying with Self-RAG/CRAG verification badges, expandable source citations, and DuckDuckGo web-search fallback toggle
- Query history inspection and system health monitoring

---

## 2. Recommended Tech Stack

| Layer | Technology | Reason |
|---|---|---|
| Framework | React 18+ + TypeScript | Type-safe component model matching `API.md` schemas |
| Build Tool | Vite | Fast local HMR and lightweight production bundle |
| Styling | Tailwind CSS | Clean utility-first enterprise UI |
| HTTP / Server State | `fetch` / `axios` + TanStack Query | Caching, retries, and `/documents/{id}/status` polling |
| Routing | React Router v6 | Protected routes (`AuthGuard`) and clean URLs |

---

## 3. Recommended Folder Structure

```plaintext
frontend/
├── src/
│   ├── api/
│   │   ├── client.ts          # Base HTTP client (Bearer token, trace_id, error envelope)
│   │   ├── auth.ts            # /auth/register, /auth/login, /auth/me
│   │   ├── documents.ts       # /documents/upload, list, status, permissions, delete
│   │   ├── query.ts           # /query, /query/{id}, /query/{id}/evaluation, /history
│   │   └── health.ts          # /health
│   ├── components/
│   │   ├── AuthGuard.tsx
│   │   ├── CitationCard.tsx   # Displays filename, page_number, section, snippet
│   │   ├── VerificationBadge.tsx # PASSED / FAILED / SKIPPED / ABSTAINED
│   │   ├── PermissionModal.tsx   # GET/POST/DELETE /documents/{id}/permissions
│   │   └── HealthIndicator.tsx
│   ├── context/
│   │   └── AuthContext.tsx
│   ├── pages/
│   │   ├── LoginPage.tsx
│   │   ├── RegisterPage.tsx
│   │   ├── DocumentsPage.tsx
│   │   ├── ChatPage.tsx
│   │   └── HistoryPage.tsx
│   ├── types/
│   │   └── api.ts             # TypeScript interfaces matching context/API.md
│   ├── App.tsx
│   └── main.tsx
├── package.json
└── Dockerfile
```

---

## 4. Core Flows & Backend Integration

### 4.1 Authentication Flow
- `LoginPage` / `RegisterPage` call `POST /api/v1/auth/login` and `POST /api/v1/auth/register`.
- Stores JWT `access_token` in memory / session storage and attaches `Authorization: Bearer <token>` to all private requests.
- `AuthGuard` verifies session via `GET /api/v1/auth/me`; `401` responses clear the token and redirect to `/login`.

### 4.2 Document Management & Live Status Polling
- `DocumentsPage` uploads PDF, DOCX, or TXT via `POST /api/v1/documents/upload` (`multipart/form-data`, `visibility`: `private` | `org`).
- For documents in `UPLOADED` or `PROCESSING`, TanStack Query polls `GET /api/v1/documents/{id}/status` every 2 seconds to display `stage` and `progress` (`0–100%`), stopping on `COMPLETED` or `FAILED`.
- `PermissionModal` manages sharing (`GET/POST/DELETE /api/v1/documents/{id}/permissions`) for owners/admins.

### 4.3 Knowledge Assistant Chat & Citations
- `ChatPage` submits `POST /api/v1/query` with `query`, optional `document_ids` filter, `include_sources: true`, and optional `allow_web_search`.
- Renders:
  - **Answer** (or clear abstention banner when `status === "ABSTAINED"`).
  - **VerificationBadge:** `faithfulness` (`PASSED` | `FAILED` | `SKIPPED`) and `answer_relevance` (`RELEVANT` | `IRRELEVANT` | `SKIPPED`).
  - **Execution Metrics:** `retrieval_method` (`hybrid`, `hybrid+web`, `direct`), `retrieval_retries`, `regeneration_count`, `latency_ms`.
  - **CitationCards:** Expandable list of `sources` showing `filename` (or URL for web search), `page_number`, `section`, and `snippet`.

### 4.4 History & System Health
- `HistoryPage` renders paginated `GET /api/v1/history` (`page`, `page_size`, `status`, `start_date`, `end_date`) and opens full details (`GET /api/v1/query/{id}` + `/evaluation`).
- `HealthIndicator` polls `GET /api/v1/health` and displays a degraded-service banner on HTTP `503`.

---

## 5. Error Handling & Security Rules

- **Standard Envelope:** `client.ts` parses `{ success, trace_id, data }` and `{ success: false, error: { code, message, trace_id } }`, surfacing `trace_id` in support/debug toasts.
- **Rate Limits (`429`):** Display a friendly cooldown notice on `/auth/login`, `/documents/upload`, and `/query`.
- **CORS:** Configure backend `CORS_ORIGINS` to include the Vite dev origin (`http://localhost:5173`) and production frontend origin.
