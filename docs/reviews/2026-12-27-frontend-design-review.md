# Frontend Design and Engineering Review

Date: 2026-12-27
Scope: React, TypeScript, and Tailwind frontend in `frontend/src/`
Verdict: **Changes requested** (solid visual direction, with several responsive, contrast, and polish fixes worth making before calling the UI done)

## Files Reviewed Directly

* `frontend/src/index.css`
* `frontend/tailwind.config.js`
* `frontend/src/pages/LandingPage.tsx`
* `frontend/src/components/AppShell.tsx`
* `frontend/src/components/AuthLayout.tsx`
* `frontend/src/pages/ChatPage.tsx`
* `frontend/src/pages/DocumentsPage.tsx`
* `frontend/src/pages/HistoryPage.tsx`

Supporting files also read for accuracy: `frontend/index.html`, `frontend/package.json`, `frontend/src/components/Ambient3DBackground.tsx`, `frontend/src/components/CitationCard.tsx`, `frontend/src/components/VerificationBadge.tsx`, `frontend/src/components/RecentChatsPanel.tsx`, `frontend/src/components/HealthIndicator.tsx`, `frontend/src/components/ui/ChatInput.tsx`, and `frontend/src/components/ui/FileDropzone.tsx`.

Note on scope: This is a static code review of styling, layout math, accessibility, and interactions. No source files were edited, and a live browser visual check was not run during this review.

## What Already Works Well

You have a thoughtful foundation here that already feels calmer and more intentional than most internal tools:

* **Cohesive color palette:** Cool slate primary canvas (`#eef2f6` light, `#0b0f19` dark) with crisp blue accent and clear layered cards gives the app a modern workspace feel.
* **Clean layout primitives:** Floating sidebar card, integrated `ChatInput` composer card with inline toolbar pills, and lifted citation cards beneath answers establish a strong mental model.
* **Thoughtful details in places:** `tabular-nums` on counts and latency numbers, `prefers-reduced-motion` awareness on animations, clear `aria-label` text on most icon buttons, and friendly plain language on `LandingPage.tsx`.
* **Useful states:** Empty states, loading skeletons, and error trace ID copy controls are already built in rather than forgotten.

---

## High Impact Findings

### H1. Invalid Tailwind class `h-13` breaks workspace header sizing
* **Where:** `frontend/src/components/AppShell.tsx:198`
* **What happens:** The header uses `h-13`, which does not exist in Tailwind CSS v3.4 (`package.json` uses `"tailwindcss": "^3.4.17"`). The class compiles to nothing, so header height depends solely on inner padding and button height. That causes subtle vertical drift compared to the `h-16` header on `LandingPage.tsx` and makes the bar feel slightly cramped.
* **Recommendation:** Replace `h-13` with `h-14` (`56px`) and drop `py-2.5`, letting flexbox center items vertically at a predictable height across every workspace page.

### H2. Chat workspace squeezes down to about 460px at `1024px`
* **Where:** `frontend/src/pages/ChatPage.tsx:786` and `frontend/src/components/AppShell.tsx`
* **What happens:** On `lg:` screens (`1024px`, common on small laptops and landscape tablets), both sidebars render open together:
  * Outer padding and gap (`p-4`, `gap-4`): `48px`
  * Expanded left sidebar: `236px`
  * Right Recent Chats rail plus margin (`w-[268px] m-3`): `280px`
  * Leftover main chat column: **only `460px`**
  Inside `460px`, the header controls, composer toolbar pills (`Web fallback: On`, `All docs (N)`, `Reset`, send button), and two column citation cards feel cramped and wrap aggressively.
* **Recommendation:** Show the docked right rail at `xl:` (`1280px`) and above, and keep the slide over drawer button visible below `xl:`. If you prefer keeping the rail at `lg:`, automatically collapse the left sidebar to `76px` when the right rail opens on widths under `1280px`.

### H3. Collapsed sidebar hides the Sign Out button completely
* **Where:** `frontend/src/components/AppShell.tsx:184`
* **What happens:** When a user collapses the desktop sidebar, the Sign Out button gets `lg:hidden`. There is no other sign out action in the header or user menu, so users have to expand the sidebar just to log out.
* **Recommendation:** Keep a compact icon only Sign Out button stacked cleanly below the avatar when `collapsed` is true (with `title="Sign out"`), or turn the avatar into a small account menu containing name, role, and Sign Out.

