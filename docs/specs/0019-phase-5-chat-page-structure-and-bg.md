# 0019. Chat Page Structure Redesign and Subtle 3D Background

**Date**: 2026-12-27
**Status**: Accepted

## Summary

This spec upgrades the chat workspace (`ChatPage.tsx`) with a calm, theme aware 3D glass background (behind a soft readability veil) and restructures the chat layout into frosted floating cards for the conversation stage, composer, and recent chats rail.

## Context

The landing page now uses clean 3D glass backgrounds and frosted Bento cards. Bringing that same visual cohesion to `/chat` makes the workspace feel unified, modern, and calm while keeping message text and citations 100 percent readable.

## Requirements

**User stories**:
- As a user, I want the chat workspace to share the same modern frosted glass aesthetic and subtle 3D background as the landing page without hurting text legibility.

**Acceptance criteria**:
- **AC-1**: Generate light and dark subtle 3D chat background images (`chat-bg-light.jpg` and `chat-bg-dark.jpg`) with wide open center space and a soft readability veil.
- **AC-2**: Style the welcome stage, answer cards, integrated composer, and collapsible `Recent chats` rail as cohesive frosted glass cards (`bg-surface/85 backdrop-blur-md`).
- **AC-3**: `21st check` passes with `0` errors and `0` warnings, and `tsc -b && vite build` succeeds cleanly.

## Decision

**Chosen option**: Add subtle theme aware chat background images + frosted glass card structure in `ChatPage.tsx` and `RecentChatsPanel.tsx`.

## Build plan

1. **Generate and preview chat background images** (`chat-bg-light.jpg`, `chat-bg-dark.jpg`). Satisfies **AC-1**.
2. **Update `ChatPage.tsx` and `RecentChatsPanel.tsx`** with the subtle background layer and frosted floating structure. Satisfies **AC-2**.
3. **Verify** with `21st check` and `npm.cmd --prefix frontend run build`. Satisfies **AC-3**.
