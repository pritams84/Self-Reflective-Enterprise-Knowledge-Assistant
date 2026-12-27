# 0022. Modern Enterprise Workspace Dashboard

**Date**: 2026-12-27
**Status**: Accepted

## Summary

This spec adds a modern, executive Bento dashboard at `/dashboard` (`DashboardPage.tsx`) powered entirely by your existing live FastAPI endpoints (`health`, `documents`, and `history`). It gives users an instant overview of workspace documents, query outcomes, file type distribution, live system health, and one click quick actions without adding any backend changes or fake numbers.

## Context

Users currently land directly on `/chat` or `/documents` with no unified overview of their knowledge base, recent activity, or system health. Adding a dedicated `/dashboard` view in the sidebar gives teams a clear starting control center consistent with the frosted glass 3D workspace aesthetic.

## Requirements

**User stories**:
- As a user, I want a clean workspace dashboard showing live document counts, query outcomes, system health, and recent activity so that I can jump straight into what matters.

**Acceptance criteria**:
- **AC-1**: Add protected route `/dashboard` in `App.tsx` and add **Dashboard** (`LayoutDashboard` icon) as the top navigation item in `AppShell.tsx` (with breadcrumb support).
- **AC-2**: Top header displays a personalized greeting and quick action buttons (**Ask a question** → `/chat`, **Upload document** → `/documents`).
- **AC-3**: A 4 card KPI strip renders real live counts (`Authorized documents`, `Indexed chunks`, `Total queries`, and `System health`) with `tabular-nums`, loading skeletons, and error fallback states.
- **AC-4**: A Bento row displays **Library & Query Breakdown** (real counts for `PDF`/`DOCX`/`TXT`, `Private`/`Organization` split, and `Completed`/`Abstained`/`Failed` query bars) alongside **Recent Questions** (with one click re-run in `/chat`) and **Recent Documents**.
- **AC-5**: `21st check` passes with `0` errors and `0` warnings, and `tsc -b && vite build` succeeds cleanly.

## Decision

**Chosen option**: Build `frontend/src/pages/DashboardPage.tsx` using existing `listDocuments`, `listHistory`, and `fetchHealth` API helpers with frosted `bg-surface/90 backdrop-blur-md shadow-card` cards.

**Implementation skills**: `enterprise` · `bento` · `design-taste-frontend` · `taste-copywriting` · `clean` · `21st`

## Build plan

1. **Create `DashboardPage.tsx`** (`frontend/src/pages/DashboardPage.tsx`) with greeting, quick actions, 4 KPI cards, breakdown bars, recent queries, and recent documents. Satisfies **AC-2, AC-3, AC-4**.
2. **Wire `/dashboard` into `App.tsx` and `AppShell.tsx`** (`LayoutDashboard` nav link + breadcrumb). Satisfies **AC-1**.
3. **Verify** with `21st check` and `npm.cmd --prefix frontend run build`. Satisfies **AC-5**.
