import uuid
from unittest.mock import patch

from fastapi.testclient import TestClient

from app.main import app


def _register_and_login(client: TestClient, prefix: str) -> tuple[str, str]:
    email = f"{prefix}_{uuid.uuid4().hex[:8]}@example.com"
    reg = client.post(
        "/api/v1/auth/register",
        json={"username": prefix, "email": email, "password": "StrongPassword123"},
    )
    assert reg.status_code == 200
    user_id = reg.json()["data"]["user_id"]

    login = client.post(
        "/api/v1/auth/login",
        json={"email": email, "password": "StrongPassword123"},
    )
    assert login.status_code == 200
    return user_id, login.json()["data"]["access_token"]


def test_query_empty_scope_abstains_without_llm():
    client = TestClient(app)
    _, token = _register_and_login(client, "emptyq")

    resp = client.post(
        "/api/v1/query",
        headers={"Authorization": f"Bearer {token}"},
        json={"query": "What is the annual leave policy?", "document_ids": []},
    )
    assert resp.status_code == 200
    data = resp.json()["data"]
    assert data["status"] == "ABSTAINED"
    assert data["sources"] == []


def test_hybrid_query_citations_rbac_and_history_isolation():
    client = TestClient(app)
    _, owner_token = _register_and_login(client, "qowner")
    _, other_token = _register_and_login(client, "qother")

    content = b"Employees receive 24 annual leaves per year.\n"
    with patch("app.ingestion.pipeline.embed_texts", side_effect=lambda texts: [[0.1] * 768 for _ in texts]):
        up = client.post(
            "/api/v1/documents/upload",
            headers={"Authorization": f"Bearer {owner_token}"},
            files={"file": ("leave_policy.txt", content, "text/plain")},
            data={"visibility": "private"},
        )
        assert up.status_code == 202
        doc_id = up.json()["data"]["document_id"]

    # Other user querying owner's private doc -> 403
    forbidden = client.post(
        "/api/v1/query",
        headers={"Authorization": f"Bearer {other_token}"},
        json={"query": "annual leave", "document_ids": [doc_id]},
    )
    assert forbidden.status_code == 403

    # Owner runs hybrid query (mocking embedder, reranker, and Ollama graders/generator)
    with (
        patch("app.retrieval.vector_search.embed_texts", side_effect=lambda texts: [[0.1] * 768 for _ in texts]),
        patch("app.retrieval.reranker.rerank_chunks", side_effect=lambda q, chunks, top_k=5: chunks[:top_k]),
        patch("app.graph.nodes.analyze_query", return_value=True),
        patch("app.graph.nodes.grade_relevance_batch", side_effect=lambda q, chunks: (chunks, "RELEVANT")),
        patch("app.graph.nodes.generate_grounded_answer", return_value="Employees receive 24 annual leaves [1]."),
        patch("app.graph.nodes.grade_faithfulness", return_value="PASSED"),
        patch("app.graph.nodes.grade_answer_relevance", return_value="RELEVANT"),
    ):
        q_resp = client.post(
            "/api/v1/query",
            headers={"Authorization": f"Bearer {owner_token}"},
            json={"query": "annual leave", "document_ids": [doc_id]},
        )
        assert q_resp.status_code == 200
        q_data = q_resp.json()["data"]
        assert q_data["status"] == "COMPLETED"
        assert len(q_data["sources"]) >= 1
        assert q_data["sources"][0]["filename"] == "leave_policy.txt"
        query_id = q_data["query_id"]

    # Owner can fetch query details & history
    detail = client.get(f"/api/v1/query/{query_id}", headers={"Authorization": f"Bearer {owner_token}"})
    assert detail.status_code == 200
    assert detail.json()["data"]["query_id"] == query_id

    hist = client.get("/api/v1/history", headers={"Authorization": f"Bearer {owner_token}"})
    assert hist.status_code == 200
    assert hist.json()["data"]["pagination"]["total"] >= 1

    # Other user cannot fetch owner's query details -> 403
    other_detail = client.get(f"/api/v1/query/{query_id}", headers={"Authorization": f"Bearer {other_token}"})
    assert other_detail.status_code == 403
