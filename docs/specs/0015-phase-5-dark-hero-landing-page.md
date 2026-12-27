# 0015. Dark Hero Landing Page (Reference Mockup)

**Date**: 2026-12-27
**Status**: Superseded by [0014](0014-phase-5-landing-page-de-slop.md)

## Summary

This spec rebuilds `LandingPage.tsx` to match the dark theme landing page reference image you uploaded (`media_1798350651902_ffb6ea0d.jpg`). It features a centered midnight canvas with subtle cyan and violet ambient lighting, a two line headline with gradient highlight, cyan primary and outlined secondary buttons, and a centered macOS style interactive dashboard preview window.

## Context

You uploaded a specific dark SaaS landing page reference image showing the exact layout, color mood, and centered browser dashboard showcase you want for `/` (`LandingPage.tsx`).

## Requirements

**User stories**:
- As a visitor, I want the landing page at `/` to match the sleek dark reference layout with a centered hero, glowing browser showcase, and clear entry points to sign in or register.

**Acceptance criteria**:
- **AC-1**: Centered top navbar with brand logo on the left, clean section links (`Features`, `Security`, `Preview`) in the center, and `Sign in` (or `Open workspace` when authenticated) on the right.
- **AC-2**: Centered hero headline with crisp white text and violet gradient accent, concise subcopy, bright cyan primary CTA button (`Start Free` / `Open workspace`), and dark outlined secondary button (`Learn more`).
- **AC-3**: Centered macOS style browser frame (`#121420`) with subtle violet/cyan ambient glow containing a realistic three column interactive preview:
  1. Left: **Document Library** (`PDF`, `DOCX`, `TXT` color coded cards + knowledge link diagram)
  2. Center: **Knowledge Chat** (interactive sample Q&A with verified badge and citations)
  3. Right: **Workspace Metrics** (clean SVG trend sparklines and document count bar chart)
- **AC-4**: Clean dark sections below the hero covering **Private Access** and **Verified Citations**, followed by a minimal dark footer.
- **AC-5**: `21st check` passes with `0` errors and `0` warnings, and `tsc -b && vite build` succeeds cleanly.

## Decision

**Chosen option**: Rebuild `frontend/src/pages/LandingPage.tsx` to match the uploaded dark reference mockup with real interactive sample tabs inside the browser frame.

## Build plan

1. **Rebuild `LandingPage.tsx`** matching the uploaded dark mockup (navbar, centered gradient hero, cyan/outlined CTAs, glowing macOS 3-column dashboard frame, dark editorial sections, footer). Satisfies **AC-1, AC-2, AC-3, AC-4**.
2. **Verify** with `21st check` and `npm.cmd --prefix frontend run build`. Satisfies **AC-5**.
