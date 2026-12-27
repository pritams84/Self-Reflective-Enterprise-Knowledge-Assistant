# 0020. Unified 3D Workspace Background for Chat, Documents, and History

**Date**: 2026-12-27
**Status**: Accepted

## Summary

This spec moves the subtle theme aware 3D workspace background (`chat-bg-light.jpg` and `chat-bg-dark.jpg`) into `AppShell.tsx` so Chat, Documents, and History share one cached background and cohesive frosted glass cards (`bg-surface/90 backdrop-blur-md`).

## Context

`ChatPage.tsx` already uses `chat-bg-light.jpg` and `chat-bg-dark.jpg` with frosted cards, while `DocumentsPage.tsx` and `HistoryPage.tsx` sit on a plain flat canvas. Moving the background layer once into `AppShell.tsx` avoids duplicating markup and gives all three workspace views a unified visual identity.

## Requirements

**User stories**:
- As a user, I want Chat, Documents, and History to share the same calm 3D glass backdrop and frosted card style.

**Acceptance criteria**:
- **AC-1**: `AppShell.tsx` renders the shared `chat-bg-light.jpg` / `chat-bg-dark.jpg` background layer (with soft readability veil) behind `<main>`, and `ChatPage.tsx` removes its duplicate background block.
- **AC-2**: `DocumentsPage.tsx` and `HistoryPage.tsx` cards and tables use `bg-surface/90 backdrop-blur-md` while keeping `21st check` at `0` errors and `0` warnings.
- **AC-3**: `tsc -b && vite build` succeeds cleanly.

## Decision

**Chosen option**: Centralize the workspace background inside `AppShell.tsx` and apply frosted card surfaces to `DocumentsPage.tsx` and `HistoryPage.tsx`.

## Build plan

1. **Move background layer to `AppShell.tsx`** and remove duplicate from `ChatPage.tsx`. Satisfies **AC-1**.
2. **Apply frosted card surfaces** (`bg-surface/90 backdrop-blur-md`) in `DocumentsPage.tsx` and `HistoryPage.tsx`. Satisfies **AC-2**.
3. **Verify** with `21st check` and `npm.cmd --prefix frontend run build`. Satisfies **AC-3**.