### H4. Badge text contrast falls below WCAG AA 4.5:1 in light mode
* **Where:** `frontend/src/index.css:14`, `frontend/src/pages/LandingPage.tsx:196`, `frontend/src/pages/LandingPage.tsx:240`, and `frontend/src/components/VerificationBadge.tsx`
* **What happens:** WCAG AA is the standard readability target for small text (4.5:1 contrast ratio between text and background). In light mode:
  * `--status-passed` (`#16a34a`) on white is about `3.3:1`, and even lower on `bg-green-500/10`.
  * `--status-warn` (`#d97706`) on white is about `3.2:1`, and about `3.0:1` on `bg-amber-500/10`.
  * `--status-error` (`#dc2626`) on `bg-red-500/10` sits right around `4.4:1`, just under the target.
  Because badges use small `text-xs` (`12px`) type, light mode status pills look slightly washed out.
* **Recommendation:** Separate dot/icon colors from badge text colors in `index.css`. For light mode text tokens, use deeper shades like `#15803d` (green), `#b45309` (amber), and `#b91c1c` (red), paired with soft tinted surface tokens. In dark mode, brighten text tones slightly (`#4ade80`, `#fbbf24`, `#f87171`).

### H5. Live `rewritten_query` check always fails, showing duplicate banners
* **Where:** `frontend/src/pages/ChatPage.tsx:231` and `frontend/src/pages/ChatPage.tsx:498`
* **What happens:** For live queries, the user message ID comes from `crypto.randomUUID()`. When loaded from history, the ID uses the format `` `u-${item.query_id}` ``. Line 498 searches for ``messages.find((m) => m.id === `u-${msg.id}`)?.text``. On live messages that lookup always returns `undefined`, so whenever the backend echoes `rewritten_query` identical to the original question, the UI displays a noisy "Rewritten query:" banner repeating the exact same text.
* **Recommendation:** Either compare `msg.result.rewritten_query` against the previous user message (`messages[idx - 1]?.text`), or store `originalQuery` directly on the assistant message object. Also trim and compare case insensitively so tiny whitespace differences do not trigger the banner.

### H6. History drawer renders raw Markdown syntax and can spin forever on error
* **Where:** `frontend/src/pages/HistoryPage.tsx:194` and `frontend/src/pages/HistoryPage.tsx:218`
* **What happens:** Two problems hurt the inspection drawer:
  1. `ChatPage.tsx` renders Markdown answers (headings, bold text, lists, tables, code blocks, clickable `[1]` citations), while `HistoryPage.tsx` renders `detail.answer` as plain text inside `whitespace-pre-wrap`. Users see raw `**bold**`, `###` headings, and pipe tables.
  2. When `getQueryDetails(selectedId)` fails, `!detail` stays true indefinitely, leaving users staring at an endless loading skeleton with no error message or retry button.
* **Recommendation:** Extract a shared `AnswerMarkdown` component and use it on both `ChatPage.tsx` and `HistoryPage.tsx`. Destructure `isError`, `error`, and `refetch` from `useQuery` in `HistoryPage.tsx` to render a clear error state with a Retry button inside the drawer.

### H7. Theme toggle logic is duplicated three times and flashes light on load
* **Where:** `frontend/src/pages/LandingPage.tsx:47`, `frontend/src/components/AppShell.tsx:43`, `frontend/src/components/AuthLayout.tsx:11`, and `frontend/index.html`
* **What happens:** All three layout components copy the exact same `localStorage` lookup, `matchMedia` fallback, and `useEffect` class toggle. Worse, `index.html` has no inline boot script before React mounts, so anyone using dark mode sees a bright `#eef2f6` flash on every full page refresh.
* **Recommendation:** Move theme state into a tiny `ThemeContext` (or `useTheme` hook) and place a 5 line inline script inside `<head>` in `frontend/index.html` that reads `localStorage.getItem("theme")` and applies the `.dark` class before the first paint.

