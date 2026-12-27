# 0017. Optimized Modern Landing Page with 3D Background

**Date**: 2026-12-27
**Status**: Accepted

## Summary

This spec upgrades `LandingPage.tsx` with a lightweight, GPU accelerated 3D spatial background (`Ambient3DBackground.tsx`) while keeping the clean `0016` editorial layout, interactive Sample Preview, and zero exposed document lists. It uses pure CSS 3D perspective transforms instead of heavy WebGL libraries so initial page load stays fast.

## Context

You want the landing page to feel modern and dimensional with a 3D background while remaining fast, readable in both light and dark modes, and free of AI template clutter or internal document lists.

## Requirements

**User stories**:
- As a visitor, I want a modern landing page with subtle 3D spatial depth that loads instantly and stays easy to read.

**Acceptance criteria**:
- **AC-1**: `Ambient3DBackground.tsx` renders a pure CSS 3D perspective floor grid (`perspective` + `rotateX`) with radial horizon fade and subtle floating translucent glass planes behind the hero, respecting `prefers-reduced-motion`.
- **AC-2**: Adding the 3D background adds `0` external npm dependencies and keeps the production JS bundle lightweight.
- **AC-3**: `LandingPage.tsx` preserves the clean `0016` editorial layout (interactive Sample Preview with `Company Handbook` / `Security Guide`, no exposed file lists, Light/Dark theme toggle).
- **AC-4**: `21st check` passes with `0` errors and `0` warnings, and `tsc -b && vite build` succeeds cleanly.

## Decision

**Chosen option**: Theme aware 3D studio glass background renders (`landing-bg-light.jpg` and `landing-bg-dark.jpg`) inside `Ambient3DBackground.tsx` layered behind `LandingPage.tsx`.

**Implementation skills**: `design-taste-frontend` · `taste-copywriting` · `clean` · `perspective` · `21st`

## Build plan

1. **Create `Ambient3DBackground.tsx`** (`frontend/src/components/Ambient3DBackground.tsx`) with CSS 3D perspective grid, floating glass planes, and `motion-safe` animation. Satisfies **AC-1, AC-2**.
2. **Integrate into `LandingPage.tsx`** behind the hero and main stage, preserving `0016` clean copy and theme toggle. Satisfies **AC-3**.
3. **Verify** with `21st check` and `npm.cmd --prefix frontend run build`. Satisfies **AC-4**.
