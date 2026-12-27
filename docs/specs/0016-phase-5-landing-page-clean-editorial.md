# 0016. Clean Landing Page Without Exposed Document Lists

**Date**: 2026-12-27
**Status**: Accepted

## Summary

This spec removes the internal document list card (`HR_Policy.txt`, `IT_Security_SOP.txt`, `Executive_Private_Notes.txt`) from `LandingPage.tsx` and replaces any real corpus filenames with generic illustrative labels (`Company Handbook`, `Security Guide`). The result is a tighter, cleaner public landing page with zero internal file names exposed.

## Context

Showing specific internal filenames on the public landing page makes the page look like an internal test dump rather than a polished product entry screen. Visitors should see how the assistant works without exposing workspace file lists before sign in.

## Requirements

**User stories**:
- As a visitor, I want a clean landing page that explains privacy and verification clearly without displaying internal document lists.

**Acceptance criteria**:
- **AC-1**: Remove the 3-row document list card (`HR_Policy.txt`, `IT_Security_SOP.txt`, `Executive_Private_Notes.txt`) from `LandingPage.tsx`.
- **AC-2**: Use generic illustrative source labels (`Company Handbook`, `Security Guide`) in the hero Sample Preview.
- **AC-3**: Keep the lower section balanced as a clean two column comparison: **Private by default** on the left and **Verified or refused** (with the honest refusal callout) on the right.
- **AC-4**: `21st check` passes with `0` errors and `0` warnings, and `tsc -b && vite build` succeeds cleanly.

## Decision

**Chosen option**: Update `frontend/src/pages/LandingPage.tsx` in place to remove the document list card and replace corpus filenames with generic labels.

## Build plan

1. **Update `LandingPage.tsx`** removing the document list card, generalizing sample labels, and tightening the two column lower section. Satisfies **AC-1, AC-2, AC-3**.
2. **Verify** with `21st check` and `npm.cmd --prefix frontend run build`. Satisfies **AC-4**.