### H8. Both light and dark background images download eagerly, and `brand-mark.jpg` is 183 KB
* **Where:** `frontend/src/components/Ambient3DBackground.tsx`, `frontend/src/components/AuthLayout.tsx:47`, `frontend/src/components/AppShell.tsx:248`, and `frontend/public/images/`
* **What happens:** Every page renders both the light and dark JPEG images in the DOM at the same time and hides one with `dark:hidden` or `hidden dark:block`. Browsers still download hidden `<img>` elements:
  * `landing-bg-light.jpg` (405 KB) and `landing-bg-dark.jpg` (410 KB): ~815 KB on landing load.
  * `auth-hero-light.jpg` (431 KB) and `auth-hero-dark.jpg` (423 KB): ~854 KB on login load, even on phones where the left panel is hidden (`hidden lg:flex`).
  * `chat-bg-light.jpg` (392 KB) and `chat-bg-dark.jpg` (323 KB): ~715 KB inside the app shell.
  * `brand-mark.jpg` is `183 KB` to display a tiny `24px` to `32px` logo icon.
* **Recommendation:** Render only the active theme image using your `useTheme` hook (or CSS `background-image` scoped to `:root` and `.dark` so hidden images are never fetched, and wrapped in `@media (min-width: 1024px)` on `AuthLayout`). Convert `brand-mark.jpg` to an SVG or a crisp `64x64` transparent WebP/PNG (under 5 KB), and convert background renders to compressed WebP files.

---

## Medium Impact Findings

### M1. Hardcoded `bg-white` frames create harsh white rectangles in dark mode
* **Where:** `frontend/src/pages/ChatPage.tsx:379`, `frontend/src/pages/DocumentsPage.tsx:291`, `frontend/src/pages/LandingPage.tsx`, `frontend/src/components/AppShell.tsx`, and `frontend/src/components/AuthLayout.tsx:60`
* **What happens:** The empty chat illustration (`empty-chat-kb.jpg`), empty documents illustration (`empty-docs.jpg`), and `brand-mark.jpg` sit inside hardcoded `bg-white` boxes regardless of theme. On the deep `#0b0f19` dark canvas, they glow like cut out white stickers.
* **Recommendation:** Replace `bg-white` with semantic tokens (`bg-surface` or `bg-muted`), export transparent logo artwork, and add a subtle `dark:brightness-90 dark:contrast-105` treatment or dark themed variants for the two empty state illustrations.

### M2. Heavy background photos compete with dense workspace tables
* **Where:** `frontend/src/components/AppShell.tsx:248`
* **What happens:** Full width photographic glass images run at `opacity-75` (light) and `opacity-80` (dark) with only a light `bg-primary/30` veil behind every authenticated page, including data dense tables on `DocumentsPage.tsx` and `HistoryPage.tsx`. Even behind frosted cards (`bg-surface/90`), bright highlights bleed through and make scanning rows harder.
* **Recommendation:** Tone down the shell background image to `opacity-25` to `opacity-35` (or reserve the full photographic render for the empty chat canvas and use a quiet, subtle CSS radial gradient mesh behind `Documents` and `History`).

### M3. Native `window.confirm()` breaks visual polish on document deletion
* **Where:** `frontend/src/pages/DocumentsPage.tsx:369` and `frontend/src/pages/DocumentsPage.tsx:447`
* **What happens:** Clicking delete triggers the browser's plain `window.confirm()` dialog. It ignores dark mode, feels jarring next to your polished `PermissionModal`, explains nothing about removing search index vectors, and does not prevent accidental double clicks while deleting.
* **Recommendation:** Build a small reusable confirmation modal styled like `PermissionModal` with a clear danger button (`Delete document`), a loading state tied to `deleteMutation.isPending`, and a short warning that the file and its indexed passages will be removed permanently.

### M4. Inline Markdown arbitrary selector block is hard to maintain and misses key elements
* **Where:** `frontend/src/pages/ChatPage.tsx:516`
* **What happens:** Styling Markdown via one giant `className` with 20+ `[&_tag]:` arbitrary selectors is brittle and leaves out several real world cases:
  * Wide GFM tables have no horizontal scroll wrapper (`overflow-x-auto`), so they can overflow the answer card on phones.
  * `h1` (`text-base`) and `h2`/`h3` (`text-sm`) barely stand out from body copy (`text-sm`).
  * `blockquote`, `hr`, and external link safety attributes (`target="_blank" rel="noreferrer"`) are unstyled or missing.
  * Code blocks (`pre`) have no copy button.
* **Recommendation:** Install `@tailwindcss/typography` or move Markdown styles into a clean `.prose-answer` class in `index.css`. Override the `table` renderer in `ReactMarkdown` to wrap tables in `<div className="overflow-x-auto">`, give `h1`/`h2` clearer size and top spacing, and open external links safely in a new tab.

