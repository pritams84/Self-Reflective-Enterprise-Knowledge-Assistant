# GitHub Flow & Repository Workflow
## Self-Reflective Enterprise Knowledge Assistant

**Repository:** `https://github.com/pritams84/Self-Reflective-Enterprise-Knowledge-Assistant.git`  
**Default Branch:** `main`  
**Workflow Model:** GitHub Flow

---

## 1. Core Principles

1. **`main` is always deployable:** Every commit on `main` must pass tests and keep Docker Compose / local dev working.
2. **Never commit directly to `main` for feature work:** Develop each phase or fix on a short-lived branch created from `main`.
3. **Never commit secrets or local artifacts:** `.env`, `.venv/`, `data/uploads/`, `__pycache__/`, and `hf_cache/` must stay in `.gitignore`.

---

## 2. Branch Naming Convention

Create branches from an up-to-date `main`:

```bash
git checkout main
git pull origin main
git checkout -b <type>/<short-description>
```

| Prefix | Use For | Example |
|---|---|---|
| `feat/` | New phase or feature implementation | `feat/phase-0-scaffolding`, `feat/phase-2-ingestion` |
| `fix/` | Bug fixes | `fix/crag-retry-counter` |
| `docs/` | Documentation or spec updates | `docs/update-api-contracts` |
| `test/` | Test suite or evaluation additions | `test/rbac-isolation-suite` |
| `chore/` | Tooling, dependencies, CI config | `chore/pin-requirements` |

---

## 3. Commit Message Convention (Conventional Commits)

Use clear, imperative commit messages:

```text
<type>(<scope>): <short summary>
```

Examples:
- `feat(infra): scaffold phase 0 docker-compose and backend structure`
- `feat(auth): implement JWT registration, login, and RBAC dependencies`
- `feat(ingestion): add PDF/DOCX extraction and Qdrant indexing`
- `feat(graph): add Self-RAG and CRAG conditional workflow`
- `fix(retrieval): enforce pre-LLM permission filter on empty scope`
- `test(security): add RBAC isolation and upload validation tests`

---

## 4. Pull Request & Review Workflow

1. **Push your feature branch:**
   ```bash
   git push -u origin <branch-name>
   ```
2. **Open a Pull Request against `main`** with:
   - Summary of changes and linked phase/spec (`docs/specs/` or `context/build-plan.md`).
   - Verification results (`pytest` output, `/api/v1/health` check).
3. **Pre-Merge Checks:**
   - All `unit/`, `api/`, and `security/` `pytest` suites pass.
   - Run `/check review` before merging major phase branches.
   - Confirm no `.env`, API keys, or uploaded test files are staged.
4. **Merge & Clean Up:**
   - Squash-merge (or merge commit) into `main`, then delete the remote/local feature branch:
   ```bash
   git checkout main
   git pull origin main
   git branch -d <branch-name>
   ```

---

## 5. Phase Milestone Tagging

Tag `main` after completing each major phase in `context/build-plan.md`:
- `v0.1.0-phase0` — Scaffolding & Local Infrastructure
- `v0.2.0-phase1` — Database, Auth, RBAC & Health API
- `v0.3.0-phase2` — Document Ingestion Pipeline
- `v0.4.0-phase3` — Baseline Hybrid RAG MVP
- `v0.5.0-phase4` — Self-RAG & CRAG LangGraph Workflow
- `v1.0.0` — Testing, RAGAS Accuracy Gate & Release
