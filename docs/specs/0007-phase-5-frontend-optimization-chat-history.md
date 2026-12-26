# 0007. Frontend Optimization and Integrated Chat History

**Date**: 2026-12-27
**Status**: Accepted

## Summary

This spec defines how we upgrade the React frontend to the approved third visual concept (subtle lifted cards, floating rounded sidebar, elevated chat composer, and crisp inline citations) and bring chat history directly into the chat page. It reuses the existing FastAPI endpoints with no database change, so you can ship quickly and safely. Users can switch between recent questions, inspect verified answers with sources, and start a fresh chat without leaving the chat screen.

## Context

The frontend in `frontend/` works end to end against the live Docker backend (`rag_backend`), PostgreSQL, Qdrant, and Ollama. Two `21st.dev` components (`ChatInput` and `FileDropzone`) and five custom Nano Banana visual assets are already in place, and the production build passes with zero `21st check` errors.

However, two gaps hold the chat experience back. First, the chat page still looks flat compared to the approved third mockup (subtle three dimensional depth, floating sidebar card, breadcrumb header, lifted two column citation cards, and an integrated composer with inline controls). Second, users must leave the chat screen and open a separate `/history` route just to revisit a previous question and answer.

Because the backend already exposes `GET /api/v1/history`, `GET /api/v1/query/{query_id}`, and `GET /api/v1/query/{query_id}/evaluation`, we do not need a new backend table or Alembic migration to put chat history inside the chat workspace. Adding a full multi turn thread table would delay delivery and add migration risk for a single user query model that works well today.

## Requirements

**User stories**:
- As a user, I want the chat page to match the refined floating card layout in both light and dark modes so that answers and sources are easy to scan.
- As a user, I want to see my recent queries inside the chat page so that I can open past answers or start a new chat without switching routes.
- As a user, I want to click an inline citation marker inside an answer so that the matching source card stands out right away.
- As a user, I want the document count badge in the sidebar to reflect my authorized documents so that I know what the knowledge base currently holds.

**Acceptance criteria**:
- **AC-1**: The app shell renders a floating elevated sidebar card on desktop with a raised active navigation pill, a live document count chip on Documents, a compact user footer, and a subtle breadcrumb header (`Enterprise / Knowledge / <Page>`) with the live health status dot.
- **AC-2**: The chat composer renders as a single rounded elevated card with the growing text area on top and the controls row (`Web fallback: On/Off`, `All docs (N)` searchable scope picker, and circular blue send button) tucked inside the bottom row.
- **AC-3**: Each assistant answer displays inside a lifted card with a crisp header showing the verification badge, one compact telemetry pill (`method · retries · latency`), and a copy answer action.
- **AC-4**: Source citations render in a clean two column grid directly beneath the answer card, and clicking an inline `[1]`, `[2]` reference in the answer scrolls to and highlights the matching citation card.
- **AC-5**: The chat page includes a collapsible **Recent chats** panel (visible on desktop beside the conversation and toggleable on mobile) powered by `GET /api/v1/history`, with instant search filtering, a **New chat** button, and date grouping (Today, Earlier).
- **AC-6**: Clicking any item in the **Recent chats** panel loads its full question, answer, CRAG rewritten query (when present), verification metrics, and citations from `GET /api/v1/query/{query_id}` and `GET /api/v1/query/{query_id}/evaluation`, displaying them inside the main chat stage without leaving `/chat`.
- **AC-7**: Both light and dark themes remain legible with full keyboard focus rings (`focus-visible`), `tabular-nums` alignment on counts and timings, reduced motion respect, and zero `21st check` errors or warnings.
- **AC-8**: Code splitting and lightweight memoization keep the chat UI responsive with large history lists and long Markdown responses, and `tsc -b && vite build` succeeds cleanly.

## Options considered

### Option 1: Fix in place using existing history and query APIs

Upgrade `AppShell`, `ChatPage`, `ChatInput`, and `CitationCard` directly in `frontend/src/` to match the approved third mockup, and embed a collapsible **Recent chats** rail inside `ChatPage` backed by the existing `/api/v1/history`, `/api/v1/query/{query_id}`, and `/api/v1/query/{query_id}/evaluation` endpoints.

**Pros**:
- Zero backend code or database migration risk.
- Ships the exact visual polish and integrated history experience in one small release.
- Keeps the standalone `/history` page intact for full table browsing and pagination.

**Cons**:
- Each saved history item represents one question and answer pair rather than a nested multi turn thread.
- Searching history in the rail filters the fetched page of recent items (up to 30 most recent) unless the backend adds a search query parameter later.

### Option 2: Add a new backend conversations table and rewrite chat

Introduce `conversations` and `conversation_messages` tables via Alembic, update FastAPI query routes to accept `conversation_id`, and rewrite the frontend state layer around threaded conversations.

