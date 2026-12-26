# 0005. Phase 4 Self RAG and CRAG LangGraph workflow

**Date**: 2026-12-26
**Status**: Accepted

## Summary

This spec defines Phase 4 of the Self Reflective Enterprise Knowledge Assistant: upgrading the Phase 3 baseline RAG pipeline into a LangGraph `StateGraph` workflow combining Self RAG (adaptive retrieval routing, faithfulness verification, bounded regeneration, abstention) and Corrective RAG (batched relevance grading and bounded query rewriting). It also adds `evaluation_logs` persistence and `GET /api/v1/query/{query_id}/evaluation`.

## Context

Phase 3 delivered hybrid retrieval (Qdrant + PostgreSQL `tsvector` + RRF + `BAAI/bge-reranker-base`) and grounded `qwen2.5:3b` generation. However, baseline RAG always retrieves even for non document queries, cannot recover when initial retrieval is poor, and does not verify whether generated answers are faithful to retrieved evidence. Phase 4 adds those self reflective and corrective loops with strict retry bounds.

## Requirements

**User stories**:
- As an authenticated user, I want poor initial retrievals to automatically trigger query rewriting and re retrieval, and unsupported draft answers to be regenerated or abstained on so that hallucinations are minimized.
- As an engineer or operator, I want every query's verification scores, retry counts, and rewritten query persisted and inspectable via `/api/v1/query/{query_id}/evaluation`.

**Acceptance criteria**:
- **AC-1**: `graph/` implements `RAGState`, `nodes.py`, `edges.py`, and `workflow.py` using `langgraph.graph.StateGraph`, preserving the invariant that `direct_answer` (when `retrieval_required == False`) bypasses `grade_faithfulness` and routes directly to `final_response`.
- **AC-2**: `relevance_grader.py` performs batched JSON grading over the top `RERANK_TOP_K = 5` chunks, returning `"RELEVANT"`, `"PARTIAL"` (proceeds with the relevant subset), or `"IRRELEVANT"` (routes to CRAG `rewrite_query` up to `MAX_RETRIEVAL_RETRIES = 2`, then `abstain`).
- **AC-3**: `faithfulness_grader.py` (`"PASSED"` | `"FAILED"`) and `answer_grader.py` (`"RELEVANT"` | `"IRRELEVANT"`) verify the generated answer; failures route to `regenerate_answer` (incrementing `regeneration_count` up to `MAX_REGENERATION_RETRIES = 2`) and then `abstain` if still failing.
- **AC-4**: All `qwen2.5:3b` grading/routing calls use Ollama `format: "json"` with Pydantic validation and a safe conservative fallback on malformed JSON (default `retrieval_required = True`; treat unparseable grader JSON as `FAILED` / `IRRELEVANT`).
- **AC-5**: `POST /api/v1/query` executes the LangGraph workflow, persists `queries.rewritten_query`, `query_results` (`verification_status`, `retrieval_retry_count`, `regeneration_count`), per attempt `retrieval_logs`, and `evaluation_logs` linked by `trace_id`, and `GET /api/v1/query/{query_id}/evaluation` returns the persisted evaluation metrics (`403` for other users, `404` if missing).

## Options considered

### Option 1: langgraph StateGraph with batched grading and safe conservative JSON fallbacks

Use `langgraph.graph.StateGraph`, Ollama `format: "json"`, batched top 5 relevance grading, and conservative fallbacks on parse failure.

**Pros**:
- Matches `architecture.md` and `low-level-system-design.md` directly.
- Keeps worst case LLM calls bounded ($\le 8$ per query) for `qwen2.5:3b`.
- Never silently passes unverified claims on malformed JSON.

**Cons**:
- Adds `langgraph` to `backend/requirements.txt`.

### Option 2: Custom Python loop without langgraph

Implement the state machine as a plain Python `while` loop.

**Pros**:
- Zero extra dependency.

**Cons**:
- Diverges from `architecture.md` and loses LangGraph state/edge structure for Phase 6 ablation and LangSmith tracing.

## Decision

**Chosen option**: Option 1: langgraph StateGraph with batched grading and safe conservative JSON fallbacks

We will implement Phase 4 using `langgraph` `StateGraph` on `POST /api/v1/query` (with an internal mode/config parameter so Phase 6 ablation benchmarks can run all 5 configurations), batched relevance grading, conservative JSON fallbacks, and `GET /api/v1/query/{query_id}/evaluation`.

## Rationale

Option 1 keeps the implementation aligned with the documented LangGraph architecture while protecting the 3B local model (`qwen2.5:3b`) from excessive sequential calls and malformed JSON edge cases.

