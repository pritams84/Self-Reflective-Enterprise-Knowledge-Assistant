# 0013. Public Landing Page

**Date**: 2026-12-27
**Status**: Accepted

## Summary

This spec defines a modern, responsive public landing page at `/` for the Enterprise Knowledge Assistant. It speaks in plain, non technical language focused on everyday outcomes: uploading company documents, asking questions in plain English, and getting verified answers with source citations. Zero backend changes are required.

## Context

Currently, visiting `/` redirects straight to `/chat` (and then `/login` if unauthenticated). Adding a dedicated public landing page gives new visitors, reviewers, and stakeholders an immediate overview of the system capabilities, security model, and live workspace entry points.

## Requirements

**User stories**:
- As a visitor, I want a clear, modern landing page at `/` so that I understand what the Enterprise Knowledge Assistant does before signing in.
- As a returning signed in user, I want a direct **Open workspace** button in the header and hero so that I can jump straight into `/chat`.

**Acceptance criteria**:
- **AC-1**: Visiting `/` renders `LandingPage.tsx` with a sticky top navigation bar (`brand-mark.jpg`, section links, light/dark toggle, `Sign in`, and `Get started` or `Open workspace` when authenticated).
- **AC-2**: The hero section presents a clear headline, concise subcopy, primary/secondary CTAs, and a custom Nano Banana hero visual (`frontend/public/images/landing-hero.jpg`).
- **AC-3**: Below the hero, the page includes a simple 3 step user benefits strip (Upload your files, Ask in plain English, Read verified answers with sources), a 6 card **Why teams use it** grid written in plain language (zero AI pipeline jargon), and a clean footer with direct links to `/login` and `/register`.
- **AC-4**: Both light and dark modes work seamlessly, `21st check` passes with `0` errors and `0` warnings, and `tsc -b && vite build` succeeds cleanly.

## Decision

**Chosen option**: Add `LandingPage.tsx` at `/` in `frontend/src/App.tsx` using existing design tokens, `AuthContext` (`isAuthenticated` check), and a new Nano Banana hero image.

**Implementation skills**: `design-taste-frontend` (`Leonxlnx/taste-skill`) · `taste-copywriting` (`Leonxlnx/taste-skill`) · `clean` (`bergside/awesome-design-skills`) · `21st` (`21st-dev/skill`)

## Build plan

1. **Generate Nano Banana hero visual** (`frontend/public/images/landing-hero.jpg`) via `image-generator`. Satisfies **AC-2**.
2. **Create `LandingPage.tsx`** (`frontend/src/pages/LandingPage.tsx`) and wire `/` in `frontend/src/App.tsx`. Satisfies **AC-1, AC-2, AC-3**.
3. **Verify** with `21st check` and `npm.cmd --prefix frontend run build`. Satisfies **AC-4**.