### M5. `Latest` scroll button reserves empty space and automatic scroll interrupts reading
* **Where:** `frontend/src/pages/ChatPage.tsx:185` and `frontend/src/pages/ChatPage.tsx:652`
* **What happens:** Two scroll behaviors feel slightly clunky:
  1. `useEffect` always calls `scrollIntoView` whenever `messages` or `error` changes, even if you scrolled up to compare an earlier citation or clicked a history item with a tall answer (which dumps you at the bottom of the answer instead of the top!).
  2. The `Latest` button sits inside the scroll container using `sticky bottom-3`, which occupies normal layout height below `<div ref={endRef} />` and shifts position unexpectedly.
* **Recommendation:** Track whether the user is near the bottom (for instance within `140px`) and only scroll automatically when they send a new message or are already at the bottom. When loading a history item, scroll to the top of the conversation. Position the `Latest` button as `absolute bottom-4 left-1/2 -translate-x-1/2` inside a non scrolling parent wrapper around the scroll pane.

### M6. Drawers, tabs, and popovers snap in and out with zero transition motion
* **Where:** `frontend/src/pages/HistoryPage.tsx:172`, `frontend/src/pages/LandingPage.tsx`, `frontend/src/pages/ChatPage.tsx`, and `frontend/src/components/AppShell.tsx`
* **What happens:** Aside from card hover lifts and skeleton pulses, the UI has no entrance motion. Opening the History detail drawer, toggling the mobile navigation overlay, switching Landing sample tabs, opening the document filter popover, and expanding Sources all pop into place abruptly.
* **Recommendation:** Add two lightweight CSS keyframes in `index.css` (zero new dependencies needed): a subtle `fadeIn` (`150ms`) for backdrops and popovers, and a `slideInRight` (`200ms cubic-bezier(0.16, 1, 0.3, 1)`) for drawers, plus a gentle `fadeUp` when switching sample tabs or mounting a new answer card. Wrap them in `motion-safe:`.

### M7. CSS tokens lack surface steps, hover accents, `color-scheme`, and a clean scale
* **Where:** `frontend/src/index.css` and `frontend/tailwind.config.js`
* **What happens:** Only 10 flat color tokens exist, forcing scattered hardcoded Tailwind colors (`bg-green-500/10`, `bg-amber-500/10`, `bg-red-500/10`, `text-white`) across components. In addition, `index.css` does not set `color-scheme: light` / `color-scheme: dark`, so native scrollbars and `<select>` option menus in dark mode can render jarring bright white chrome in Windows Chrome and Edge. It also lacks `-webkit-font-smoothing: antialiased` and sleek thin scrollbar styling.
* **Recommendation:** Expand `:root` and `.dark` with `--accent-hover`, `--accent-soft`, `--border-strong`, and soft/text status pairs (`--status-passed-bg`, `--status-passed-text`, and same for warn and error). Add `color-scheme: light;` on `:root` and `color-scheme: dark;` on `.dark`, add font smoothing on `body`, and define subtle scrollbar styles for the chat stream and side rails.

### M8. Unconditional 5 second polling and KPI metrics capped at 100 docs
* **Where:** `frontend/src/pages/DocumentsPage.tsx:70` and `frontend/src/pages/DocumentsPage.tsx:104`
* **What happens:** `DocumentsPage` refetches the full list of up to 100 documents every 5 seconds forever, even when every document is already `COMPLETED`. Meanwhile, each processing row also polls independently every 2 seconds. Also, the three KPI cards count `docs.length` and reduce only over the fetched 100 rows rather than using server pagination totals, and there is no pagination UI past 100 items.
* **Recommendation:** Change `refetchInterval` on the `["documents"]` query to a function that returns `5000` only when at least one document is `UPLOADED` or `PROCESSING`, and `false` otherwise. Use `data?.pagination.total` for the "Total documents" KPI card, and invalidate `["documents"]` when a row finishes processing.

### M9. Landing hero needs stronger typographic hierarchy and interactive proof
* **Where:** `frontend/src/pages/LandingPage.tsx`
* **What happens:** The landing page is clean and readable, though it feels slightly flat visually for a flagship entry page:
  * The hero headline starts immediately with no short eyebrow badge above it, uses `font-semibold` instead of `font-bold` (even though weight `700` is loaded in `index.html`), and uses a single neutral ink tone.
  * The hero sample preview only has two tabs and leaves out the honest refusal ("Not enough evidence") state, which is one of the product's strongest trust features.
  * The `[1]` inline marker inside the sample preview looks like a clickable citation button yet does nothing when clicked or hovered.
  * The four card bento grid drops straight below the hero with no short section heading to pace the scroll.
