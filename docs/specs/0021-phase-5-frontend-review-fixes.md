# 0021. Frontend Design Review Fixes and Polish

**Date**: 2026-12-27
**Status**: Accepted

## Summary

This spec resolves the High Impact, Medium Impact, and Polish findings from the Senior Frontend Engineer review (`docs/reviews/2026-12-27-frontend-design-review.md`). It unifies theme state without load flashes, cuts duplicate background image downloads, fixes shell responsiveness and badge contrast, brings Markdown rendering to History, and replaces native browser confirms with an in app modal.

## Context

The fresh model Senior Frontend Engineer review (`docs/reviews/2026-12-27-frontend-design-review.md`) identified 8 High Impact, 10 Medium Impact, and 12 Polish items across `frontend/src/`. Fixing them in one structured pass brings the UI to production quality without changing any backend API.

## Requirements

**User stories**:
- As a user, I want dark and light mode to load without flashing, buttons to stay reachable on any screen size, and History details to render just as cleanly as Chat.

**Acceptance criteria**:
- **AC-1**: `ThemeContext.tsx` and an inline `<head>` script in `index.html` eliminate dark mode load flashes, and `AppShell`, `AuthLayout`, `Ambient3DBackground`, and `LandingPage` render only the active theme's background image.
- **AC-2**: `AppShell.tsx` replaces invalid `h-13` with `h-14`, keeps Sign out reachable when the sidebar is collapsed, and `ChatPage.tsx` docks the Recent chats rail at `xl:` instead of `lg:`.
- **AC-3**: `VerificationBadge.tsx` and `index.css` meet WCAG AA `4.5:1` contrast in light mode, set `color-scheme`, and remove unused `@keyframes`.
- **AC-4**: A shared `AnswerMarkdown.tsx` component renders Markdown + clickable citations in both `ChatPage.tsx` and `HistoryPage.tsx`, `ChatPage.tsx` fixes the `rewritten_query` lookup and `Latest` button positioning, and `HistoryPage.tsx` adds error/retry handling in its drawer.
- **AC-5**: `DocumentsPage.tsx` replaces `window.confirm()` with an in app `ConfirmModal.tsx`, and all modals/drawers close on `Escape`.
- **AC-6**: `21st check` passes with `0` errors and `0` warnings, and `tsc -b && vite build` succeeds cleanly.

## Decision

**Chosen option**: Implement all High Impact and key Medium/Polish fixes from `docs/reviews/2026-12-27-frontend-design-review.md` in four focused slices.

## Build plan

1. **ThemeContext + `<head>` script + single-image rendering** (`index.html`, `ThemeContext.tsx`, `App.tsx`, `Ambient3DBackground.tsx`, `AuthLayout.tsx`). Satisfies **AC-1**.
2. **Shell, contrast & token fixes** (`index.css`, `AppShell.tsx`, `VerificationBadge.tsx`). Satisfies **AC-2, AC-3**.
3. **Shared `AnswerMarkdown` + Chat/History parity** (`AnswerMarkdown.tsx`, `ChatPage.tsx`, `HistoryPage.tsx`). Satisfies **AC-4**.
4. **In-app `ConfirmModal` + Escape key polish** (`ConfirmModal.tsx`, `DocumentsPage.tsx`, `PermissionModal.tsx`). Satisfies **AC-5**.
5. **Verify** with `21st check` and `npm.cmd --prefix frontend run build`. Satisfies **AC-6**.
