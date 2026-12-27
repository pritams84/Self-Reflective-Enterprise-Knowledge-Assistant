# 0014. Remove AI Slop from Landing Page

**Date**: 2026-12-27
**Status**: Accepted

## Summary

This spec removes generic AI template patterns from `LandingPage.tsx` (eyebrow badge pills, symmetrical 3 card step grids, 6 card icon boxes, and fluffy marketing copy) and replaces them with a crisp, editorial layout featuring an interactive real product preview and two asymmetric proof rows.

## Context

The initial `LandingPage.tsx` followed a standard AI SaaS template (eyebrow pill above the headline, a 3 card "How it works" row, a 6 card "Why teams use it" icon grid, and a generic CTA box). Following `design-taste-frontend` and `taste-copywriting`, a real product landing page should cut decorative card grids, speak in plain concrete facts, and show the actual product behavior up front.

## Requirements

**User stories**:
- As a visitor, I want to see how the product actually answers a question from company documents right on the landing page instead of reading generic marketing cards.

**Acceptance criteria**:
- **AC-1**: Remove the eyebrow badge pill above the hero headline, the 3 card step grid, the 6 card icon grid, and the boxed CTA banner.
- **AC-2**: The hero pairs a crisp headline and single short paragraph with an interactive **Live Sample Preview** where visitors can click between two realistic company questions (`Annual leave policy`, `Public Wi-Fi VPN rule`) and see the grounded answer plus its exact source card (`HR_Policy.txt`, `IT_Security_SOP.txt`).
- **AC-3**: Below the hero, two clean asymmetric editorial sections (without icon card grids) explain access control and honest "I don't know" behavior using concrete visual examples.
- **AC-4**: `21st check` passes with `0` errors and `0` warnings, and `tsc -b && vite build` succeeds cleanly.

## Decision

**Chosen option**: Replace `LandingPage.tsx` sections in place with an editorial hero + interactive sample preview + two asymmetric proof rows.

**Implementation skills**: `design-taste-frontend` (`Leonxlnx/taste-skill`) · `taste-copywriting` (`Leonxlnx/taste-skill`) · `clean` (`bergside/awesome-design-skills`) · `21st` (`21st-dev/skill`)

## Build plan

1. **Rewrite `LandingPage.tsx`** removing all generic icon grids, eyebrow pills, and marketing fluff, and adding the interactive 2-question product preview plus two asymmetric editorial proof rows. Satisfies **AC-1, AC-2, AC-3**.
2. **Verify** with `21st check` and `npm.cmd --prefix frontend run build`. Satisfies **AC-4**.
