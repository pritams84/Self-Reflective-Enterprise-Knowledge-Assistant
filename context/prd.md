# Product Requirements Document (PRD)
## Self-Reflective Enterprise Knowledge Assistant

**Version:** 1.0  
**Aligned With:** `objective.md`, `feature.md`, `architecture.md`, `API.md`, `constraint.md`

---

## 1. Product Vision & Target Users

The **Self-Reflective Enterprise Knowledge Assistant** enables employees, HR, managers, developers, and admins to upload internal documents (PDF, DOCX, TXT) and ask natural-language questions, receiving **evidence-grounded answers with page-level citations** or an explicit **abstention** when evidence is missing.

---

## 2. Core User Stories & Acceptance Criteria

| ID | User Story | Acceptance Criteria |
|---|---|---|
| `US-01` | As an employee, I can register and log in | JWT Bearer token issued (`expires_in: 3600`); private routes reject unauthenticated calls (`401`) |
| `US-02` | As an authorized user, I can upload PDF/DOCX/TXT documents | File validated; `202 Accepted` returned; duplicate `(owner_id, checksum)` handled cleanly |
| `US-03` | As a document owner, I can share or revoke document access | `POST /documents/{id}/permissions` and `DELETE /documents/{id}/permissions/{user_id}` enforce RBAC |
| `US-04` | As an employee, I can ask natural-language questions | Hybrid search + reranking runs **only** on authorized documents; answer includes `document_id`, `filename`, `page_number`, `section` |
| `US-05` | As a user, I get reliable answers without hallucinations | Self-RAG + CRAG verify relevance & faithfulness; system abstains when evidence is insufficient |
| `US-06` | As a user, I can view my past queries | `GET /history` returns only the authenticated user's queries |

---

## 3. Non-Functional Requirements

- **Security:** Pre-LLM RBAC filtering (fail-closed on empty scope), rate limiting (`429`), no secrets/stack traces in responses.
- **Reliability:** `Faithfulness >= 0.90`, `Abstention Accuracy >= 0.95`, `Hallucination Rate <= 0.05` (`accuracy.md`).
- **Scope Note:** React frontend is deferred for the initial backend-first release; APIs are verified via Swagger UI (`/docs`) and `pytest`.