* **Recommendation:** Add a crisp eyebrow pill above the headline, bump the hero `h1` to `font-bold tracking-[-0.03em]`, highlight the final phrase gently with `text-accent`, add a third "When docs do not cover it" sample tab, wire click and hover on the sample `[1]` pill so it highlights the matching source card, and introduce the bento grid with a concise centered heading ("Built for teams that check their sources").

### M10. Accessibility gaps on dialogs, popovers, toggles, and Escape keys
* **Where:** `frontend/src/pages/ChatPage.tsx`, `frontend/src/pages/DocumentsPage.tsx`, `frontend/src/pages/HistoryPage.tsx`, `frontend/src/components/AppShell.tsx`, and `frontend/src/components/HealthIndicator.tsx`
* **What happens:** Several interactive controls are missing standard keyboard and screen reader hooks:
  * `HistoryPage` detail drawer and `AppShell` mobile drawer do not close on `Escape` and do not move or restore focus (and `AppShell` mobile drawer lacks `role="dialog"` and `aria-label`).
  * `ChatPage` document filter popover does not close on `Escape`, and its trigger button lacks `aria-expanded` / `aria-haspopup="listbox"`.
  * `ChatPage` `Web fallback` toggle button and `DocumentsPage` `Table` / `Grid` view switchers lack `aria-pressed`.
  * `HealthIndicator` popover does not close on outside click or `Escape`, and its button lacks a `focus-visible:ring-2` ring.
  * `LandingPage` `role="tablist"` tabs lack `aria-controls` / `role="tabpanel"` and left/right arrow key switching.
  * `DocumentsPage` progress bar lacks `role="progressbar"`, `aria-valuenow`, and an indeterminate pulse when progress is `0%`.
* **Recommendation:** Create one small `useEscapeKey` hook (or a lightweight accessible drawer/popover wrapper) and apply `aria-pressed`, `aria-expanded`, and visible `focus-visible:ring-2` styles consistently across all interactive buttons and links (including footer links on `LandingPage.tsx`, pagination buttons on `HistoryPage.tsx`, and reset/view buttons on `DocumentsPage.tsx`).

---

## Polish / Nits

### P1. Remove dead float keyframes in `index.css`
* **Where:** `frontend/src/index.css:48` to `frontend/src/index.css:79`
* **Details:** `floatSlow`, `floatReverse`, `.animate-float-slow`, and `.animate-float-reverse` are no longer used anywhere after `Ambient3DBackground.tsx` moved to static image renders. Removing them keeps your stylesheet lean and honest.

### P2. Standardize border radii and tighten phone padding
* **Where:** `frontend/src/pages/DocumentsPage.tsx:131`, `frontend/src/pages/HistoryPage.tsx:49`, and `frontend/src/pages/LandingPage.tsx`
* **Details:** `DocumentsPage` uses `rounded-xl` for search inputs, selects, and dropzone while `HistoryPage` uses `rounded-lg` for the exact same controls sitting next to `rounded-2xl` tables. Both pages use `p-6` at all screen widths, which eats `48px` on a `375px` phone. Standardize inputs, selects, and buttons to `rounded-xl` (cards/tables/modals to `rounded-2xl`), and change outer page padding to `p-4 sm:p-6`.

### P3. Align copy voice across every screen
* **Where:** `frontend/src/components/AuthLayout.tsx:80`, `frontend/src/pages/HistoryPage.tsx:208`, `frontend/src/pages/DocumentsPage.tsx`, and `frontend/src/pages/ChatPage.tsx`
* **Details:** `LandingPage.tsx` speaks clearly to everyday readers ("Private by default", "Verified answers", "Never guesses"). By contrast, `AuthLayout` shows internal acronyms (`RBAC pre-filtering`, `Self-RAG verification`, `CRAG web fallback`), `HistoryPage` says `CRAG query rewrite`, `ChatPage` says `Self-RAG & CRAG verified`, and the delete notice in `DocumentsPage` mentions `PostgreSQL and Qdrant`. Use the same friendly plain language everywhere (keeping optional technical labels tucked inside details or tooltips if power users want them).

