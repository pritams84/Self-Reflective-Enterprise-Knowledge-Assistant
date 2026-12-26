# Frontend Pages & Route Inventory
## Self-Reflective Enterprise Knowledge Assistant

**Version:** 1.0  
**Aligned With:** `context/frontend/architecture.md`, `context/frontend/design.md`, `context/frontend/user-flow.md`, `context/API.md`

---

## 1. Route Map Overview

| Route | Page Component | Auth Required | Purpose |
|---|---|---|---|
| `/` | Redirect | Conditional | Redirects to `/chat` if authenticated, else `/login`. |
| `/login` | `LoginPage.tsx` | Public | User sign-in and JWT acquisition. |
| `/register` | `RegisterPage.tsx` | Public | New employee account registration. |
| `/chat` | `ChatPage.tsx` | Protected (`AuthGuard`) | Primary RAG query workspace with citations and verification badges. |
| `/documents` | `DocumentsPage.tsx` | Protected (`AuthGuard`) | Document upload, ingestion status polling, RBAC sharing, and deletion. |
| `/history` | `HistoryPage.tsx` | Protected (`AuthGuard`) | Paginated query audit log and evaluation detail drawer. |
| `*` | `NotFoundPage.tsx` | Public | Clean 404 page with link back to `/chat` or `/login`. |

---

## 2. Detailed Page Specifications

### 2.1 `LoginPage` (`/login`)
- **Primary Components:** Centered auth card, email input, password input (with show/hide toggle), submit button, link to `/register`.
- **API Calls:** `POST /api/v1/auth/login` → on success, stores JWT and navigates to `/chat`.
- **States:**
  - *Default:* Empty form ready for input.
  - *Submitting:* Disabled button with spinner.
  - *Error (`401` / `422`):* Inline error alert inside card (`"Invalid email or password"`).
  - *Rate limited (`429`):* Cooldown warning toast with `trace_id`.

### 2.2 `RegisterPage` (`/register`)
- **Primary Components:** Centered auth card, `username`, `email`, `password` inputs (no role selector — backend enforces `employee`), link to `/login`.
- **API Calls:** `POST /api/v1/auth/register`.
- **States:**
  - *Success:* Confirmation toast and redirect to `/login`.
  - *Duplicate email (`409`):* Inline field error (`"An account with this email already exists"`).
  - *Validation error (`422`):* Inline field-level messages.

### 2.3 `ChatPage` (`/chat`)
- **Layout:** Left sidebar (navigation + recent queries) + scrollable message thread + bottom-docked composer.
- **Primary Components:**
  - `QueryComposer`: Multi-line textarea (`Enter` sends, `Shift+Enter` newline), `document_ids` multi-select picker (only `COMPLETED` authorized docs), `allow_web_search` toggle pill.
  - `MessageBubble` (User & Assistant).
  - `VerificationBadge` (`PASSED`, `FAILED`, `SKIPPED`, `ABSTAINED`).
  - `ExecutionPill` (`hybrid`, `hybrid+web`, `direct`, retrieval retries, regeneration count, latency in `ms`).
  - `CitationCard` list (expandable source cards showing `filename` or URL, `page_number`, `section`, `snippet`).
- **API Calls:** `GET /api/v1/documents?status=COMPLETED`, `POST /api/v1/query`, `GET /api/v1/history?page=1&page_size=5` (for sidebar recents).
- **States:**
  - *Empty:* Welcome prompt with 3 clickable example enterprise questions and quick link to upload documents if none exist.
  - *Loading:* Animated step indicator (`Searching authorized docs → Grading & Verifying...`).
  - *Completed:* Markdown answer with clickable `[1]`, `[2]` citation chips linked to `CitationCard`s.
  - *Abstained:* Amber callout explaining insufficient verified evidence in authorized documents.
  - *Error (`403` / `404` / `409` / `429` / `503`):* Non-destructive inline alert with `error.message` and copyable `trace_id`.

### 2.4 `DocumentsPage` (`/documents`)
- **Primary Components:**
  - Upload toolbar / drag-and-drop modal (`.pdf`, `.docx`, `.txt`, max `25 MB`, `visibility` selector: `private` | `org`).
  - Filter bar (`status` dropdown + pagination controls).
  - Documents table (`Filename`, `Type`, `Visibility` badge, `Status` + live progress bar, `Chunks`, Actions: `Share`, `Delete`).
  - `PermissionModal`: View grants, add `user_id` + `READ`/`WRITE`/`ADMIN`, revoke non-owner grants.
  - Delete confirmation modal.
- **API Calls:** `GET /api/v1/documents`, `POST /api/v1/documents/upload`, `GET /api/v1/documents/{id}/status` (2s polling while `UPLOADED`/`PROCESSING`), `GET/POST/DELETE /api/v1/documents/{id}/permissions`, `DELETE /api/v1/documents/{id}`.
- **States:**
  - *Empty:* Friendly empty state with primary `"Upload your first document"` button.
  - *Loading:* Table skeleton rows.
  - *Processing:* Inline progress bar (`stage` + `progress%`).
  - *Failed:* Red status pill with expandable `error_message` tooltip/details.

### 2.5 `HistoryPage` (`/history`)
- **Primary Components:**
  - Filter bar (`status`, `start_date`, `end_date`, reset filters).
  - Paginated query table (`Query`, `Status` badge, `Timestamp`, `View Details`).
  - `QueryDetailDrawer` (slide-over right panel showing `original_query`, `rewritten_query`, `answer`, `sources`, and evaluation metrics).
- **API Calls:** `GET /api/v1/history`, `GET /api/v1/query/{id}`, `GET /api/v1/query/{id}/evaluation`.
- **States:**
  - *Empty:* `"No queries yet — ask your first question in Chat."`
  - *Loading:* Skeleton rows / drawer spinner.
  - *Error (`403` / `404` / `503`):* Alert banner with `trace_id`.

### 2.6 `NotFoundPage` (`*`)
- Minimal centered layout with HTTP `404` heading, short description, and button returning to `/chat` (or `/login` when signed out).

---

## 3. Shared Shell Layout

All protected pages (`/chat`, `/documents`, `/history`) render inside `AppShell`:
- **Top Bar (`56px` height):** App title/logo, `HealthIndicator` (polls `GET /api/v1/health`), theme toggle (light/dark), user menu (shows `username`, `role` badge, Sign Out).
- **Sidebar (`240px` desktop, collapsible drawer `< 1024px`):** Navigation links (`Chat`, `Documents`, `History`) and recent query shortcuts on `/chat`.
