# 0009. Chat Page Modern Visual Polish

**Date**: 2026-12-27
**Status**: Accepted

## Summary

This spec defines a focused visual and interactive polish for the chat page (`ChatPage.tsx`) so it feels like a modern, flagship enterprise AI workspace. It adds a richer welcome stage with categorized starter cards, an assistant brand avatar on answers, a floating scroll to bottom button, a one click re-ask action, and subtle hover lift on source cards. Zero backend changes are required.

## Context

Spec `0007` added the floating sidebar, integrated composer, inline clickable citations, and recent chats rail. While functional, the welcome stage, loading state, and answer card actions can feel even more refined, responsive, and visually engaging without adding clutter or breaking light and dark mode consistency.

## Requirements

**User stories**:
- As a user, I want an inviting, modern welcome stage on `/chat` with clear starter prompts so that I know what to ask right away.
- As a user, I want a clear visual identity on assistant replies, a quick re-ask button, and a scroll to bottom control so that long conversations feel effortless.

**Acceptance criteria**:
- **AC-1**: The empty welcome stage displays `empty-chat-kb.jpg` inside a subtle layered frame, a crisp capability pill, and three categorized starter prompt cards with distinct icons and subtle hover lift.
- **AC-2**: Assistant answer cards display the `brand-mark.jpg` icon in the header alongside the verification badge, telemetry pill, **Re-ask** button, and **Copy** button.
- **AC-3**: A floating **Scroll to bottom** button appears automatically when the user scrolls up in the conversation and smoothly scrolls back to the latest message when clicked.
- **AC-4**: Source citation cards (`CitationCard.tsx`) gain a subtle hover lift (`hover:-translate-y-0.5`) while preserving `focus-visible` accessibility and `21st check` compliance (`0` errors, `0` warnings).
- **AC-5**: `tsc -b && vite build` succeeds cleanly.

## Options considered

### Option 1: Targeted visual polish in `ChatPage.tsx` and `CitationCard.tsx`

Enhance the welcome stage, answer card header actions, scroll to bottom button, and citation card hover polish directly inside `ChatPage.tsx` and `CitationCard.tsx`.

**Pros**:
- Fast, low risk, zero backend or API changes.
- Keeps all existing `0007` features (inline `[1]` citations, `RecentChatsPanel`, `ChatInput`).

**Cons**:
- Adds a small scroll listener in `ChatPage.tsx`.

## Decision

**Chosen option**: Option 1: Targeted visual polish in `ChatPage.tsx` and `CitationCard.tsx`

**Implementation skills**: `design-taste-frontend` (`Leonxlnx/taste-skill`, `.agents/skills/design-taste-frontend/`) · `taste-copywriting` (`Leonxlnx/taste-skill`, `.agents/skills/taste-copywriting/`) · `agentic` (`bergside/awesome-design-skills`, `.agents/skills/agentic/`) · `clean` (`bergside/awesome-design-skills`, `.agents/skills/clean/`) · `21st` (`21st-dev/skill`, `.agents/skills/21st/`)

## Rationale

All core RAG, history, and layout mechanics are already working and verified. A targeted visual polish delivers maximum visual impact with zero regression risk.

## Build plan

1. **Upgrade welcome stage & answer card actions** (`frontend/src/pages/ChatPage.tsx`) — Add categorized starter cards, `brand-mark.jpg` assistant avatar, **Re-ask** button, and floating **Scroll to bottom** button. Satisfies **AC-1, AC-2, AC-3**.
2. **Polish `CitationCard.tsx`** — Add subtle hover lift (`motion-safe:hover:-translate-y-0.5`). Satisfies **AC-4**.
3. **Verify** — Run `21st check` and `npm.cmd --prefix frontend run build`. Satisfies **AC-4, AC-5**.