### P4. Ease off `text-xs` overuse for calmer reading hierarchy
* **Where:** App wide across `DocumentsPage.tsx`, `HistoryPage.tsx`, `ChatPage.tsx`, and `AppShell.tsx`
* **Details:** Almost every table cell, sidebar link, button, form input, and label uses `text-xs` (`12px`), which flattens the difference between primary content and supporting metadata. Try bumping table cell names, composer controls, and history questions to `text-[13px]` or `text-sm`, reserving `text-xs` for timestamps, counts, badges, and helper text.

### P5. Make `AuthLayout` brand mark link home and soften toggle placement
* **Where:** `frontend/src/components/AuthLayout.tsx:38`, `frontend/src/components/AuthLayout.tsx:60`, and `frontend/src/components/AuthLayout.tsx:100`
* **Details:** Neither the desktop brand badge on the left visual panel nor the mobile logo header links back to `/`. Wrapping both in `<Link to="/">` gives visitors an obvious way home. Also, the `fixed right-5 top-5` theme toggle can overlap the card top edge on short mobile screens; placing it inside a quiet relative top bar or adding `pt-16 sm:pt-10` on the right column prevents collisions. Adding a faint soft radial tint behind the right half will also connect it visually to the illustrated left half.

### P6. Sharpen button hover feedback, Card 4 icons, and footer on Landing
* **Where:** `frontend/src/pages/LandingPage.tsx:103`, `frontend/src/pages/LandingPage.tsx:118`, `frontend/src/pages/LandingPage.tsx:143`, `frontend/src/pages/LandingPage.tsx:296`, and `frontend/src/pages/LandingPage.tsx:328`
* **Details:**
  * `hover:opacity-95` on blue CTA buttons is barely noticeable (only a 5% change). Swap in a slightly darker hover token (`hover:bg-accentHover`), `active:scale-[0.98]`, and a small `group-hover:translate-x-0.5` glide on arrow icons.
  * Bento Card 4 puts two gray `bg-muted` icon boxes side by side, while Cards 1 to 3 use single tinted boxes (`bg-accent/10` or `bg-amber-500/10`). Align Card 4 with one cohesive tinted badge pair.
  * The bento hover transitions omit `duration-200 ease-out` and `hover:shadow-float`.
  * When a user is already signed in, "Open workspace" appears in both the header and the hero a few pixels apart; consider linking to `/documents` as a quiet secondary action in the hero.
  * On phones narrower than `375px`, the header has the brand name, theme button, Sign in, and Get started all in one row; hiding the brand text or `Sign in` link at `max-[390px]` prevents wrapping.
  * The footer feels sparse; adding a one line product summary alongside the links gives the page a finished anchor.

### P7. Clean up `ChatPage` empty state height, avatar alignment, and cancel support
* **Where:** `frontend/src/pages/ChatPage.tsx:419` and `frontend/src/pages/ChatPage.tsx:605`
* **Details:**
  * User message bubbles use `items-center`, centering the avatar beside multi line prompts; change to `items-start` with `mt-0.5` on the avatar dot.
  * On standard laptops (`1366x768` or `1280x720`), the `h-44` empty state illustration plus heading, subtitle, three example cards, and composer can push part of the screen below the fold. Compacting image height to `h-32 sm:h-36` (and tightening vertical padding) fits everything cleanly above the fold.
  * `ChatInputSubmit` already supports a stop state (`onStop`), yet `ChatPage` passes no `AbortController` cancel handler. Wiring cancellation lets users stop slow local queries immediately.
  * `handleCitationClick` creates two `setTimeout` timers without clearing them on unmount; store timer IDs in refs and clear on cleanup.
  * Add a subtle hover arrow and `duration-200` lift on the three example prompt cards, plus a dismiss button and quick Retry action on the inline error banner.

