# Accuracy, Reliability & Evaluation Framework
## Self-Reflective Enterprise Knowledge Assistant

**Version:** 1.0  
**Evaluation Stack:** RAGAS, Custom LangGraph Workflow Metrics, LangSmith  
**Aligned With:** `objective.md`, `trd.md`, `low-level-system-design.md`, `schema.md`, `constraint.md`

---

## 1. Purpose

This document defines **how to measure, benchmark, and verify how reliable and accurate** the Self-Reflective Enterprise Knowledge Assistant is. Because RAG systems can fail silently (poor retrieval, subtle hallucinations, or over-abstention), reliability is evaluated across four independent dimensions:

1. **Retrieval Accuracy** (Did we find the right evidence?)
2. **Generation & Grounding Accuracy** (Is the answer faithful to the evidence?)
3. **Self-Reflective Workflow Reliability** (Do Self-RAG and CRAG actually improve outcomes?)
4. **Operational Reliability** (Latency, token cost, and bounded retries)

---

## 2. Evaluation Metrics & Target Thresholds

### 2.1 Retrieval Quality Metrics

Evaluated at `RETRIEVAL_TOP_K = 10` (hybrid search) and `RERANK_TOP_K = 5` (cross-encoder reranker):

| Metric | Definition | Target Threshold |
|---|---|---|
| **Precision@K** | Fraction of top-K retrieved chunks that are relevant | $\ge 0.75$ (at $K=5$) |
| **Recall@K** | Fraction of all relevant chunks in the corpus retrieved in top-K | $\ge 0.85$ (at $K=10$) |
| **MRR** (Mean Reciprocal Rank) | Average reciprocal rank of the first relevant chunk | $\ge 0.80$ |
| **NDCG@K** | Ranking quality accounting for graded relevance and position | $\ge 0.80$ (at $K=5$) |

### 2.2 Generation & Grounding Metrics (RAGAS)

| Metric | Purpose | Target Threshold |
|---|---|---|
| **Faithfulness** | Fraction of claims in the answer supported by retrieved context (anti-hallucination) | $\ge 0.90$ |
| **Answer Relevancy** | How directly and completely the answer addresses the user's query | $\ge 0.85$ |
| **Context Precision** | Signal-to-noise ratio of the reranked chunks passed to the generator | $\ge 0.80$ |
| **Context Recall** | Whether retrieved context contains all facts needed for the ground-truth answer | $\ge 0.85$ |

### 2.3 Self-RAG & CRAG Workflow Reliability Metrics

