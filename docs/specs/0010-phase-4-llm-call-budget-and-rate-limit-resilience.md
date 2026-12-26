# 0010. LLM Call Budget and Rate Limit Resilience

**Date**: 2026-12-27
**Status**: Accepted

## Summary

This spec reduces the number of LLM calls and tokens sent per RAG query so free tier cloud providers like Groq stay comfortably under per minute rate limits. It merges faithfulness and answer relevance grading into one combined JSON call, trims grading context length, and keeps automatic 429 retry backoff.

## Context

Each Self RAG and CRAG query currently makes up to five or more back to back LLM calls (query analysis, relevance grading, answer generation, faithfulness grading, answer relevance grading, plus any retries or regenerations). On Groq free tier, bursting that many calls within a few seconds triggers `429 Too Many Requests` errors.

## Requirements

**User stories**:
- As a user, I want my RAG queries to complete reliably on Groq free tier without hitting `429 Too Many Requests` bursts.
- As a developer, I want fewer LLM calls and lower token usage per query while keeping Self RAG verification accuracy intact.

**Acceptance criteria**:
- **AC-1**: Faithfulness grading and answer relevance grading run in **one combined LLM call** returning JSON (`faithfulness` and `answer_relevance`), cutting post generation verification calls by 50 percent.
- **AC-2**: `ollama_client.py` retries HTTP `429` responses with exponential backoff (respecting `Retry-After` up to 12 seconds, max 3 retries).
- **AC-3**: Existing Phase 4 `pytest` tests (`backend/tests/test_phase4.py`) continue to pass with zero regressions.
- **AC-4**: `.env` sets `MAX_RETRIEVAL_RETRIES=1` and `MAX_REGENERATION_RETRIES=0`, capping worst case LLM calls per query at 4.

## Options considered

### Option 1: Merge post generation graders + keep 429 backoff

Combine `grade_faithfulness` and `grade_answer_relevance` into one `verify_answer_combined` node/helper while keeping `429` retry backoff in `ollama_client.py`.

**Pros**:
- Cuts verification LLM calls and prompt tokens in half on every RAG query.
- Zero database or API contract changes.
- Faster end to end latency on both Groq and local Ollama.

**Cons**:
- Requires updating `grade_faithfulness` / `grade_answer` wiring in `backend/app/graph/`.

### Option 2: Only rely on 429 sleep retries

Keep all separate LLM calls and sleep whenever Groq returns `429`.

**Pros**:
- Zero graph changes.

**Cons**:
- Adds 4 to 12 seconds of artificial wait time per rate limited query and still wastes daily token quota.

## Decision

**Chosen option**: Option 1: Merge post generation graders + keep 429 backoff

## Rationale

Combining faithfulness and relevance into one structured JSON call reduces both request count (RPM) and prompt tokens (TPM) on every single query, making Groq free tier fast and reliable without sacrificing verification.

## Build plan

1. **Add `verify_answer_combined` helper** (`backend/app/rag/faithfulness_grader.py`) — Single JSON prompt returning both `faithfulness` (`PASSED` | `FAILED` | `PARTIAL`) and `answer_relevance` (`RELEVANT` | `IRRELEVANT`), with conservative fallback on malformed JSON. Satisfies **AC-1**.
2. **Wire combined verification into LangGraph** (`backend/app/graph/nodes.py`, `backend/app/graph/workflow.py`) — Replace sequential `grade_faithfulness` + `grade_answer` nodes with `verify_answer_node` while keeping `RAGState` fields identical. Satisfies **AC-1**.
3. **Verify** — Run `pytest backend/tests/test_phase4.py -c backend/pytest.ini -v` and test a live RAG query on Groq. Satisfies **AC-2, AC-3**.
