# Review, context/ (recheck), 2026-12-26

**Reviewed by**: Review subagent (`inherit` model, fresh context; author model unspecified)
**Scope**: 14 files in `context/` (follow-up recheck of [2026-12-26-context.md](file:///c:/Users/Shantanu/OneDrive%20-%20mialotech.com/Desktop/Self-Reflective%20Enterprise%20Knowledge%20Assistant/docs/reviews/2026-12-26-context.md); 7 files updated since first review: `API.md`, `constraint.md`, `deployment.md`, `low-level-system-design.md`, `prd.md`, `schema.md`, `user-flow.md`)
**Verdict**: Blocked

## Summary

The follow-up edits make real progress: `prd.md` and `user-flow.md` are now populated, `schema.md` declares itself canonical, `deployment.md` fixes `QDRANT_COLLECTION=enterprise_documents`, adds `+psycopg`, and documents `host.docker.internal:11434`, `constraint.md` switches chunking to **800 characters** with the 512-token BGE rationale, and `API.md` adds visibility, fail-closed empty scope, prompt-injection delimiters, and permission-route mentions. However, **3 of the 4 prior Blockers and 5 of the 7 prior Majors remain open** (plus 1 downgraded Blocker → Major and 1 downgraded Major → Minor), and several edits only added prose banners/invariants without fixing the contradicting SQL, Python skeletons, or sibling docs right next to them.

**Recheck delta:**
- **Blockers:** `4` → **`3`** (`1` downgraded to Major, `3` still open)
- **Major:** `7` → **`6`** (`1` resolved, `1` downgraded to Minor, `1` incoming from prior Blockers, `5` still open)
- **Minor:** `10` → **`11`** (`1` incoming from chunking downgrade)
- **Nits:** `6` → **`6`** (unchanged)

### Prior Blocker & Major Resolution Tracker

| Prior Finding | Status | Notes |
|---|---|---|
| Blocker: Three conflicting Qdrant collection names | **Partially resolved (→ Major)** | `deployment.md:61` and `user-flow.md:19` now use `enterprise_documents`; `schema.md:14,462` marks it canonical. `architecture.md:475` and `trd.md:208` still say `enterprise_knowledge`. |
| Blocker: Incompatible PostgreSQL schemas & missing `trace_id` | **Open (Blocker)** | `schema.md:14` claims canonical status, but still omits `trace_id` everywhere and omits `visibility` (now required by `API.md:191`); ER `vector_id` mismatch remains (`VARCHAR` vs `UUID UNIQUE`). |
| Blocker: Incomplete RBAC, sharing & security contracts | **Partially resolved (→ Blocker)** | `API.md:190-196` adds `visibility`, fail-closed empty scope, and prompt-injection rule, but introduces a first-user `admin` TOCTOU/hijack gap and an `employees`-only `org` wording bug; permission endpoints lack full contracts and `constraint.md` hardening gaps remain. |
| Blocker: LangGraph workflow bugs, state mismatch & enum casing | **Open (Blocker)** | `low-level-system-design.md:549-582` adds `trace_id`, uppercase comments, and prose invariants, but the graph/node code below directly contradicts them (including `answer_relevance == "passed"` vs `"RELEVANT"`). |
| Major: Empty `prd.md` and `user-flow.md` | **Resolved** | Both files are now populated concise v1.0 specs (`prd.md`, 32 lines; `user-flow.md`, 30 lines). |
| Major: Conflicting REST API contracts & missing routes | **Open (Major)** | `API.md` lacks a canonical banner, `section` and `trace_id` remain missing from success responses, sibling specs still conflict, and `build-plan.md` omits `/status`, `/permissions`, and `/evaluation`. |
| Major: `CHUNK_SIZE=800` tokens exceeds 512-token BGE limit | **Substantially resolved (→ Minor)** | `constraint.md:58`, `build-plan.md:69`, and `user-flow.md:19` now specify **800 characters**. Stale `800 tokens` remains in `low-level-system-design.md:409` and `architecture.md:183`. |
| Major: `qwen2.5:3b` feasibility, structured output, latency & judge | **Open (Major)** | `accuracy.md`, `trd.md:92,324`, `constraint.md:102`, and `deployment.md:40` were not updated. |
| Major: BM25 lifecycle, background durability & dedup ambiguity | **Open (Major)** | No changes to BM25 backend, stuck-`PROCESSING`/`DELETING` recovery, or `409` vs idempotent duplicate upload. |
| Major: Folder layouts, phase plans, Python version & frontend drift | **Open (Major)** | `deployment.md:25` and `prd.md:32` mark React deferred; all other layout, phase, Python (`3.11+` vs `3.12`), `Node.js 20+`, and `pytest` timing conflicts remain. |
| Major: Docker Compose & `.env` configuration gaps | **Partially resolved (→ Major)** | Fixed `+psycopg` (`deployment.md:59`), `QDRANT_COLLECTION` (`line 61`), and `host.docker.internal` comment (`line 66`). Missing Linux `extra_hosts`, `hf_cache` volume, and operational `.env` keys (including new `ADMIN_EMAIL`). |

**Phase 0 readiness:** You can scaffold the repo and bring up `postgres`, `qdrant`, and Ollama once you pick one canonical folder tree, pin Python (`3.12` vs `3.11+`), add Linux `extra_hosts` and `hf_cache`, and finish `.env.example`. **Phase 1+ implementation remains Blocked** until the 3 Blockers below are fixed in the actual SQL, API contracts, and LangGraph code skeletons.

## Blockers

### 🔴 Canonical PostgreSQL schema still lacks `trace_id`, lacks `visibility`, and contradicts its own ER diagram, `context/schema.md:74,138-152,323-409`
**Problem**: Adding the canonical notice at `context/schema.md:14` settled which file is authoritative, but the canonical schema itself still cannot support the contracts around it:
1. **No `trace_id` column anywhere**: `queries` (`schema.md:369-377`), `retrieval_logs` (`schema.md:390-399`), and `evaluation_logs` (`schema.md:402-409`) omit `trace_id`, even though `constraint.md:88`, `deployment.md:117`, `feature.md:88`, `accuracy.md:125`, and `testing.md:79` mandate linking `retrieval_logs` and `evaluation_logs` in PostgreSQL by `trace_id`.
2. **No `visibility` column in `documents`**: `API.md:191` and `user-flow.md:17` now formally define `visibility` as `private` (default) or `org`, yet `documents` (`schema.md:138-152,323-336`) has no `visibility` column (nor a `CHECK` constraint or index for it).
3. **Internal ER vs SQL mismatch**: `schema.md:74` still declares `VARCHAR vector_id`, while `schema.md:207,361` define `vector_id UUID UNIQUE`.
4. **Unannotated duplicate tables**: `trd.md:540-607`, `architecture.md:459-469`, and `low-level-system-design.md:200-290` still present incompatible schemas (e.g., `Admin / Employee`, `VARCHAR vector_id`, `retry_count`, `uploaded_by`, `query_text`, EAV `metric_name`/`metric_value`, missing `document_permissions` in `trd.md`/`architecture.md`) with no note pointing back to `schema.md`.
**Why it matters**: Phase 1 ORM models and the initial Alembic migration cannot implement `API.md`'s `visibility` authorization filter or the required `trace_id` log correlation without altering the canonical schema immediately.
**Suggested fix**: Add `trace_id UUID NOT NULL` (indexed) to `queries` and propagate or join it consistently for `retrieval_logs` and `evaluation_logs`; add `visibility VARCHAR(20) NOT NULL DEFAULT 'private'` with `CHECK (visibility IN ('private', 'org'))` (and index) to `documents`; change `schema.md:74` to `UUID vector_id`; and replace or banner the duplicate table definitions in `trd.md`, `architecture.md`, and `low-level-system-design.md` with links to `schema.md`.

### 🔴 RBAC & permission-management contracts remain incomplete, with a first-user `admin` bootstrap race and `org` role bug, `context/API.md:190-196,322` & `context/user-flow.md:11`
**Problem**: `context/API.md:188-196` resolved fail-closed empty scope (`line 195`) and stated high-level `visibility` and prompt-injection rules, but critical authorization and hardening defects remain—including two introduced by the new wording:
1. **First-user `admin` TOCTOU race / hijack risk (`API.md:190`, `user-flow.md:11`)**: Allowing "the first registered user" to receive `admin` has no transactional locking or constraint (concurrent signups on an empty DB can both become `admin`) and lets any public caller registering before the operator claim `admin`. In addition, `API.md:190` never specifies whether a client-supplied `role` field on `POST /auth/register` is rejected (`422`) or ignored, nor whether `admin` bypasses document-level ACLs for other users' `private` documents.
2. **`org` visibility excludes non-`employee` roles literally (`API.md:191`)**: It defines `org` as *"readable by all authenticated employees"*, which literally leaves out `manager`, `hr`, `developer`, and `admin` roles (`constraint.md:38`).
3. **Permission endpoints lack full API contracts (`API.md:193-194`, `prd.md:21`)**: `POST /documents/{id}/permissions` and `DELETE /documents/{id}/permissions/{user_id}` are only one-line bullets—no request/response schemas, HTTP status codes, or error cases, no `GET /documents/{id}/permissions` list endpoint to inspect existing grants, and missing from `API.md` §10 service mapping, `API.md` §12 checklist, and `build-plan.md` Phase 2.
4. **Missing mixed-ID, lifecycle-state, and role × permission matrix**: `API.md:322` does not state whether unauthorized `document_ids` in `POST /query` fail the whole request with `403` vs filter silently, what `[]` means ("all authorized" vs "none"), or how `PROCESSING`/`FAILED`/`DELETING`/`DELETED` IDs are handled. No matrix specifies whether `WRITE` may delete or share documents, or whether `is_active = false` immediately rejects existing JWTs.
5. **Security hardening gaps persist (`constraint.md:47-50`)**: Password hashing algorithm (Argon2 vs bcrypt), JWT revocation/issuer/audience checks, concrete `MAX_FILE_SIZE_MB`, magic-byte sniffing, UUID storage filenames, DOCX zip-bomb limits, CORS policy, and rate-limit thresholds/backing store remain unspecified. Also, the new prompt-injection delimiter rule (`API.md:196`) is not reflected in `low-level-system-design.md:902-936`.
**Why it matters**: In a RAG system with a `0`-tolerance permission-leak gate (`accuracy.md:123`), ambiguous RBAC rules, uncontracted sharing routes, and an unlocked first-user `admin` bootstrap create direct privilege-escalation and data-leak risks.
**Suggested fix**: Prefer explicit CLI/env-seeded admin bootstrap (`ADMIN_EMAIL` + `ADMIN_PASSWORD`, or serialize first-user creation behind a DB lock for dev only), reject any client-supplied `role` on `/auth/register`, explicitly state whether `admin` bypasses `private` ACLs, change `"authenticated employees"` to `"authenticated users"`, add full request/response/error specs plus `GET /documents/{id}/permissions` (and add them to `API.md` §10/§12 and `build-plan.md`), define a complete role × permission × endpoint matrix including `POST /query` `document_ids` behavior, and add concrete auth/upload/CORS/rate-limit limits to `constraint.md` plus untrusted-context delimiters to the generation and faithfulness prompts.

### 🔴 LangGraph code skeletons directly contradict the new `RAGState` invariants, enum casing, and missing nodes, `context/low-level-system-design.md:549-833,936`
**Problem**: `low-level-system-design.md:549-582` adds `trace_id`, uppercase enum comments, a canonical docstring, and a `Routing Invariants` blockquote, **but the Python code immediately below it still contains the runtime bugs and contradicts its own invariants**:
1. **`direct_answer` bypass still broken (`low-level-system-design.md:741,824`)**: `route_after_query_analysis` still returns `"generate_answer"` when `retrieval_required` is `False`, and `build_rag_graph` still unconditionally executes `graph.add_edge("generate_answer", "grade_faithfulness")` (`line 824`)—directly contradicting invariant #1 (`line 580`) and `user-flow.md:26`. Direct queries still hit `grade_faithfulness` against empty `relevant_documents`, regenerate twice, and abstain.
2. **Broken equality & value mismatch in `route_after_verification` (`lines 568-569,770-774`)**: `RAGState` defines `faithfulness_result` as `"PASSED" | "FAILED"` and `answer_relevance` as `"RELEVANT" | "IRRELEVANT"`, yet `route_after_verification` checks `state["faithfulness_result"] == "passed"` (wrong casing) **and** `state["answer_relevance"] == "passed"` (wrong casing **and** wrong enum value).
3. **`PARTIAL` dropped & casing broken in `grade_documents` / `route_after_grading` (`lines 563,663-676,749-755`)**: `grade_documents` only emits lowercase `"relevant"` / `"irrelevant"`, and `route_after_grading` only accepts lowercase `"relevant"`, contradicting invariant #2 (`line 581`) and `RAGState` (`line 563`). Any uppercase `"RELEVANT"` or `"PARTIAL"` falls through to CRAG rewrite and eventual abstention.
4. **Missing node implementations and prompts**: `regenerate_answer` (`line 832`) still has no node function showing `regeneration_count += 1` (contradicting invariant #3 at `line 582`). `grade_answer` (`line 825`) has no node function and no prompt in §12 (likewise no Abstention prompt, though `trd.md:671` requires one). `retrieval_router` (`line 591`) and `corrective_retrieval` (`line 595`) remain in the node table but absent from `build_rag_graph`.
5. **Remaining state & enum drift**: `analyze_query` (`line 618`) returns `"status": "analyzed"` (not in `RAGState` `"COMPLETED" | "ABSTAINED" | "FAILED"`); faithfulness prompt (`line 936`) outputs `PASS or FAIL` rather than `PASSED`/`FAILED`; `RAGState` still omits `error`/`error_message` and never shows `sources` populated; `build-plan.md:113` still specifies incompatible `GraphState` field names; `API.md:207,343-344,428-429` use lowercase strings without a documented DB-enum ↔ API serialization rule; and `user-flow.md:28` omits `PARTIAL`.
**Why it matters**: Implementing `graph/` from these skeletons produces unreachable direct answers, failed verification comparisons on every query, dropped `PARTIAL` evidence, and unguarded regeneration loops.
**Suggested fix**: Update the actual Python skeletons in `low-level-system-design.md` (not just the prose blockquote) to: (a) add a `direct_answer` node or conditional edge after `generate_answer` bypassing `grade_faithfulness`, (b) use one consistent `StrEnum` casing across prompts, `RAGState`, routing edges, `schema.md`, and `API.md` (fixing `answer_relevance` vs `"passed"` and `"analyzed"`), (c) handle `PARTIAL` explicitly in `grade_documents` and `route_after_grading`, (d) add `regenerate_answer` (incrementing `regeneration_count` with failure feedback) and `grade_answer` node + prompt implementations (plus Abstention prompt), (e) remove or wire `retrieval_router` and `corrective_retrieval`, and (f) align `build-plan.md:113` and `user-flow.md:28` to `RAGState`.

## Major

### 🟠 Leftover `enterprise_knowledge` Qdrant collection and conflicting payload in `architecture.md` and `trd.md`, `context/architecture.md:475-486` & `context/trd.md:208`
**Problem**: `deployment.md:61`, `user-flow.md:19`, `low-level-system-design.md:310`, and canonical `schema.md:455,462` now all agree on `enterprise_documents` with `owner_id` and `section`. However, `architecture.md:475,479-486` and `trd.md:208` were not updated and still specify `enterprise_knowledge` with a conflicting payload (`department`, no `owner_id`/`section`, no supersession notice).
**Why it matters**: Developers consulting `architecture.md` or `trd.md` during ingestion/retrieval setup can still configure the wrong collection or payload index keys.
**Suggested fix**: Update `architecture.md:475-486` and `trd.md:208` to reference `enterprise_documents` / `QDRANT_COLLECTION` and link to `schema.md` §6 as canonical.

### 🟠 Conflicting REST API contracts, missing `section`/`trace_id` in responses, and missing routes in `build-plan.md`, `context/API.md:315-355` & `context/build-plan.md:76-125`
**Problem**: `API.md` does not declare itself canonical (unlike `schema.md:14`), and sibling specs still contradict it:
- `POST /query` request/response payloads diverge across `API.md:315-355` (`{query, document_ids, include_sources}`, `{success, message, data}` envelope, `page_number`, `status: "completed"`, `verification`), `trd.md:632-650` (`{question, top_k}`, unwrapped, `page`, `status: "verified"`, `evaluation` floats), `architecture.md:305-306` (`question`, `status: "verified"`), and `low-level-system-design.md:961,984-1012` (upload `status: "processing"`, unwrapped, `page`).
- `section` is promised in citations by `prd.md`, `feature.md:79`, `constraint.md:79`, and `build-plan.md:97`, yet remains missing from `API.md:335-343`.
- **New mismatch**: `user-flow.md:30` states the query response returns `trace_id`, yet `API.md:327-355` omits `trace_id` from success envelopes (only error envelopes carry it at `API.md:90`).
- `build-plan.md` Phase 2 omits `GET /api/v1/documents/{id}/status`, `POST/DELETE /api/v1/documents/{id}/permissions` (and `GET` list), and Phases 3–4 omit `GET /api/v1/query/{query_id}/evaluation`.
**Why it matters**: API contract tests, OpenAPI schemas, and future React clients cannot satisfy conflicting request/response shapes or unlisted routes.
**Suggested fix**: Declare `API.md` the sole authoritative REST contract, replace/remove duplicate JSON samples in `trd.md`, `architecture.md`, and `low-level-system-design.md`, add `section` to `API.md` citations and `trace_id` to success envelopes (or header + body), and list all missing routes in `build-plan.md`.

### 🟠 `qwen2.5:3b` operational feasibility, structured output, latency budget, and RAGAS judge-model gaps, `context/accuracy.md:34-61` & `context/trd.md:92,324`
**Problem**: Unchanged from the first review:
- Per-chunk grading (`trd.md:324`) combined with retries can trigger **40+ sequential LLM calls**, conflicting with the `< 10s` warm end-to-end target (`accuracy.md:61`, `testing.md:137`, `trd.md:786`).
- No structured-output contract (Ollama `format: "json"` / JSON schema, Pydantic validation, retry/fallback on malformed outputs from a 3B model).
- `accuracy.md` does not name a RAGAS judge LLM separate from `qwen2.5:3b` (risking self-evaluation bias).
- `constraint.md:102`, `deployment.md:40`, and `trd.md:92` still size hardware for a "local 8B model" rather than concurrent `qwen2.5:3b` + `bge-base-en-v1.5` + `bge-reranker-base`.
**Why it matters**: Phase 4 and Phase 6 risk timeouts, fragile parser errors, and untrustworthy evaluation gates.
**Suggested fix**: Batch relevance grading (or threshold `bge-reranker-base` + one batched LLM call), specify strict JSON-schema/Pydantic structured output with fallback behavior, document the worst-case LLM call budget and per-node timeouts, designate the RAGAS judge model separately (or explicitly disclose local-judge bias), and update the hardware baseline to reflect all 3 concurrent local models.

### 🟠 Unspecified BM25 index lifecycle, background ingestion durability, deletion reconciliation, and duplicate-upload contract, `context/build-plan.md:69-81` & `context/schema.md:626-640`
**Problem**: Unchanged from the first review:
- BM25 library/backend (`rank_bm25` vs PostgreSQL FTS `tsvector`/GIN vs Qdrant sparse vectors), persistence, startup rebuild, concurrency locking, and delete-time removal are unspecified.
- FastAPI's in-process background task (`build-plan.md:77`) drops jobs on crash/restart with no stuck-`PROCESSING` or stuck-`DELETING` reconciliation worker (`ingestion_jobs` remains deferred at `schema.md:657`).
- Duplicate-upload response remains ambiguous: `API.md:470` lists `409`, `testing.md:77` says `"rejected/deduplicated"`, and `prd.md:18` says `"handled cleanly"` without picking `409 Conflict` vs idempotent `200`/`202`.
**Why it matters**: A stale BM25 index can return deleted or unauthorized chunks, and dropped background tasks leave documents permanently stuck in `PROCESSING`.
**Suggested fix**: Choose and document the BM25 backend (PostgreSQL `tsvector`/GIN removes dual-index drift and enforces SQL RBAC directly), define startup reconciliation for stuck `PROCESSING`/`DELETING` rows (or add a durable worker queue), and lock one duplicate-upload response (e.g., `409 Conflict` returning the existing `document_id`).

### 🟠 Conflicting folder structures, phase plans, Python versions, deferred frontend drift, and test-timing mismatch, `context/build-plan.md:5,27-30,144`
**Problem**: `deployment.md:25` and `prd.md:32` now mark React deferred, but all remaining structural mismatches are untouched:
- Three incompatible folder layouts (`architecture.md:666-731`, `low-level-system-design.md:114-184`, `build-plan.md:27-30`).
- Four conflicting phase numberings (`feature.md` 3 phases, `build-plan.md` 0–6, `trd.md` 10 phases, `low-level-system-design.md:1219` 12 phases).
- Python version drift: `build-plan.md:5` pins `Python 3.12`; `constraint.md:19,99`, `deployment.md:22,36`, `low-level-system-design.md:96`, and `trd.md:51,96` specify `Python 3.11+`.
- Deferred frontend leftovers: `constraint.md:99,104` still lists `Node.js 20+` and active `Frontend` in Docker Compose; `deployment.md:36,126` still lists `Node.js 20+` and TLS `"in front of frontend and backend"`; `API.md:32` diagrams `React Frontend`; `trd.md:97` and `architecture.md` keep React active.
- `build-plan.md:14` asks to verify each phase with automated tests, while `pytest` setup appears only in Phase 6 (`build-plan.md:144`).
**Why it matters**: Starting Phase 0 with conflicting trees, phase lists, and runtime versions causes structural churn and broken imports.
**Suggested fix**: Declare `build-plan.md` the canonical folder layout and phase roadmap, align `low-level-system-design.md`, pin one Python version (e.g., `3.12`), remove active `Node.js`/`frontend` prerequisites in `constraint.md` and `deployment.md`, and move `pytest` scaffolding into Phase 0–1.

### 🟠 Remaining Docker Compose and `.env` configuration gaps, `context/deployment.md:28,46-98` & `context/build-plan.md:46`
**Problem**: `deployment.md:59` (`postgresql+psycopg://`), `line 61` (`QDRANT_COLLECTION=enterprise_documents`), and `lines 28,66` (`host.docker.internal:11434` comment) are fixed, but four operational gaps remain:
- **Linux `host.docker.internal` gap**: `docker-compose.yml` guidance omits `extra_hosts: ["host.docker.internal:host-gateway"]`, which Linux Docker Engine requires to reach host Ollama.
- **No HuggingFace cache volume**: §5 (`deployment.md:94-96`) mounts no `hf_cache` volume for `BAAI/bge-base-en-v1.5` and `BAAI/bge-reranker-base` (~1.5 GB re-downloaded on container rebuilds).
- **Missing `.env` keys**: `ADMIN_EMAIL` (newly cited in `API.md:190`!), `UPLOAD_DIR`, `MAX_FILE_SIZE_MB`, `ALLOWED_EXTENSIONS`, `CORS_ORIGINS`, `RATE_LIMIT_*`, `RRF_K`, `LLM_TIMEOUT_SECONDS`, `EMBEDDING_DEVICE`, and `HF_HOME` are absent from `deployment.md:46-81`.
- **Sync vs async SQLAlchemy undecided**: `build-plan.md:46` still hedges `"async/sync SQLAlchemy"` (`+psycopg` supports both, so the team still must pick one upfront).
**Why it matters**: Containerized runs on Linux fail to reach Ollama, rebuilds re-download ~1.5 GB of models, and operational settings including admin seeding stay hardcoded or undocumented.
**Suggested fix**: Add `extra_hosts` and a named `hf_cache` volume to `deployment.md`, document all missing `.env` keys (including `ADMIN_EMAIL` / CLI bootstrap args), and commit to sync or async SQLAlchemy in `build-plan.md:46`.

## Minor

### 🟡 Residual `800 tokens` chunking contradictions and missing tokenizer/overflow guard, `context/low-level-system-design.md:409-410` & `context/architecture.md:183-184`
`constraint.md:58`, `build-plan.md:69`, and `user-flow.md:19` now align on **800 characters** / **150 overlap** (~150–200 tokens, safely under BGE's 512-token cap). However, `low-level-system-design.md:409-410` and `architecture.md:183-184` still specify `800 tokens` / `150 tokens`, `trd.md:149` omits the unit, and no doc names the tokenizer for `document_chunks.token_count` or requires a hard 512-token cap for dense text/code/UUIDs or non-English chunks.

### 🟡 Contradictory sample annual-leave figures (`20 days` vs `24 annual leaves`), `context/API.md:332,339,370` vs `context/accuracy.md:85`
Still open: `accuracy.md:85`, `architecture.md:305,485`, and `trd.md:171,351,642` state `"24 annual leaves"`, whereas `API.md:332,339,370`, `schema.md:484`, and `low-level-system-design.md:326,1000,1007,1189,1192` state `"20 days of annual leave"`.

### 🟡 `GET /api/v1/health` HTTP `503` payload undefined, `health.py` omitted, and broken section ref, `context/API.md:440-454` & `context/feature.md:34`
Still open: `API.md` defines only the HTTP `200` body, `low-level-system-design.md:122-127` omits `health.py`, and `feature.md:34` cites `API.md §9` (HTTP Status Codes) instead of `API.md §8`.

### 🟡 `GET /documents/{id}/status` has no persisted `stage` or `progress` storage, `context/API.md:281-282` & `context/schema.md:138-152`
Still open: `stage` and `progress` returned by `/status` have no columns in `documents` (and `ingestion_jobs` is deferred at `schema.md:657`).

### 🟡 Incomplete `GET /query/{id}`, `GET /history`, pagination, and `trace_id` success envelope rules, `context/API.md:70-77,370-405`
Still open: success envelopes omit `trace_id` (newly contradicted by `user-flow.md:30`), `GET /query/{id}` omits `sources`/`verification`/`execution`/`rewritten_query`, and pagination defaults/max/sort/date-range semantics remain undefined.

### 🟡 `RETRIEVAL_TOP_K=10` semantics ambiguous, `context/feature.md:68` & `context/constraint.md:74` vs `context/trd.md:272`
Still open: ambiguous whether `RETRIEVAL_TOP_K=10` applies per retriever (up to 20 fused candidates) or post-fusion.

### 🟡 `accuracy.md` golden dataset schema and release gate gaps, `context/accuracy.md:47,76-88,119-123`
Still open: no minimum dataset size, missing `user_id`/`user_role` and `should_retrieve` fields, and the pre-release gate omits `False Abstention Rate`, retrieval metrics, `Answer Relevancy`, and `Context Precision/Recall`.

### 🟡 Undecided `external web search` fallback scope, `context/architecture.md:281` & `context/low-level-system-design.md:840`
Still open: three docs leave optional approved external search open while the rest of `context/` excludes it. Explicitly declare it out of scope for v1.0.

### 🟡 Test strategy gaps in `testing.md`, `context/testing.md:5,77,125`
Still open: `httpx` + `TestClient` omits `AsyncClient` + `ASGITransport`, direct-answer test hedges `"(if supported)"`, and `security/` lacks explicit tests for unauthorized/`READ`-only `DELETE`, mixed `document_ids`, and `role: "admin"` escalation attempts on `/auth/register`.

### 🟡 Draft preambles, expiring external image links, and stale pointers, `context/architecture.md:1,40,351` & `context/trd.md:1,907` & `context/low-level-system-design.md:1,1265`
Still open: ChatGPT-era preambles, expiring `images.openai.com` / YouTube hotlinks with `utm_source=chatgpt.com`, and `trd.md:907` suggesting a non-existent `system-design.md`.

### 🟡 Ingestion edge cases and `updated_at` maintenance unspecified, `context/schema.md:126,152,320,334`
Still open: no trigger or ORM `onupdate` rule for `updated_at`, and no policy for scanned/image-only PDFs or PDF/TXT `section`-heading extraction heuristics.

## Nits

- ⚪ `context/architecture.md:666` & `context/low-level-system-design.md:117`, repo folder names diverge (`self-reflective-rag/` vs `enterprise-rag-assistant/`).
- ⚪ `context/low-level-system-design.md:53,342,448`, Mermaid blocks omit the `mermaid` language tag.
- ⚪ `context/trd.md:255` & `context/low-level-system-design.md:507`, RRF formulas use broken LaTeX delimiters instead of `$$` / `$`.
- ⚪ `context/objective.md:183,187`, `context/architecture.md:161` & `context/low-level-system-design.md:99`, retain superseded alternatives (`Chroma`, `GPT`, `LangChain document loaders`).
- ⚪ `context/architecture.md:623` & `context/deployment.md:120`, promise Prometheus/Grafana without a `/metrics` endpoint or `prometheus-client` dependency.
- ⚪ `context/build-plan.md:27,32` & `context/API.md:105,118,164`, unpinned `requirements.txt`, CPU-vs-CUDA PyTorch wheel choice, missing `ollama pull qwen2.5:3b` check, and `"pritam"` with `"user@example.com"` sample mismatch.

## Strengths

- **Clearer source-of-truth progress**: `prd.md` and `user-flow.md` are now filled in as crisp, readable v1.0 specs, `schema.md:14` explicitly asserts canonical status, and `deployment.md` now aligns `QDRANT_COLLECTION=enterprise_documents`, `postgresql+psycopg://`, and the deferred frontend note.
- **Chunking limit thoughtfully resolved in core constraints**: `constraint.md:58`, `build-plan.md:69`, and `user-flow.md:19` consistently switch to **800 characters / 150 overlap** with an explicit explanation of BGE's **512-token** context ceiling.
- **Strong security-first baseline principles**: Pre-LLM RBAC filtering, the newly added fail-closed empty-scope rule (`API.md:195`), explicit untrusted-context delimiter guidance (`API.md:196`), `schema.md`'s cross-DB deletion state machine, and `accuracy.md`'s `0`-tolerance permission-leak gate are all sound engineering choices.

## Test coverage

- **Test signal**: `none-yet` (pre-Phase 0 repository with specs only—no application code, `test-preferences.json`, or `pytest` suite yet).
- **Planned coverage assessment**: `testing.md` remains solid in structure (`unit/`, `integration/`, `api/`, `security/`, `e2e/`), but the Phase 6 test-scaffolding delay (`build-plan.md:144`) and the specific gaps noted in Minor #9 (`httpx.AsyncClient`, RBAC `DELETE`, mixed `document_ids`, `/auth/register` role escalation, and `first-user admin` concurrency race once fixed) should be addressed before coding Phase 1.
