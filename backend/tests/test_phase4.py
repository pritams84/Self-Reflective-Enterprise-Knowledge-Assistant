import uuid
from unittest.mock import patch

from fastapi.testclient import TestClient

from app.main import app
from app.rag.faithfulness_grader import grade_faithfulness
from app.rag.query_analyzer import analyze_query


def _register_and_login(client: TestClient, prefix: str) -> str:
    email = f"{prefix}_{uuid.uuid4().hex[:8]}@example.com"
    client.post(
        "/api/v1/auth/register",
        json={"username": prefix, "email": email, "password": "StrongPassword123"},
    )
    login = client.post(
        "/api/v1/auth/login",
        json={"email": email, "password": "StrongPassword123"},
    )
    return login.json()["data"]["access_token"]


def _upload_sample(client: TestClient, token: str) -> str:
    with patch("app.ingestion.pipeline.embed_texts", side_effect=lambda texts: [[0.1] * 768 for _ in texts]):
        up = client.post(
            "/api/v1/documents/upload",
            headers={"Authorization": f"Bearer {token}"},
            files={"file": (f"doc_{uuid.uuid4().hex[:6]}.txt", b"Annual leave is 24 days.\n", "text/plain")},
        )
    return up.json()["data"]["document_id"]


def test_direct_answer_bypasses_faithfulness():
    client = TestClient(app)
    token = _register_and_login(client, "direct")
    doc_id = _upload_sample(client, token)

    with (
        patch("app.graph.nodes.analyze_query", return_value=False),
        patch("app.graph.nodes.generate_direct_answer", return_value="Hello! How can I help?"),
        patch("app.graph.nodes.grade_faithfulness", side_effect=AssertionError("must not be called")),
    ):
        resp = client.post(
            "/api/v1/query",
            headers={"Authorization": f"Bearer {token}"},
            json={"query": "Hello!", "document_ids": [doc_id]},
        )
    assert resp.status_code == 200
    data = resp.json()["data"]
    assert data["status"] == "COMPLETED"
    assert data["execution"]["retrieval_method"] == "direct"
    assert data["verification"]["faithfulness"] == "SKIPPED"


def test_crag_recovery_and_evaluation_endpoint():
    client = TestClient(app)
    token = _register_and_login(client, "crag")
    other_token = _register_and_login(client, "crag_other")
    doc_id = _upload_sample(client, token)

    grade_calls = {"count": 0}

    def _mock_grade(q, chunks):
        grade_calls["count"] += 1
        if grade_calls["count"] == 1:
            return [], "IRRELEVANT"
        return chunks, "PARTIAL"

    with (
        patch("app.retrieval.vector_search.embed_texts", side_effect=lambda texts: [[0.1] * 768 for _ in texts]),
        patch("app.retrieval.reranker.rerank_chunks", side_effect=lambda q, chunks, top_k=5: chunks[:top_k]),
        patch("app.graph.nodes.analyze_query", return_value=True),
        patch("app.graph.nodes.grade_relevance_batch", side_effect=_mock_grade),
        patch("app.graph.nodes.rewrite_query", return_value="annual leave policy days"),
        patch("app.graph.nodes.generate_grounded_answer", return_value="24 days [1]."),
        patch("app.graph.nodes.grade_faithfulness", return_value="PASSED"),
        patch("app.graph.nodes.grade_answer_relevance", return_value="RELEVANT"),
    ):
        resp = client.post(
            "/api/v1/query",
            headers={"Authorization": f"Bearer {token}"},
            json={"query": "leave?", "document_ids": [doc_id]},
        )

    assert resp.status_code == 200
    data = resp.json()["data"]
    assert data["status"] == "COMPLETED"
    assert data["execution"]["retrieval_retries"] == 1
    query_id = data["query_id"]

    ev = client.get(f"/api/v1/query/{query_id}/evaluation", headers={"Authorization": f"Bearer {token}"})
    assert ev.status_code == 200
    assert ev.json()["data"]["retrieval_retry_count"] == 1
    assert ev.json()["data"]["faithfulness"] == "PASSED"

    forbidden_ev = client.get(
        f"/api/v1/query/{query_id}/evaluation",
        headers={"Authorization": f"Bearer {other_token}"},
    )
    assert forbidden_ev.status_code == 403


