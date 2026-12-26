# 0012. Documents Page Design and Visual Views

**Date**: 2026-12-27
**Status**: Accepted

## Summary

This spec upgrades the documents page (`DocumentsPage.tsx`) to match the modern layered aesthetic of the chat and login pages. It adds a three card summary strip at the top, a table or card grid view toggle, color coded file type badges, and upload dates, with zero backend changes.

## Context

`DocumentsPage.tsx` currently renders a flat table with search and status filters. Adding summary KPI cards and a grid view option makes large document libraries easier to scan and visually consistent with the rest of the workspace.

## Requirements

**User stories**:
- As a user, I want a quick summary of my total documents, indexed documents, and total chunks at the top of `/documents`.
- As a user, I want to switch between a compact table view and a visual card grid view.

**Acceptance criteria**:
- **AC-1**: A three card summary strip (`Total documents`, `Ready for chat`, `Indexed chunks`) renders above the upload dropzone using `shadow-card` and `tabular-nums`.
- **AC-2**: A **Table / Grid** view toggle lets users switch between the existing table and a responsive three column card grid, each with color coded file type badges (`PDF`, `DOCX`, `TXT`), visibility pill, status badge, chunk count, and Share / Delete actions.
- **AC-3**: `21st check` passes with `0` errors and `0` warnings, and `tsc -b && vite build` succeeds cleanly.

## Decision

**Chosen option**: Upgrade `DocumentsPage.tsx` in place using existing `listDocuments`, `uploadDocument`, `deleteDocument`, and `PermissionModal`.

**Implementation skills**: `design-taste-frontend` (`Leonxlnx/taste-skill`) · `taste-copywriting` (`Leonxlnx/taste-skill`) · `clean` (`bergside/awesome-design-skills`) · `21st` (`21st-dev/skill`)

## Build plan

1. **Add KPI summary strip, Table/Grid toggle, and card grid view** in `frontend/src/pages/DocumentsPage.tsx`. Satisfies **AC-1, AC-2**.
2. **Verify** with `21st check` and `npm.cmd --prefix frontend run build`. Satisfies **AC-3**.
