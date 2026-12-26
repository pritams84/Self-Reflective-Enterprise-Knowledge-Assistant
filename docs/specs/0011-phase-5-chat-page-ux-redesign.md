# 0011. Chat Page Modern UX Redesign

**Date**: 2026-12-27
**Status**: Accepted

## Summary

This spec redesigns the chat page (`ChatPage.tsx`) for maximum clarity, modern looks, and effortless usability. It removes visual clutter from the welcome stage and answer headers, puts the answer and clickable citations front and center, and adds subtle keyboard hints so first time users can start asking questions immediately.

## Context

The current chat page has all core features working (recent chats rail, document scope filter, web fallback toggle, Markdown rendering, and inline citations), but the nested borders on the welcome card and technical telemetry in the top header compete with the actual answer for attention.

## Requirements

**User stories**:
- As a user, I want an airy, modern chat screen where answers and sources are the clearest elements on the page.
- As a user, I want simple, obvious controls so I can ask questions, filter documents, and copy answers with zero friction.

**Acceptance criteria**:
- **AC-1**: The welcome stage uses an open, airy layout (no heavy double border around the illustration) with a clear headline, capability pill, and three clean clickable starter cards.
- **AC-2**: User messages render as clean right aligned pills with subtle accent tint, and assistant answers keep the **Verified** badge and **Copy / Re-ask** actions in a clean header while moving technical telemetry to a subtle footer line.
- **AC-3**: The composer displays a subtle keyboard hint (`Enter to send, Shift+Enter for new line`) beneath the input box.
- **AC-4**: `21st check` passes with `0` errors and `0` warnings, and `tsc -b && vite build` succeeds cleanly.

## Decision

**Chosen option**: Redesign `ChatPage.tsx` in place while keeping `RecentChatsPanel`, `ChatInput`, and `CitationCard` intact.

**Implementation skills**: `design-taste-frontend` (`Leonxlnx/taste-skill`) · `taste-copywriting` (`Leonxlnx/taste-skill`) · `clean` (`bergside/awesome-design-skills`) · `21st` (`21st-dev/skill`)

## Build plan

1. **Redesign welcome stage, message bubbles, answer card hierarchy, and composer hint** in `frontend/src/pages/ChatPage.tsx`. Satisfies **AC-1, AC-2, AC-3**.
2. **Verify** with `21st check` and `npm.cmd --prefix frontend run build`. Satisfies **AC-4**.
