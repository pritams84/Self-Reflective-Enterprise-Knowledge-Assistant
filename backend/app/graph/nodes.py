import time
import uuid
from typing import Any, Dict

from sqlalchemy.orm import Session

from app.graph.state import RAGState
from app.rag.answer_generator import (
    build_sources,
    generate_direct_answer,
    generate_grounded_answer,
    regenerate_grounded_answer,
)
from app.rag.answer_grader import grade_answer_relevance
from app.rag.faithfulness_grader import grade_faithfulness, verify_answer_combined
from app.rag.query_analyzer import analyze_query
from app.rag.query_rewriter import rewrite_query
from app.rag.relevance_grader import grade_relevance_batch
from app.retrieval.hybrid_search import hybrid_search
from app.retrieval.web_search import search_web_duckduckgo

ABSTAIN_MSG = (
    "I do not have sufficient verified evidence in your authorized enterprise documents "
    "to answer this question."
)


def make_nodes(db: Session, include_sources: bool = True) -> Dict[str, Any]:
    """Create LangGraph node callables bound to the current DB session."""

    def query_analyzer_node(state: RAGState) -> Dict[str, Any]:
        needs_retrieval = analyze_query(state["query"])
        return {"retrieval_required": needs_retrieval}

    def direct_answer_node(state: RAGState) -> Dict[str, Any]:
        answer = generate_direct_answer(state["query"])
        return {
            "generated_answer": answer,
            "sources": [],
            "faithfulness_result": "SKIPPED",
            "answer_relevance": "SKIPPED",
            "status": "COMPLETED",
        }

    def retrieve_documents_node(state: RAGState) -> Dict[str, Any]:
        q = state.get("rewritten_query") or state["query"]
        doc_uuids = [uuid.UUID(d) for d in state["authorized_document_ids"]]
        t0 = time.perf_counter()
        chunks = hybrid_search(db, q, doc_uuids)
        latency_ms = int((time.perf_counter() - t0) * 1000)

        attempts = list(state.get("retrieval_attempts_log", []))
        attempts.append(
            {
                "attempt": state["retrieval_retry_count"],
                "latency_ms": latency_ms,
                "chunks": [{"chunk_id": c["chunk_id"], "document_id": c["document_id"]} for c in chunks],
            }
        )
        return {
            "retrieved_documents": chunks,
            "retrieval_attempts_log": attempts,
        }

    def grade_documents_node(state: RAGState) -> Dict[str, Any]:
        q = state.get("rewritten_query") or state["query"]
        relevant, quality = grade_relevance_batch(q, state["retrieved_documents"])
        attempts = list(state.get("retrieval_attempts_log", []))
        if attempts:
            attempts[-1]["relevance_result"] = quality
        return {
            "relevant_documents": relevant,
            "retrieval_quality": quality,
            "retrieval_attempts_log": attempts,
        }

    def rewrite_query_node(state: RAGState) -> Dict[str, Any]:
        attempt = state["retrieval_retry_count"] + 1
        rewritten = rewrite_query(state["query"], attempt)
        return {
            "rewritten_query": rewritten,
            "retrieval_retry_count": attempt,
        }

    def web_search_node(state: RAGState) -> Dict[str, Any]:
        q = state.get("rewritten_query") or state["query"]
        web_chunks = search_web_duckduckgo(q)
        return {
            "relevant_documents": web_chunks,
            "used_web_search": bool(web_chunks),
        }

    def generate_answer_node(state: RAGState) -> Dict[str, Any]:
        answer = generate_grounded_answer(state["query"], state["relevant_documents"])
        sources = build_sources(state["relevant_documents"]) if include_sources else []
        return {
            "generated_answer": answer,
            "sources": sources,
        }

    def grade_faithfulness_node(state: RAGState) -> Dict[str, Any]:
        res = grade_faithfulness(state["generated_answer"], state["relevant_documents"])
        return {"faithfulness_result": res}

    def grade_answer_node(state: RAGState) -> Dict[str, Any]:
        res = grade_answer_relevance(state["query"], state["generated_answer"])
        return {"answer_relevance": res}

    def verify_answer_node(state: RAGState) -> Dict[str, Any]:
        faith, rel = verify_answer_combined(
            state["query"],
            state["generated_answer"],
            state["relevant_documents"],
        )
        return {"faithfulness_result": faith, "answer_relevance": rel}

    def regenerate_answer_node(state: RAGState) -> Dict[str, Any]:
        answer = regenerate_grounded_answer(
            state["query"],
            state["relevant_documents"],
            state["generated_answer"],
        )
        sources = build_sources(state["relevant_documents"]) if include_sources else []
        return {
            "generated_answer": answer,
            "sources": sources,
            "regeneration_count": state["regeneration_count"] + 1,
        }

    def final_response_node(state: RAGState) -> Dict[str, Any]:
        return {
            "final_answer": state["generated_answer"],
            "status": "COMPLETED",
        }

    def abstain_node(state: RAGState) -> Dict[str, Any]:
        return {
            "final_answer": ABSTAIN_MSG,
            "sources": [],
            "status": "ABSTAINED",
        }

    return {
        "query_analyzer": query_analyzer_node,
        "direct_answer": direct_answer_node,
        "retrieve_documents": retrieve_documents_node,
        "grade_documents": grade_documents_node,
        "rewrite_query": rewrite_query_node,
        "web_search": web_search_node,
        "generate_answer": generate_answer_node,
        "grade_faithfulness": grade_faithfulness_node,
        "grade_answer": grade_answer_node,
        "verify_answer": verify_answer_node,
        "regenerate_answer": regenerate_answer_node,
        "final_response": final_response_node,
        "abstain": abstain_node,
    }
