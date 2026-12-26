# UI Design Specification
## Self-Reflective Enterprise Knowledge Assistant

**Version:** 1.0  
**Aligned With:** `context/frontend/design.md`, `context/frontend/pages.md`, `context/frontend/architecture.md`

---

## 1. Layout Grid & Spacing System

Use a strict **4px base spacing scale** (Tailwind default utilities):

| Token | Value | Typical Use |
|---|---|---|
| `space-1` | `4px` | Icon-to-label gap inside badges |
| `space-2` | `8px` | Compact pill spacing, inline chips |
| `space-3` | `12px` | Input padding, citation card internal rows |
| `space-4` | `16px` | Standard card padding, stack gaps |
| `space-6` | `24px` | Section gaps, modal padding |
| `space-8` | `32px` | Page outer padding on desktop |

### Container Widths
- **Chat Thread:** Max width `820px` centered inside the workspace for comfortable line length (~65–80 characters).
- **Documents / History Tables:** Max width `1200px` centered.
- **Auth Cards:** Fixed max width `400px`.
- **Modals (`PermissionModal`, Upload Modal, Delete Confirm):** Max width `480px`.
- **Slide-Over Drawer (`QueryDetailDrawer`):** `480px` desktop, `100%` width on mobile.

---

## 2. Border Radius, Elevation & Dividers

- **Border Radius:**
  - Buttons & inputs: `8px` (`rounded-lg`).
  - Cards, modals & response panels: `12px` (`rounded-xl`).
  - Status badges, pills & citation chips: `9999px` (`rounded-full`).
- **Elevation:** Prefer crisp `1px solid var(--border-subtle)` borders over heavy drop shadows; reserve subtle shadows (`shadow-sm` / `shadow-lg`) only for floating modals, dropdowns, and the bottom chat composer.

---

## 3. Component Anatomy

### 3.1 Buttons
- **Primary:** Solid `--accent-primary` background, white text, hover darken 8%, focus ring `2px`. Height `36px` (`40px` on auth forms).
- **Secondary:** Transparent / `--bg-surface`, `1px` border `--border-subtle`, `--text-primary`.
- **Danger:** Solid `--status-error` (used inside delete confirmation modals only; row actions use ghost red text/icon).
- **Ghost / Icon:** Transparent background, subtle `--bg-muted` hover, always paired with `aria-label`.

### 3.2 Inputs & Selects
- Height `38px` (textarea auto-grows up to `160px`), `1px` border `--border-subtle`, focus ring in `--accent-primary`.
- Invalid state: `--status-error` border + concise `12px` error helper text directly beneath the field.

### 3.3 Verification & Status Badges
Compact pill (`22px` height, `11px` uppercase semibold, dot or small icon):
- **`PASSED` / `RELEVANT` / `COMPLETED`:** Green tint background + `--status-passed` text.
- **`PARTIAL` / `PROCESSING` / `UPLOADED`:** Amber tint background + `--status-warn` text.
- **`ABSTAINED`:** Amber outline + `--status-warn` text with info/shield icon.
- **`FAILED` / `IRRELEVANT`:** Red tint background + `--status-error` text.
- **`SKIPPED` / `direct`:** Neutral `--bg-muted` + `--text-secondary`.

### 3.4 Assistant Response Card
Ordered vertically inside a clean `--bg-surface` container:
1. **Header Row:** `VerificationBadge` (left) + `ExecutionPill` showing `method`, `retries`, `latency_ms` (right).
2. **Body:** Markdown prose (`14px`–`15px`, `1.65` line height) with inline clickable `[1]` citation chips.
3. **Footer / Sources Accordion:** Collapsed or expandable list of `CitationCard`s (`filename` or URL, `page_number`, `section`, monospace/muted `snippet`). Web sources display a small globe icon and `"Web Source"` label to clearly separate them from internal enterprise docs.

### 3.5 Upload Dropzone
- Dashed `2px` border (`--border-subtle`, switches to `--accent-primary` on drag-over).
- Displays supported formats (`.pdf`, `.docx`, `.txt`) and max size (`25 MB`) prominently.
- Shows inline selected filename, size, and `visibility` segmented control (`Private` / `Organization`).

### 3.6 `HealthIndicator`
- Small top-bar pill with colored status dot:
  - All healthy (`200`): green dot + `"System Healthy"`.
  - Degraded (`503`): red dot + `"Service Degraded"` (clickable popover listing `postgresql`, `qdrant`, `llm_provider`).

---

## 4. Iconography & Motion

- **Icons:** Use a single consistent outline icon set (`lucide-react`), `16px` inline, `20px` in headers/empty states.
- **Motion:** Keep transitions minimal and crisp (`150ms ease-out` for hovers/dropdowns, `200ms` for drawers/modals). Respect `prefers-reduced-motion`.

---

## 5. Responsive Breakpoints

| Breakpoint | Width | Behavior |
|---|---|---|
| Mobile | `< 640px` | Single-column layout, drawer sidebar, horizontally scrollable tables, compact badges. |
| Tablet | `640px–1023px` | Collapsible sidebar, full-width chat/tables. |
| Desktop | `>= 1024px` | Fixed `240px` sidebar, centered workspace container. |
