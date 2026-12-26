# Frontend Design Improvement Plan
## Self-Reflective Enterprise Knowledge Assistant

**Design System Direction:** `clean` + `agentic` + `design-taste-frontend` + `taste-copywriting` + `21st.dev`  
**Goal:** Build a modern, realistic, trustworthy Enterprise AI Knowledge Assistant — calm neutral surfaces, crisp hairline borders, rich Markdown answers with verifiable citations, transparent Self-RAG/CRAG pipeline tracing, persistent Light/Dark themes, and cohesive Nano Banana visuals.

---

## 1. Skill Alignment (Applied Rules)

| Skill | Rules Applied to This Frontend |
| --- | --- |
| **`design-taste-frontend`** | Dashboard/tool-first layout: start directly inside the task. Pair every answer with evidence (`CitationCard` + trace strip). Remove arbitrary sizes, uppercase mono labels, decorative glows, and generic card clutter. |
| **`taste-copywriting`** | Plain B2 English, sentence-case labels, action-oriented 2–4 word buttons (`Upload file`, `Send query`, `Reset filters`, `Re-run in chat`). Keep limits beside actions (`PDF, DOCX, TXT up to 25 MB`). Explain empty/error states clearly with actionable `trace_id` copy. |
| **`agentic`** | Conversational AI-first workspace with minimal controls, clear outcomes, explicit verification state (`Passed`, `Partial`, `Abstained`, `Failed`), and delegated multi-step progress cues. |
| **`clean`** | Ample whitespace, 8pt spacing rhythm, semantic CSS tokens (`primary`, `surface`, `muted`, `borderSubtle`, `accent`, `statusPassed/Warn/Error`), keyboard-first `focus-visible` states, WCAG 2.2 AA contrast. |
| **`21st.dev`** | Reuse proven components (`ChatInput` id `557` by `@Alwurts`, `FileDropzone` id `19201` by `@joyco`) and validate every edit with `21st check frontend/src`. |
| **Nano Banana (`image-generator`)** | Cohesive, text-free, desaturated enterprise visuals served statically from `frontend/public/images/`. |

---

## 2. Custom Visual Assets (Nano Banana → `frontend/public/images/`)

| File | Usage | Aspect |
| --- | --- | --- |
| `brand-mark.png` | `AppShell` header, Auth pages, favicon | `1:1` |
| `auth-hero-light.png` | `LoginPage` / `RegisterPage` split panel (light mode) | `4:5` |
| `auth-hero-dark.png` | `LoginPage` / `RegisterPage` split panel (dark mode) | `4:5` |
| `empty-chat-kb.png` | `ChatPage` initial welcome state | `16:9` |
| `empty-docs.png` | `DocumentsPage` zero-documents state | `4:3` |

---

## 3. Feature Gap Checklist (Added in This Upgrade)

- [x] **Persistent Light / Dark Theme** (`localStorage` + `prefers-color-scheme` fallback)
- [x] **Split-Screen Auth Pages** with Nano Banana hero artwork, password show/hide toggle, inline validation, and clear error `trace_id` copy
- [x] **Collapsible Desktop Sidebar + Mobile Drawer** with `brand-mark.png`, user avatar initials, sentence-case role badge, and live health indicator
- [x] **Rich Markdown Rendering in Chat** (`react-markdown` + `remark-gfm` for headings, lists, bold, tables, inline/block code)
- [x] **CRAG / Self-RAG Pipeline Trace Strip** visualizing `Route → Hybrid Search → Rerank → Grade → Faithfulness`, retries, regenerations, and latency (`tabular-nums`)
- [x] **Copy Answer & Copy `trace_id` Actions** on assistant messages and error banners
- [x] **Searchable Document Scope Popover** in `ChatPage` (replaces the old 4-pill cap so users can filter across *all* completed documents)
- [x] **Animated Multi-Step Thinking Indicator** during RAG/CRAG execution
- [x] **Documents Console Toolbar** — filename search, status filter pills (`All`, `Completed`, `Processing`, `Failed`), matching total count, file-type badges, formatted size, and skeleton loading rows
- [x] **History Console Upgrades** — query search input, status filter, `Original → Rewritten` CRAG query diff box, full evaluation scorecard, and **Re-run in Chat** button
- [x] **Clean Sentence-Case & Scale Typography** — remove `text-[10px]` / `text-[11px]` and `uppercase` labels to eliminate `21st check` `info` noise

---

## 4. `21st.dev` Component Roadmap

### Already Integrated (2/2 unlocks used today)
- `557` — **Chat Input** (`@Alwurts` / `simple-ai`) → `frontend/src/components/ui/ChatInput.tsx`
- `19201` — **File Dropzone** (`@joyco`) → `frontend/src/components/ui/FileDropzone.tsx`

### Optional Next Unlocks (When Daily Quota Resets)
- Collapsible Sidebar (`29334` Animated Sidebar or `31454` Sidebar)
- Data Table Filter / Command Palette (`21st find "data table filter"`)

---

## 5. Verification Gates

1. `npx.cmd -y @21st-dev/cli check frontend/src` → `0` errors, `0` warnings.
2. `npm.cmd --prefix frontend run build` (`tsc -b && vite build`) → succeeds with `0` TypeScript or bundle errors.
3. Docker `rag_frontend` serves `/images/*` and proxies `/api/*` cleanly at `http://localhost:5173/`.
