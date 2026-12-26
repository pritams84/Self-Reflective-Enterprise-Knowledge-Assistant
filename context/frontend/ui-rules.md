# Frontend UI & Engineering Rules
## Self-Reflective Enterprise Knowledge Assistant

**Version:** 1.0  
**Aligned With:** `context/frontend/architecture.md`, `context/frontend/design.md`, `context/frontend/pages.md`, `context/API.md`, `context/constraint.md`

---

## 1. Data Integrity & Honesty Rules

1. **Never fabricate verification or metrics:** Only render `VerificationBadge`, `ExecutionPill`, retry counts, latency, and citation fields (`page_number`, `section`, `snippet`) directly returned by the backend API. If a field is `null` or missing, omit it or render `"—"`.
2. **Never hide abstentions:** When `status === "ABSTAINED"`, always show the dedicated amber abstention callout. Never render an abstention as a normal verified answer or as an app crash.
3. **Distinguish internal vs web sources:** Any citation with `document_id === "web_search"` must be visually tagged as a **Web Source** (external URL + globe icon), never disguised as an internal enterprise document.
4. **Render untrusted content safely:** Treat all document snippets, filenames, and LLM answers as untrusted text. Never use `dangerouslySetInnerHTML` with raw HTML from documents or model outputs; sanitize Markdown rendering strictly.

---

## 2. Security & Auth Rules

1. **No client-side authorization trust:** Hiding buttons (`Share`, `Delete`) is for UX only; always rely on backend RBAC (`403`) and handle `403` cleanly if returned.
2. **No role selection on registration:** `RegisterPage` must never expose a `role` field (backend enforces `employee` and rejects client-supplied roles with `422`).
3. **No secrets in frontend code:** Only public non-secret config (e.g., `VITE_API_BASE_URL`) may live in frontend `.env` files. Never embed API keys, JWT secrets, or DB credentials.
4. **Clean `401` handling:** On any HTTP `401` from a private endpoint, immediately clear the stored token and redirect to `/login`.

---

## 3. API, Error Handling & State Rules

1. **Use the single API client:** All HTTP calls must go through `src/api/client.ts` so `Authorization: Bearer <token>`, standard envelope parsing, and `trace_id` extraction stay consistent.
2. **Always surface `trace_id` on errors:** Error toasts/banners must display `error.message` and a copyable `trace_id` (never expose raw JS stack traces).
3. **Handle every required HTTP status:**
   - `401`: Clear session and redirect to `/login`.
   - `403`: Permission denied alert (do not wipe the user's current form/page state).
   - `409`: Friendly duplicate/conflict message (e.g., duplicate upload on `/documents`).
   - `413` / `415`: Inline upload validation error before retrying.
   - `429`: Cooldown notice instructing the user to wait before retrying.
   - `503`: Top-level degraded-service indicator via `HealthIndicator`.
4. **Cover all 4 UI states:** Every data-driven view must explicitly implement **Loading**, **Empty**, **Error**, and **Populated** states.
5. **Clean up polling:** `/documents/{id}/status` polling (2s interval) must stop automatically when `status` reaches `COMPLETED`, `FAILED`, or `DELETED`, and cancel on component unmount.

---

## 4. Accessibility Rules (WCAG AA)

1. **Color contrast:** Maintain `>= 4.5:1` contrast for normal text and `>= 3:1` for large text/UI controls in both light and dark modes.
2. **Never rely on color alone:** Every status indicator must pair color with explicit text (e.g., `PASSED`, `ABSTAINED`, `FAILED`) and/or an icon.
3. **Keyboard support:** All modals, drawers, and dropdowns must be keyboard-accessible (`Tab` focus trap, `Esc` to close).
4. **Labels & semantics:** Every input must have a visible `<label>` (or `aria-label`), every icon-only button must have `aria-label`, and modals must use proper `role="dialog"` + `aria-modal="true"`.

---

## 5. Code & Component Conventions

1. **TypeScript strictness:** Keep API types in `src/types/api.ts` aligned with `context/API.md` (no `any` for API responses).
2. **Single responsibility:** API functions live in `src/api/`, reusable UI primitives in `src/components/`, and route-level composition in `src/pages/`.
3. **Design token usage:** Use CSS variables / Tailwind theme tokens from `context/frontend/design.md` rather than scattering raw hex colors across components.
4. **No duplicate status casing logic:** Consume canonical uppercase backend enums (`COMPLETED`, `ABSTAINED`, `FAILED`, `PASSED`, `RELEVANT`, `IRRELEVANT`, `PARTIAL`, `SKIPPED`) directly and map them to display labels inside one helper/component (`VerificationBadge.tsx`).
