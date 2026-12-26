# 0008. Login and Register Page Visual Upgrade

**Date**: 2026-12-27
**Status**: Accepted

## Summary

This spec defines a modern, stylish visual upgrade for the login and register pages (`LoginPage.tsx` and `RegisterPage.tsx`). It pairs our existing theme aware Nano Banana hero artwork with a floating layered auth card, a top corner light and dark theme toggle, subtle glass feature badges on the showcase panel, and crisp form controls. Zero backend changes are required.

## Context

The current login and register pages use a basic two column split layout, but the right side form card and left side hero panel look plain compared to the upgraded floating card aesthetic in the chat workspace. Users also cannot switch between light and dark mode on the login screen before signing in.

Upgrading both auth pages together keeps the entry experience consistent, modern, and aligned with the rest of the application.

## Requirements

**User stories**:
- As a user, I want a stylish, modern login and register experience that matches the elevated visual quality of the chat workspace.
- As a user, I want to toggle between light and dark mode directly on the login screen so that I can preview or pick my preferred theme before signing in.
- As a user, I want clear inline error messages with a copyable trace ID if authentication fails.

**Acceptance criteria**:
- **AC-1**: Both `LoginPage` and `RegisterPage` render a balanced two column desktop layout with a full height visual showcase panel on the left (using `auth-hero-light.jpg` and `auth-hero-dark.jpg`) and a lifted floating form card (`shadow-card`) on the right.
- **AC-2**: A top right theme toggle button (`Sun` / `Moon`) lets users switch light and dark mode directly on `/login` and `/register`, persisting to `localStorage`.
- **AC-3**: The left showcase panel displays a subtle translucent glass overlay card at the bottom with the product headline ("Grounded answers you can verify.") and three crisp capability pills (RBAC pre filtering, Self RAG verification, CRAG web fallback).
- **AC-4**: Form inputs include leading icons (`Mail`, `Lock`, `User`), password show or hide toggle, accessible `focus-visible` rings, and a clear submit button with loading state.
- **AC-5**: Error banners display the backend message and a copyable `trace_id` button when present.
- **AC-6**: Both pages pass `21st check` with zero errors or warnings and `tsc -b && vite build` succeeds cleanly.

## Options considered

### Option 1: Upgrade `LoginPage.tsx` and `RegisterPage.tsx` in place

Keep the existing auth routes and `AuthContext` logic untouched, and upgrade the visual layout, layered hero overlay, theme toggle, and form styling in place.

**Pros**:
- Zero backend or routing risk.
- Fast to implement and verify.
- Reuses existing Nano Banana hero artwork (`auth-hero-light.jpg`, `auth-hero-dark.jpg`, `brand-mark.jpg`).

**Cons**:
- Shares a small amount of layout markup between `LoginPage` and `RegisterPage` unless extracted into a shared `AuthLayout` wrapper.

### Option 2: Extract a shared `AuthLayout` component and upgrade both pages

Create `frontend/src/components/AuthLayout.tsx` to hold the split showcase panel, floating card container, and theme toggle, then keep `LoginPage` and `RegisterPage` focused purely on their form fields and submit handlers.

**Pros**:
- Eliminates duplicate layout code between login and register.
- Guarantees identical spacing, theme behavior, and responsive layout on both screens.

**Cons**:
- Adds one small component file.

## Decision

**Chosen option**: Option 2: Extract a shared `AuthLayout` component and upgrade both pages

We will create a clean `AuthLayout.tsx` wrapper for the split showcase panel, glass capability overlay, theme toggle, and floating card container, and update `LoginPage.tsx` and `RegisterPage.tsx` to use it.

**Implementation skills**: `design-taste-frontend` (`Leonxlnx/taste-skill`, `.agents/skills/design-taste-frontend/`) · `taste-copywriting` (`Leonxlnx/taste-skill`, `.agents/skills/taste-copywriting/`) · `clean` (`bergside/awesome-design-skills`, `.agents/skills/clean/`) · `21st` (`21st-dev/skill`, `.agents/skills/21st/`)

## Rationale

Extracting `AuthLayout` avoids duplicating the split panel, theme toggle, and hero overlay across two pages, while keeping `AuthContext`, JWT storage, and FastAPI `/api/v1/auth/*` endpoints completely unchanged.

## Feature design

**API surface**: No changes (`POST /api/v1/auth/login`, `POST /api/v1/auth/register`, `GET /api/v1/auth/me`).

**Value sourcing**:
| Action | Value produced or displayed | Source |
|---|---|---|
| Theme toggle on auth pages | Light or dark class on `<html>` | `localStorage.getItem("theme")` with `prefers-color-scheme` fallback |
| Error banner and trace ID | Auth error message and `trace_id` | `ApiClientError` from `frontend/src/api/client.ts` |

## Build plan

1. **Create `AuthLayout.tsx`** (`frontend/src/components/AuthLayout.tsx`) — Split desktop layout, Nano Banana hero artwork, subtle translucent glass bottom overlay with three capability pills, top right theme toggle, and floating form card container. Satisfies **AC-1, AC-2, AC-3**.
2. **Upgrade `LoginPage.tsx` and `RegisterPage.tsx`** — Use `AuthLayout`, add leading input icons, password visibility toggle, and copyable `trace_id` error banner. Satisfies **AC-4, AC-5**.
3. **Verify** — Run `21st check` on all three files (`0` errors, `0` warnings) and `npm.cmd --prefix frontend run build`. Satisfies **AC-6**.

## Critical test scenarios

- **AC-1 & AC-2**: Open `/login`, toggle light and dark mode, refresh the page, and confirm the chosen theme persists and both hero images render cleanly.
- **AC-3 & AC-4**: Verify keyboard tab order, visible focus rings, password show or hide toggle, and mobile responsive stacking.
- **AC-5 & AC-6**: Submit invalid credentials, confirm error message + `trace_id` display cleanly, and verify `21st check` + `vite build` pass.