| Metric | Definition | Target Threshold |
|---|---|---|
| **Retrieval Decision Accuracy** | % of queries where the router correctly decides whether retrieval is needed | $\ge 0.90$ |
| **CRAG Correction Success Rate** | % of initially failed retrievals that succeed after query rewriting + re-retrieval | $\ge 0.70$ |
| **Regeneration Success Rate** | % of initially unfaithful answers that pass verification after regeneration | $\ge 0.75$ |
| **Abstention Accuracy** | % of unanswerable queries where the system correctly abstains (and doesn't hallucinate) | $\ge 0.95$ |
| **False Abstention Rate** | % of answerable queries where the system wrongly abstains | $\le 0.05$ |
| **Citation Accuracy** | % of citations whose `document_id` and `page_number` actually contain the cited claim | $\ge 0.95$ |
| **Hallucination Rate** | % of final answers containing at least one unsupported factual claim | $\le 0.05$ |

### 2.4 Operational Efficiency Metrics

| Metric | Purpose | Target |
|---|---|---|
| **Average Retrieval Retry Count** | Mean CRAG retries per query (max `2`) | $\le 0.5$ |
| **Average Regeneration Count** | Mean regeneration loops per query (max `2`) | $\le 0.3$ |
| **P95 End-to-End Latency** | 95th percentile response time (hosted/GPU baseline; CPU-only `qwen2.5:3b` targets `< 30s`) | $< 10\text{s}$ |
| **Tokens per Query** | Total LLM tokens consumed (routing + grading + generation) | Tracked per workflow variant |

> **3B Structured Output & Call Budget:** All `qwen2.5:3b` routing and grading calls must use Ollama `format: "json"` with Pydantic schema validation and a safe fallback on parse failure. Relevance grading is **batched** into a single LLM call over the top-5 reranked chunks (keeping total LLM calls per query bounded to $\le 8$ worst-case instead of 40+).
> **RAGAS Judge Bias:** When evaluating locally without a hosted judge API, `qwen2.5:3b` acts as the RAGAS judge; any self-grading bias must be disclosed in benchmark reports (prefer a separate stronger judge model for final release gates).

---

## 3. Golden Evaluation Dataset (`evaluation/test_dataset.json`)

Reliability must be measured against a curated, version-controlled dataset (**minimum 50 items** for v1.0) covering **5 distinct query categories**:

| Category | Share of Dataset | What It Tests |
|---|---|---|
| **1. Direct Factoid** | ~30% | Exact lookup from a single policy/SOP section |
| **2. Multi-Chunk / Synthesis** | ~25% | Combining facts across multiple pages or documents |
| **3. Ambiguous / Poorly Phrased** | ~20% | Triggers **CRAG** query rewriting and hybrid BM25+Vector recovery |
| **4. Unanswerable / Out-of-Scope** | ~15% | Tests **abstention accuracy** (must not hallucinate) |
| **5. Permission-Restricted** | ~10% | Verifies unauthorized documents are never retrieved or cited |

Each test item in `evaluation/test_dataset.json` should follow this schema:

```json
{
  "id": "eval_001",
  "category": "direct_factoid",
  "user_id": "user_employee_1",
  "user_role": "employee",
  "query": "How many annual leaves do full-time employees receive?",
  "should_retrieve": true,
  "expected_answer": "Full-time employees receive 24 annual leaves per year.",
  "expected_document_ids": ["doc_hr_policy"],
  "expected_pages": [4],
  "should_abstain": false
}
```

---

## 4. Benchmark Ablation Matrix

Per `trd.md`, run the exact same `test_dataset.json` across five configurations to quantify the reliability gain of each architectural layer:

| Configuration | Description | Purpose |
|---|---|---|
| **1. Traditional RAG** | Vector search only → direct LLM generation | Baseline |
| **2. Advanced RAG** | Hybrid search (Vector + BM25) + BGE Reranker → generation | Measures retrieval + reranking lift |
| **3. CRAG** | Advanced RAG + Relevance Grader + Query Rewriter | Measures recovery from poor retrieval |
| **4. Self-RAG** | Advanced RAG + Adaptive Router + Faithfulness Grader + Regeneration | Measures hallucination reduction & abstention |
| **5. Combined (Self-RAG + CRAG)** | Full LangGraph workflow | Production target; must outperform all simpler variants on Faithfulness & Abstention without unacceptable latency |

---

## 5. Evaluation Scripts & Execution

Planned scripts under `evaluation/`:
- `evaluation/evaluate_retrieval.py`: Computes `Precision@K`, `Recall@K`, `MRR`, and `NDCG@K` against `expected_document_ids` and `expected_pages`.
- `evaluation/evaluate_faithfulness.py`: Runs **RAGAS** (`faithfulness`, `answer_relevancy`, `context_precision`, `context_recall`) plus abstention & citation checks.
- `evaluation/benchmark.py`: Executes all 5 ablation configurations and outputs a comparison report (accuracy vs. latency vs. token cost).

---

## 6. Production Reliability Monitoring & Release Gates

1. **Pre-Release Reliability Gate:**
   - A release candidate is **blocked** if:
     - `Faithfulness < 0.90` or `Hallucination Rate > 0.05`
     - `Answer Relevancy < 0.85` or `Context Precision < 0.80` or `Context Recall < 0.85`
     - `Abstention Accuracy < 0.95` or `False Abstention Rate > 0.05`
     - `Precision@5 < 0.75` or `Recall@10 < 0.85`
     - Any permission-restricted test item leaks unauthorized content (`0` tolerance)
2. **Continuous Production Observability:**
   - Every query logs `retrieval_logs` and `evaluation_logs` (`faithfulness_result`, `relevance_result`, `evaluation_details`) in PostgreSQL, linked by `trace_id`.
   - **LangSmith** traces capture node-by-node latency, retry counts, and prompt/response pairs for root-cause debugging whenever a user flags a low-quality answer.