## Feature design

**Data model sketch**:
- Uses existing Phase 1 tables (`queries`, `query_results`, `retrieval_logs`, `evaluation_logs`) with no schema migration required.

**API surface**:
| Endpoint | Method | Key inputs | Key outputs | Auth | Key errors |
|---|---|---|---|---|---|
| `/api/v1/query` | POST | `query`, `document_ids`, `include_sources` | `query_id`, `status`, `answer`, `sources`, `verification`, `execution` | bearer | `403`, `404`, `409`, `422`, `429`, `503` |
| `/api/v1/query/{query_id}/evaluation` | GET | `query_id` | `retrieval_quality`, `faithfulness`, `answer_relevance`, `retrieval_retry_count`, `regeneration_count` | bearer | `403`, `404` |

**Value sourcing**:
| Action | Value produced / displayed | Source |
|---|---|---|
| Query | `verification.faithfulness`, `verification.answer_relevance` | `faithfulness_grader.py`, `answer_grader.py` (or `"ABSTAINED"` / `"SKIPPED"` for direct answer) |
| Query | `execution.retrieval_retries`, `execution.regeneration_count` | `RAGState.retrieval_retry_count`, `RAGState.regeneration_count` |
| Evaluation | `retrieval_quality`, `faithfulness`, `answer_relevance` | `evaluation_logs` and `retrieval_logs` rows for `query_id` |

**Key invariants**:
- `retrieval_retry_count <= MAX_RETRIEVAL_RETRIES` (`2`) and `regeneration_count <= MAX_REGENERATION_RETRIES` (`2`).
- `direct_answer` never calls `grade_faithfulness`.
- Empty `authorized_document_ids` still short circuits before running the graph.

**Security model**:
- `authorized_document_ids` is resolved once from the authenticated user before graph execution and cannot be overridden by the LLM or query rewriter.
- `GET /api/v1/query/{query_id}/evaluation` enforces `q_row.user_id == current_user.id` (`403` otherwise).

**Configuration required**:
- `MAX_RETRIEVAL_RETRIES`, `MAX_REGENERATION_RETRIES`.

**Critical test scenarios**:
- Direct answer path: `retrieval_required=False` routes to `direct_answer` → `final_response`, bypassing `grade_faithfulness`, verifies **AC-1**.
- CRAG recovery: initial `IRRELEVANT` retrieval triggers `rewrite_query` → second retrieval succeeds (`RELEVANT`) → grounded answer, verifies **AC-2**.
- Bounded regeneration & abstention: `FAILED` faithfulness triggers `regenerate_answer` twice (`regeneration_count == 2`) then routes to `abstain`, verifies **AC-3**.
- Malformed JSON fallback & evaluation endpoint: unparseable grader JSON triggers conservative fallback, and `GET /query/{id}/evaluation` returns metrics for owner (`200`) and `403` for other users, verifies **AC-4**, **AC-5**.

## Build plan

1. **Dependencies & Config (`requirements.txt`, `core/config.py`)**: Install `langgraph` and add `max_retrieval_retries=2`, `max_regeneration_retries=2` (satisfies **AC-1**, **AC-2**, **AC-3**).
2. **RAG Intelligence & Graders (`rag/`)**: Implement `ollama_client.py` (shared JSON/text helper with conservative fallback), `query_analyzer.py`, `relevance_grader.py`, `query_rewriter.py`, `faithfulness_grader.py`, `answer_grader.py`, and `regenerate` support in `answer_generator.py` (satisfies **AC-2**, **AC-3**, **AC-4**).
3. **LangGraph Workflow & Service Integration (`graph/`, `services/query_service.py`, `api/routes/query.py`)**: Implement `state.py`, `nodes.py`, `edges.py`, `workflow.py`, wire `POST /api/v1/query` + `evaluation_logs` persistence, and add `GET /api/v1/query/{query_id}/evaluation` (satisfies **AC-1**, **AC-5**).
4. **Phase 4 Pytest Suite (`tests/test_phase4.py`)**: Test direct answer bypass, CRAG retry recovery, bounded regeneration to abstention, malformed JSON fallback, and `/evaluation` RBAC (satisfies **AC-1** to **AC-5**).

## Consequences

- `backend/requirements.txt` will add `langgraph`.
- `POST /api/v1/query` response now includes `verification` alongside `sources` and `execution`.

## Follow-up

- Confirm this spec, then run `/develop 0005-phase-4-self-rag-crag-langgraph.md` to implement Phase 4.