def test_bounded_regeneration_abstains_after_max_retries():
    client = TestClient(app)
    token = _register_and_login(client, "regen")
    doc_id = _upload_sample(client, token)

    with (
        patch("app.retrieval.vector_search.embed_texts", side_effect=lambda texts: [[0.1] * 768 for _ in texts]),
        patch("app.retrieval.reranker.rerank_chunks", side_effect=lambda q, chunks, top_k=5: chunks[:top_k]),
        patch("app.graph.nodes.analyze_query", return_value=True),
        patch("app.graph.nodes.grade_relevance_batch", side_effect=lambda q, chunks: (chunks, "RELEVANT")),
        patch("app.graph.nodes.generate_grounded_answer", return_value="Unsupported claim."),
        patch("app.graph.nodes.regenerate_grounded_answer", return_value="Still unsupported."),
        patch("app.graph.nodes.verify_answer_combined", return_value=("FAILED", "RELEVANT")),
    ):
        resp = client.post(
            "/api/v1/query",
            headers={"Authorization": f"Bearer {token}"},
            json={"query": "leave?", "document_ids": [doc_id], "allow_web_search": False},
        )

    from app.core.config import settings
    assert resp.status_code == 200
    data = resp.json()["data"]
    assert data["status"] == "ABSTAINED"
    assert data["execution"]["regeneration_count"] == settings.max_regeneration_retries
    assert data["sources"] == []


def test_malformed_json_conservative_fallbacks():
    with patch("app.rag.query_analyzer.call_ollama_chat", return_value="not json"):
        assert analyze_query("anything") is True
    with patch("app.rag.faithfulness_grader.call_ollama_chat", return_value="{bad"):
        assert grade_faithfulness("claim", [{"content": "ctx"}]) == "FAILED"


def test_crag_web_search_fallback_after_retries():
    client = TestClient(app)
    token = _register_and_login(client, "websrch")
    doc_id = _upload_sample(client, token)

    web_hits = [
        {
            "chunk_id": str(uuid.uuid4()),
            "document_id": "web_search",
            "filename": "https://example.com/policy",
            "page_number": None,
            "section": "Public Policy",
            "content": "External verified fact from web search.",
            "score": 1.0,
        }
    ]

    with (
        patch("app.retrieval.vector_search.embed_texts", side_effect=lambda texts: [[0.1] * 768 for _ in texts]),
        patch("app.retrieval.reranker.rerank_chunks", side_effect=lambda q, chunks, top_k=5: chunks[:top_k]),
        patch("app.graph.nodes.analyze_query", return_value=True),
        patch("app.graph.nodes.grade_relevance_batch", return_value=([], "IRRELEVANT")),
        patch("app.graph.nodes.rewrite_query", return_value="external fact"),
        patch("app.graph.nodes.search_web_duckduckgo", return_value=web_hits),
        patch("app.graph.nodes.generate_grounded_answer", return_value="External verified fact [1]."),
        patch("app.graph.nodes.verify_answer_combined", return_value=("PASSED", "RELEVANT")),
    ):
        resp = client.post(
            "/api/v1/query",
            headers={"Authorization": f"Bearer {token}"},
            json={"query": "external fact?", "document_ids": [doc_id], "allow_web_search": True},
        )

    from app.core.config import settings
    assert resp.status_code == 200
    data = resp.json()["data"]
    assert data["status"] == "COMPLETED"
    assert data["execution"]["retrieval_method"] == "hybrid+web"
    assert data["execution"]["retrieval_retries"] == settings.max_retrieval_retries
    assert data["sources"][0]["document_id"] == "web_search"


def test_query_analyzer_heuristic():
    from app.rag.query_analyzer import analyze_query as real_analyze_query

    assert real_analyze_query("Hi!") is False
    assert real_analyze_query("Thanks") is False
    assert real_analyze_query("What is the annual leave policy?") is True


def test_relevance_grader_rerank_score_gate():
    from app.rag.relevance_grader import grade_relevance_batch

    high_chunks = [{"content": "leave policy", "rerank_score": 1.8}]
    low_chunks = [{"content": "unrelated", "rerank_score": -4.2}]

    with patch("app.rag.relevance_grader.call_ollama_chat", side_effect=AssertionError("must not call LLM")):
        rel, q_high = grade_relevance_batch("leave?", high_chunks)
        assert q_high == "RELEVANT"
        assert len(rel) == 1

        rel_low, q_low = grade_relevance_batch("leave?", low_chunks)
        assert q_low == "IRRELEVANT"
        assert rel_low == []
