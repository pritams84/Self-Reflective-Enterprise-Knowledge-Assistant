# Frontend Design System & UI Specification
## Self-Reflective Enterprise Knowledge Assistant

**Version:** 1.0  
**Aligned With:** `context/frontend/architecture.md`, `context/API.md`

---

## 1. Visual Direction & Theme

An **enterprise-grade, citation-first workspace** inspired by clean developer/AI tools: high contrast, distraction-free reading, and clear visual distinction between verified answers, abstentions, and source evidence.

### 1.1 Color Tokens (CSS Variables / Tailwind)

| Token | Light Mode | Dark Mode | Usage |
|---|---|---|---|
| `--bg-primary` | `#F8FAFC` | `#0B0F19` | App background |
| `--bg-surface` | `#FFFFFF` | `#111827` | Cards, modals, chat bubbles |
| `--bg-muted` | `#F1F5F9` | `#1E293B` | Sidebar, citation snippets, code |
| `--border-subtle` | `#E2E8F0` | `#1F2937` | Card/panel dividers |
| `--text-primary` | `#0F172A` | `#F8FAFC` | Headings and answer body |
| `--text-secondary` | `#475569` | `#94A3B8` | Metadata, timestamps, labels |
| `--accent-primary` | `#2563EB` | `#3B82F6` | Primary CTAs, active nav |
| `--status-passed` | `#16A34A` | `#22C55E` | `PASSED` / `RELEVANT` / `COMPLETED` |
| `--status-warn` | `#D97706` | `#F59E0B` | `PARTIAL` / `ABSTAINED` / `PROCESSING` |
| `--status-error` | `#DC2626` | `#EF4444` | `FAILED` / `403` / `503` banners |

### 1.2 Typography
- **UI & Body:** `Inter`, system-ui, sans-serif (`14px` base, `1.6` line height for readable long-form answers).
- **Code / IDs / `trace_id`:** `JetBrains Mono`, monospace (`12px–13px`).

---

## 2. Application Layout & Navigation

```plaintext
┌──────────────────────────────────────────────────────────────────┐
│ Top Bar: App Title │ HealthIndicator (● Healthy) │ User Menu     │
├──────────────┬───────────────────────────────────────────────────┤
│ Sidebar      │ Main Workspace                                    │
│ - Chat       │                                                   │
│ - Documents  │ (Active Page: Chat / Documents / History)         │
│ - History    │                                                   │
│              │                                                   │
│ Recent       │                                                   │
│ Queries      │                                                   │
└──────────────┴───────────────────────────────────────────────────┘
```

- **Desktop (`>= 1024px`):** Fixed `240px` left sidebar + fluid main workspace.
- **Mobile / Tablet (`< 1024px`):** Collapsible drawer sidebar + full-width main workspace.

---

## 3. Page & Component Specifications

### 3.1 Auth Pages (`LoginPage`, `RegisterPage`)
- Centered `400px` card with email/password fields, inline validation errors, and loading spinner on submit.
- Register form collects `username`, `email`, and `password` (never renders a role selector).

### 3.2 Knowledge Assistant Chat (`ChatPage`)
- **Query Composer (Bottom Dock):**
  - Multi-line textarea (`Enter` to send, `Shift+Enter` for newline).
  - Document Scope Picker (All Authorized Docs vs specific `COMPLETED` docs).
  - Toggle pill: `Web Search Fallback` (`allow_web_search`, shows globe icon when active).
- **Assistant Response Card:**
  - **Status Header:**
    - `VerificationBadge`: green `Verified (PASSED)` | amber `Abstained (Insufficient Evidence)` | slate `Direct Answer (No Retrieval)`.
    - `ExecutionPill`: `hybrid` / `hybrid+web` / `direct` · retries (`0–2`) · latency (`ms`).
  - **Answer Body:** Markdown-rendered response with clickable inline `[1]`, `[2]` citation chips.
  - **Sources Accordion (`CitationCard`):** Displays `filename` (or URL), `page_number`, `section`, and highlighted `snippet`.
  - **Abstention State:** Distinct amber callout box explaining that no verified evidence was found in authorized documents (never styled as a crash).

### 3.3 Document Management (`DocumentsPage`)
- **Upload Dropzone:** Drag-and-drop for `.pdf`, `.docx`, `.txt` (`<= 25 MB`) + `visibility` selector (`Private` default vs `Organization`).
- **Document Table:** Columns for `Filename`, `Type`, `Visibility` badge, `Status` + live progress bar (`UPLOADED` → `PROCESSING` → `COMPLETED` | `FAILED`), `Chunks`, and Actions (`Share`, `Delete`).
- **Permission Modal (`PermissionModal`):** Lists current `user_id` grants (`READ`, `WRITE`, `ADMIN`), add-grant form, and revoke button (owner's `ADMIN` row locked).

### 3.4 History & Evaluation (`HistoryPage`)
- Filterable table (`status`, `start_date`, `end_date`, pagination) with a slide-over detail drawer showing `original_query`, `rewritten_query`, `answer`, `sources`, and `/evaluation` metrics.

---

## 4. Interactive States & Accessibility

- **Loading:** Skeleton loaders for document table and typing/step indicator during LangGraph execution (`Retrieving → Grading → Verifying`).
- **Errors:** Toast notifications include `error.message` and copyable `trace_id`; HTTP `429` shows a clear retry-after notice; HTTP `503` shows a top-level `HealthIndicator` banner.
- **Accessibility:** Keyboard-navigable modals/drawers (`Esc` to close), `aria-label` on icon buttons, and `>= 4.5:1` text contrast.