### P8. Improve `DocumentsPage` upload flow and `FileDropzone` feedback
* **Where:** `frontend/src/pages/DocumentsPage.tsx:142`, `frontend/src/pages/DocumentsPage.tsx:178`, `frontend/src/components/ui/FileDropzone.tsx`, and `frontend/src/pages/DocumentsPage.tsx`
* **Details:**
  * The `Default visibility` selector sits in the page header, visually separated from the dropzone by the KPI strip. Moving it closer to (or inside) the dropzone connects the setting to the action it controls.
  * KPI card 3 uses `bg-muted text-textPrimary` while cards 1 and 2 use soft colored icon containers (`bg-accent/10`, `bg-green-500/10`); giving card 3 a soft slate or indigo tint balances the trio.
  * `FileDropzone` keeps displaying the previous uploaded filename pill until manually dismissed, which makes it look like the file is still waiting to upload. Resetting it after upload succeeds (or showing a short success state) removes ambiguity.
  * Add `border border-statusError/30` and a Dismiss button on the `DocumentsPage` error alert so it matches the notice banner above it.
  * Add `title` tooltips on table Share and Delete icon buttons, `transition-colors` on table rows, and `duration-300 ease-out` on the progress bar width.
  * On `grid` view, stack the chunk count neatly on its own quiet row above the actions footer so `3` column cards do not wrap awkwardly on smaller laptops.

### P9. Make `HistoryPage` rows richer and easier to scan
* **Where:** `frontend/src/pages/HistoryPage.tsx:128`, `frontend/src/pages/HistoryPage.tsx:142`, and `frontend/src/pages/HistoryPage.tsx:255`
* **Details:**
  * Allow clicking anywhere on a row to inspect details (keeping the `Inspect` button for keyboard users).
  * Show concise relative timestamps (`2h ago`, `Yesterday`) with the exact localized date inside a `title` tooltip so rows stay compact and easier to scan.
  * Hide or simplify pagination controls when `totalPages <= 1`, and extract `PAGE_SIZE = 10` as a constant instead of repeating `10` twice.
  * Pin the `Re-run in chat` button to a sticky bottom footer inside the detail drawer so users never have to scroll past five citations to ask the question again.
  * Add a Clear (`X`) button inside the search input and a `Reset filters` button in the empty state to match `DocumentsPage`.

### P10. Simplify `AppShell` header and remove duplicated `initials` helper
* **Where:** `frontend/src/components/AppShell.tsx:80` and `frontend/src/components/AppShell.tsx:220`
* **Details:** Static non clickable breadcrumb segments (`Enterprise / Knowledge /`) repeat the sidebar title right next to it and eat horizontal space on narrower screens. Showing just the crisp page title (or making the root a link to `/`) declutters the bar. Also extract the duplicated `initials` logic shared by `AppShell.tsx:80` and `ChatPage.tsx` into a shared `UserAvatar` component or helper. On `lg:` screens, trimming shell outer padding from `p-4 gap-4` to `p-3 gap-3` gives every page extra breathing room.

### P11. Use consistent evaluation badges in `ChatPage` and `HistoryPage`
* **Where:** `frontend/src/pages/ChatPage.tsx` and `frontend/src/pages/HistoryPage.tsx`
* **Details:** `HistoryPage` renders Retrieval and Relevance evaluations with colored `VerificationBadge` pills, while `ChatPage` shows plain gray rounded spans for the exact same fields. Reusing `VerificationBadge` in both places keeps the visual language consistent.

### P12. Clean up unused image asset and harden `CitationCard` web links
* **Where:** `frontend/public/images/landing-hero.jpg` and `frontend/src/components/CitationCard.tsx`
* **Details:** `landing-hero.jpg` (`403 KB`) sits unused in `public/images/` and can be removed if you no longer plan to use it. In `CitationCard.tsx`, when `document_id === "web_search"`, check that `source.filename` starts with `https://` or `http://` before rendering an `<a href>`, and consider an optional toggle to expand the `line-clamp-3` snippet when a user wants to read the full matched passage.

---

## Suggested Order to Tackle

You can run these in three calm passes rather than all at once:

1. **Quick bug and safety fixes (high value, low effort):** Fix `h-13` to `h-14`, keep Sign Out reachable when collapsed, fix the `rewritten_query` lookup bug, fix the History drawer error state, and shift the right rail breakpoint to `xl:`.
2. **Design system foundation:** Expand CSS tokens for status contrast (WCAG AA), hover accents, `color-scheme`, and scrollbars; add a shared `ThemeContext` plus inline boot script in `index.html`; remove dead keyframes; load only the active theme image and shrink `brand-mark.jpg`; replace `bg-white` image wrappers; extract shared `AnswerMarkdown` and `UserAvatar` helpers.
3. **Attractiveness and interaction polish:** Add subtle fade/slide motion for drawers and tabs, replace `window.confirm()` with an in app modal, tighten `Documents` polling and upload flow, enrich the `LandingPage` hero and interactive citation preview, align plain language voice across pages, and finish keyboard Escape / ARIA polish.
