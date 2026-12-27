# 0018. Modern Bento Landing Page Redesign

**Date**: 2026-12-27
**Status**: Accepted

## Summary

This spec restructures `LandingPage.tsx` into a modern centered hero followed by an asymmetric four card Bento grid over the approved 3D glass backgrounds (`landing-bg-light.jpg` and `landing-bg-dark.jpg`). It keeps plain, non technical language and zero exposed internal filenames while giving the page stronger visual rhythm and modern frosted glass cards.

## Context

With the 3D glass backgrounds in place, restructuring the page from a plain two column text strip into a centered hero plus an asymmetric Bento grid makes better use of the 3D canvas and highlights key capabilities in attractive, scannable cards.

## Requirements

**User stories**:
- As a visitor, I want a modern centered hero and scannable Bento cards that feel cohesive with the 3D glass background.

**Acceptance criteria**:
- **AC-1**: Centered hero section with crisp headline, concise subtitle, primary/secondary CTAs, and the interactive Sample Preview card (`Company Handbook` / `Security Guide`) styled with `bg-surface/85 backdrop-blur-md shadow-card`.
- **AC-2**: Asymmetric 3 column Bento grid (`lg:grid-cols-3`) below the hero containing 4 modern frosted glass cards (two wide 2 column cards + two 1 column cards):
  1. Verified answers with clickable page proof (wide)
  2. Private by default (1 col, zero internal filenames)
  3. Honest when evidence is missing (1 col, refusal example)
  4. Saved history & optional web lookup (wide)
- **AC-3**: Preserves `Ambient3DBackground`, Light/Dark theme toggle, and clean footer.
- **AC-4**: `21st check` passes with `0` errors and `0` warnings, and `tsc -b && vite build` succeeds cleanly.

## Decision

**Chosen option**: Restructure `frontend/src/pages/LandingPage.tsx` into a centered hero + asymmetric 4 card Bento grid over `Ambient3DBackground`.

## Build plan

1. **Redesign `LandingPage.tsx`** with centered hero, frosted interactive Sample Preview, and 4 card asymmetric Bento grid. Satisfies **AC-1, AC-2, AC-3**.
2. **Verify** with `21st check` and `npm.cmd --prefix frontend run build`. Satisfies **AC-4**.
