# 0006. Phase 6 evaluation suite, golden dataset, and 5 way benchmark

**Date**: 2026-12-26
**Status**: Accepted

## Summary

This spec defines Phase 6 of the Self Reflective Enterprise Knowledge Assistant: creating a 4 document sample enterprise corpus, a 50+ item golden evaluation dataset across 5 query categories, retrieval and faithfulness evaluation scripts, and a 5 way ablation benchmark comparing Traditional RAG, Advanced RAG, CRAG, Self RAG, and Combined Self RAG + CRAG against the release gates in `context/accuracy.md`.

## Context

Phases 0 to 4 implemented authentication, RBAC, document ingestion, hybrid search + reranking, LangGraph Self RAG + CRAG orchestration, and DuckDuckGo web search fallback. Before declaring v1.0 complete, the system needs reproducible, automated evaluation scripts and a golden dataset to measure retrieval quality, faithfulness, abstention accuracy, permission isolation, and latency across all 5 architectural variants.

## Requirements

**User stories**:
- As an engineer, I want a curated 50+ item dataset and sample enterprise corpus so that retrieval and generation quality can be measured reproducibly offline.
- As an operator, I want retrieval metrics, faithfulness/abstention checks, and a 5 way ablation benchmark so that I can verify release gates before shipping.

**Acceptance criteria**:
- **AC-1**: `evaluation/corpus/` contains 4 realistic enterprise documents (`HR_Policy.txt`, `IT_Security_SOP.txt`, `Engineering_Onboarding.txt`, and `Executive_Private_Notes.txt` for RBAC isolation), and `evaluation/test_dataset.json` contains at least 50 labeled items covering all 5 categories (`direct_factoid`, `multi_chunk`, `ambiguous`, `unanswerable`, `permission_restricted`).
- **AC-2**: `evaluation/evaluate_retrieval.py` computes `Precision@5`, `Recall@10`, `MRR`, and `NDCG@5` against expected documents and reports whether targets are met.
- **AC-3**: `evaluation/evaluate_faithfulness.py` computes `Faithfulness`, `Answer Relevancy`, `Abstention Accuracy`, `False Abstention Rate`, `Hallucination Rate`, and permission leak count using host Ollama (`qwen2.5:3b`) with explicit disclosure of local judge usage.
- **AC-4**: `evaluation/benchmark.py` runs the 5 way ablation matrix (`Traditional RAG`, `Advanced RAG`, `CRAG`, `Self-RAG`, `Combined Self-RAG + CRAG`) and outputs a comparison report of accuracy, retry counts, and latency.
- **AC-5**: Unit tests in `backend/tests/test_phase6_eval.py` verify the metric math (`Precision@K`, `Recall@K`, `MRR`, `NDCG@K`, release gate checks) deterministically without requiring slow live LLM runs during CI.

## Options considered

### Option 1: Lightweight Python evaluator using host Ollama qwen2.5:3b and bundled sample corpus

Compute retrieval metrics in pure Python, evaluate faithfulness/relevancy with structured JSON prompts to host Ollama (`qwen2.5:3b`), and bundle 4 sample enterprise docs in `evaluation/corpus/`.

**Pros**:
- Zero extra pip dependencies (`ragas` / `openai` not needed) and 100% offline execution.
- Runs immediately out of the box without waiting for external PDFs.

**Cons**:
- Uses `qwen2.5:3b` as local judge (self grading bias must be disclosed in benchmark output per `accuracy.md`).

### Option 2: Install ragas package and wait for user PDFs

Add `ragas` and require external OpenAI/hosted judge keys and user supplied PDFs.

**Pros**:
- Uses an external stronger judge model.

**Cons**:
- Requires paid API keys and blocks immediate offline benchmarking.

## Decision

**Chosen option**: Option 1: Lightweight Python evaluator using host Ollama qwen2.5:3b and bundled sample corpus

We will implement Phase 6 using pure Python metric calculators, host Ollama (`qwen2.5:3b`) for structured faithfulness/relevancy scoring (with local judge disclosure), 4 sample enterprise documents in `evaluation/corpus/`, and a 50+ item `evaluation/test_dataset.json`.

## Rationale

Option 1 keeps the evaluation suite 100% free, offline, and immediately runnable on your local setup while matching every metric and release gate defined in `context/accuracy.md`.

## Feature design

**API / CLI surface**:
- `python evaluation/evaluate_retrieval.py`: ingests `evaluation/corpus/` (if not already indexed) and evaluates `Precision@5`, `Recall@10`, `MRR`, `NDCG@5`.
- `python evaluation/evaluate_faithfulness.py`: evaluates `Faithfulness`, `Answer Relevancy`, `Abstention Accuracy`, `False Abstention Rate`, `Hallucination Rate`, and permission leak count.
- `python evaluation/benchmark.py`: runs all 5 ablation modes and prints a Markdown summary table.

**Key invariants**:
- Permission restricted test items (`permission_restricted`) must have `0` leaked chunks/answers; any leak fails the release gate immediately.
- Evaluation scripts never alter production user data; they create/use dedicated test evaluation users.

**Critical test scenarios**:
- Metric math verification: unit tests verify `Precision@K`, `Recall@K`, `MRR`, `NDCG@K`, and release gate pass/fail logic, verifies **AC-2**, **AC-5**.
- Dataset & corpus validation: pytest confirms `evaluation/test_dataset.json` has `>= 50` items covering all 5 required categories and valid schema fields, verifies **AC-1**.
- Benchmark modes: unit test verifies all 5 ablation mode names are supported by `benchmark.py`, verifies **AC-3**, **AC-4**.

## Build plan

1. **Sample Corpus & Golden Dataset (`evaluation/corpus/`, `evaluation/test_dataset.json`)**: Create the 4 sample enterprise documents and 52 item golden dataset across all 5 categories (satisfies **AC-1**).
2. **Retrieval & Faithfulness Evaluators (`evaluation/evaluate_retrieval.py`, `evaluation/evaluate_faithfulness.py`)**: Implement metric calculators, corpus seeding helper, Ollama judge, and release gate checker (satisfies **AC-2**, **AC-3**).
3. **5 Way Ablation Benchmark (`evaluation/benchmark.py`)**: Implement all 5 RAG configurations and summary table output (satisfies **AC-4**).
4. **Phase 6 Pytest Suite (`backend/tests/test_phase6_eval.py`)**: Verify dataset schema/size, metric math, and release gate logic (satisfies **AC-5**).

## Consequences

- No new Python packages are required in `backend/requirements.txt`.
- Running full live `benchmark.py` on CPU `qwen2.5:3b` across 52 items × 5 modes is intended for on demand local benchmarking rather than fast PR CI.

## Follow-up

- Confirm this spec, then run `/develop 0006-phase-6-evaluation-and-benchmarks.md` to implement Phase 6.