**Pros**:
- True multi turn ChatGPT style conversation threads persisted in PostgreSQL.

**Cons**:
- Requires backend schema migration, RAG prompt memory changes, new authorization checks, and regression testing across backend suites.
- Delays the visual upgrade the user asked for now.

### Option 3: Replace the frontend with a separate UI framework or template

Scaffold a new frontend project from a remote template and migrate auth, documents, and chat routes into it.

**Pros**:
- Fresh layout baseline.

**Cons**:
- High churn, drops already verified `21st.dev` components and API bindings, and risks introducing new bugs.

## Decision

**Chosen option**: Option 1: Fix in place using existing history and query APIs

We will upgrade the existing React frontend in place to match the approved third visual concept (subtle elevated cards, floating sidebar, integrated composer, two column source cards, inline citation highlighting) and add an inline **Recent chats** panel directly inside `/chat` powered by the existing history and query detail endpoints.

**Implementation skills**: `design-taste-frontend` (`Leonxlnx/taste-skill`, `.agents/skills/design-taste-frontend/`) · `taste-copywriting` (`Leonxlnx/taste-skill`, `.agents/skills/taste-copywriting/`) · `agentic` (`bergside/awesome-design-skills`, `.agents/skills/agentic/`) · `clean` (`bergside/awesome-design-skills`, `.agents/skills/clean/`) · `21st` (`21st-dev/skill`, `.agents/skills/21st/`)

## Rationale

Option 1 delivers every visual improvement from the approved third mockup and puts chat history right inside the chat workspace without touching the working backend or database. It also keeps the existing `/history` route as a power view for pagination and date filtering, matching the strangler instinct of improving safely in place before making larger backend changes.

If you later want true multi turn persisted threads (sending follow up questions that remember prior answers on the server), we can write a focused backend spec for `conversations` without throwing away any UI component built here.

## Feature design

**Data model sketch**:
No database changes in this release. Frontend state adds two lightweight concepts:
- `recentChats`: cached by TanStack Query under key `["chat-recent-history"]` from `GET /api/v1/history?page=1&page_size=30`.
- `activeHistoryId: string | null`: tracks which past query is open inside `/chat`; submitting a new question clears it and invalidates `["chat-recent-history"]` so the new query appears at the top immediately.

**API surface** (all existing endpoints, zero backend changes):
| Endpoint | Method | Key inputs | Key outputs | Auth | Key errors |
|---|---|---|---|---|---|
| `/api/v1/history` | GET | `page`, `page_size` (30) | `items[]` (`query_id`, `query`, `status`, `created_at`), `pagination` | Bearer JWT | 401 |
| `/api/v1/query/{query_id}` | GET | `query_id` (path) | `query`, `rewritten_query`, `answer`, `sources[]`, `verification`, `execution`, `status` | Bearer JWT | 401, 403, 404 |
| `/api/v1/query/{query_id}/evaluation` | GET | `query_id` (path) | `retrieval_quality`, `faithfulness`, `answer_relevance`, retry and regen counts | Bearer JWT | 401, 403, 404 |
| `/api/v1/query` | POST | `query`, `document_ids?`, `include_sources`, `allow_web_search` | `QueryResultData` | Bearer JWT | 401, 422, 429 |
| `/api/v1/documents` | GET | `page=1`, `page_size=1` | `pagination.total` for sidebar count badge | Bearer JWT | 401 |

**Value sourcing**:
| Action | Value produced or displayed | Source |
|---|---|---|
| Sidebar Documents count badge | Total authorized documents count | `pagination.total` from `GET /api/v1/documents?page=1&page_size=1` |
| Breadcrumb header | Current page label (`Chat`, `Documents`, `History`) | Mapped from `useLocation().pathname` in `AppShell` |
| Telemetry pill on answer card | Method, retries, and latency (`hybrid · 0 retries · 1.2s`) | `result.execution` fields from `POST /api/v1/query` or `GET /api/v1/query/{id}` |
| Inline citation chip click | Scrolls to and highlights `#citation-{index}` card | React `highlightedCitation` state keyed by message and citation index |
| Recent chats list | Question title, status dot, Today/Earlier group | `items[]` from `GET /api/v1/history?page=1&page_size=30` |
| Reopened past chat answer | Full Q&A, rewritten query, evaluation scorecard, sources | `GET /api/v1/query/{id}` and `GET /api/v1/query/{id}/evaluation` |
| Dark or light mode state | Active theme class on `<html>` | `localStorage.getItem("theme")` with `prefers-color-scheme` fallback |

