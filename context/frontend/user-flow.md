# Frontend User Flow Specification
## Self-Reflective Enterprise Knowledge Assistant

**Version:** 1.0  
**Aligned With:** `context/frontend/architecture.md`, `context/frontend/design.md`, `context/API.md`

---

## 1. Authentication Flow (`/login`, `/register`)

```mermaid
flowchart TD
    A[Visit App] --> B{JWT in Session?}
    B -- No --> C[Redirect to /login]
    B -- Yes --> D[GET /api/v1/auth/me]
    D -- 200 OK --> E[Enter Workspace /chat]
    D -- 401 --> C
    C --> F[Submit Login or Register]
    F -- POST /auth/login 200 --> E
    F -- 401 / 409 / 422 --> G[Show Inline Field Error]
    F -- 429 --> H[Show Cooldown Toast]
```

1. **Register (`/register`):** User enters `username`, `email`, and `password` → `POST /api/v1/auth/register` → redirects to `/login` (or auto-logs in).
2. **Login (`/login`):** User enters `email` and `password` → `POST /api/v1/auth/login` → stores `access_token` and navigates to `/chat`.

---

## 2. Document Upload, Polling & RBAC Flow (`/documents`)

1. **Upload:** User drops a `.pdf`, `.docx`, or `.txt` (`<= 25 MB`), selects `Private` or `Organization` visibility, and clicks **Upload** → `POST /api/v1/documents/upload` (`202 Accepted`).
   - On `409 Conflict` (duplicate file), show `"This document is already uploaded"` with a link to the existing row.
   - On `413` / `415`, show inline validation error without leaving the modal.
2. **Live Status Polling:** While `status` is `UPLOADED` or `PROCESSING`, the row polls `GET /api/v1/documents/{id}/status` every 2 seconds, updating the progress bar (`EXTRACTING` → `CHUNKING` → `EMBEDDING` → `INDEXING` → `COMPLETED` | `FAILED`).
3. **Share Permissions (`PermissionModal`):** Owner clicks **Share** → `GET /api/v1/documents/{id}/permissions` → adds `user_id` + `READ`/`WRITE`/`ADMIN` (`POST .../permissions`) or revokes (`DELETE .../permissions/{user_id}`).
4. **Delete:** Owner clicks **Delete** → confirmation dialog → `DELETE /api/v1/documents/{id}` → removes row from table.

---

## 3. Knowledge Assistant Chat Flow (`/chat`)

```mermaid
flowchart TD
    Q[User Types Query + Optional Scope & Web Toggle] --> S[POST /api/v1/query]
    S -- 200 COMPLETED --> V[Render Answer + VerificationBadge + CitationCards]
    S -- 200 ABSTAINED --> AB[Render Amber Abstention Callout]
    S -- 403 / 404 / 409 --> ERR[Show Scope Error + trace_id]
    S -- 429 / 503 --> RET[Show Cooldown or Service Unavailable Banner]
```

1. **Compose:** User types a question, optionally selects specific `COMPLETED` documents (`document_ids`), and toggles **Web Search Fallback** (`allow_web_search`).
2. **Loading State:** Composer disables send and shows step indicator (`Searching authorized docs → Grading & Verifying...`).
3. **Result Display:**
   - **Grounded (`COMPLETED`):** Shows Markdown answer, `VerificationBadge` (`PASSED` or `SKIPPED` for direct greeting), `ExecutionPill` (`hybrid` / `hybrid+web` / `direct`, retries, latency), and expandable `CitationCard`s (`filename`, `page_number`, `section`, `snippet`).
   - **Abstained (`ABSTAINED`):** Shows amber callout explaining no verified evidence was found in authorized documents.

---

## 4. History & Evaluation Inspection Flow (`/history`)

1. User opens `/history` → `GET /api/v1/history?page=1&page_size=10` (filterable by `status`, `start_date`, `end_date`).
2. Clicking any row opens the **Query Detail Drawer**, fetching `GET /api/v1/query/{id}` and `GET /api/v1/query/{id}/evaluation` to display `original_query`, `rewritten_query`, `answer`, `sources`, and retry/verification metrics.