**Key invariants**:
- Submitting a new query must invalidate `["chat-recent-history"]` so the user sees it immediately in the Recent chats rail.
- Switching from a reopened history item to **New chat** clears `activeHistoryId`, resets messages, and returns keyboard focus to the chat composer.
- Users only ever see their own history because `/api/v1/history` and `/api/v1/query/{id}` already enforce ownership on the backend.
- Empty, loading, and error states must remain explicit inside the Recent chats rail (no blank white panel).

**Security model**:
All endpoints reuse existing Bearer JWT authentication and backend per user ownership checks. Markdown rendering uses `react-markdown` (safe by default with no raw HTML rendering). External web source links open with `target="_blank" rel="noreferrer"`.

## Migration plan

**Strategy**: Fix in place (no backend or database migration needed)
**Phases**:
1. Add subtle surface shadow tokens and border tokens in `frontend/src/index.css` and `frontend/tailwind.config.js`.
2. Upgrade `AppShell.tsx` with the floating sidebar card, Documents count badge, and breadcrumb top bar.
3. Upgrade `ChatInput.tsx`, `CitationCard.tsx`, and create `RecentChatsPanel.tsx` backed by `listHistory` and query detail endpoints.
4. Upgrade `ChatPage.tsx` with the integrated composer, lifted answer cards, inline clickable citation chips, and collapsible Recent chats panel.
5. Verify with `21st check`, `tsc -b && vite build`, and rebuild the Docker `rag_frontend` container.
**Rollback**: Revert the frontend commit and rebuild `rag_frontend`; the backend and database are untouched.
**Risks**: Long histories could slow rendering if unbounded, mitigated by capping the rail fetch to the 30 most recent queries with a link to `/history` for full pagination.

## Build plan

1. **Surface tokens & elevation polish** (`frontend/src/index.css`, `frontend/tailwind.config.js`) — Add subtle light and dark mode elevation shadows (`shadow-card`, `shadow-composer`, `shadow-float`). Satisfies **AC-1, AC-7**.
2. **Floating AppShell sidebar & breadcrumb header** (`frontend/src/components/AppShell.tsx`) — Convert the sidebar into a rounded elevated floating card with raised active pill, live authorized document count badge, and minimal breadcrumb top bar with health dot. Satisfies **AC-1, AC-7**.
3. **Integrated elevated composer** (`frontend/src/components/ui/ChatInput.tsx`) — Support a bottom toolbar slot inside the rounded elevated card (`controls` area below the auto resizing textarea) with glossy cobalt circular send button. Satisfies **AC-2, AC-7**.
4. **Lifted CitationCard & clickable inline citations** (`frontend/src/components/CitationCard.tsx`, `frontend/src/pages/ChatPage.tsx`) — Style PDF/DOCX/TXT cards in a crisp two column lifted grid, and transform inline `[1]`, `[2]` tokens in Markdown answers into clickable buttons that highlight and scroll to the matching source card. Satisfies **AC-3, AC-4**.
5. **Recent chats panel inside ChatPage** (`frontend/src/components/RecentChatsPanel.tsx`, `frontend/src/pages/ChatPage.tsx`) — Add collapsible desktop rail and mobile drawer showing recent history grouped by Today and Earlier, live search filter, New chat button, active selection highlight, and link to full `/history` table. Satisfies **AC-5, AC-6, AC-8**.
6. **Frontend verification & Docker rebuild** — Run `npx.cmd -y @21st-dev/cli check frontend/src`, `npm.cmd --prefix frontend run build`, and note the Docker rebuild command. Satisfies **AC-7, AC-8**.

## Critical test scenarios

- **AC-1**: Log in and confirm the floating sidebar shows the live Documents count matching `GET /api/v1/documents`, active pill styling follows route changes, and dark mode keeps readable contrast.
- **AC-2**: Resize between desktop and mobile widths; confirm the integrated composer keeps the textarea above the `Web fallback`, `All docs`, and send controls without overflow.
- **AC-3 & AC-4**: Ask a document backed question; verify the answer card displays the emerald Verified pill, compact telemetry pill, copy button, and clicking `[1]` highlights and scrolls to citation card `1`.
- **AC-5 & AC-6**: Open the Recent chats panel, filter by keyword, click an older item, and verify the full answer, rewritten query (if present), evaluation scorecard, and citations load without leaving `/chat`; then click New chat and confirm the composer resets cleanly.
- **AC-7 & AC-8**: Run `21st check frontend/src` (`0` errors, `0` warnings) and `npm.cmd --prefix frontend run build` (`0` errors).

## Follow-up

- Optional future spec: add backend `conversations` and `conversation_messages` tables if true multi turn server side memory is needed.
- Optional future `21st.dev` unlock (when daily quota resets): compare collapsible sidebar component `29334` or `31454` against our custom floating sidebar.
- Update root `AGENTS.md` (via `/sync`) to record Phase 5 frontend and its community skills (`design-taste-frontend`, `taste-copywriting`, `agentic`, `clean`, `21st`).
