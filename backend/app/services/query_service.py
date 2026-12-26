import time
import uuid
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.exceptions import AppException
from app.database.models import (
    Document,
    EvaluationLog,
    Query,
    QueryResult,
    RetrievalLog,
    User,
)
from app.graph.state import RAGState
from app.graph.workflow import build_rag_graph
from app.services.document_service import assert_can_read, get_authorized_document_ids

ABSTAIN_MSG = (
    "I do not have sufficient verified evidence in your authorized enterprise documents "
    "to answer this question."
)


def resolve_query_scope(
    db: Session,
    user: User,
    requested_ids: Optional[List[uuid.UUID]],
) -> List[uuid.UUID]:
    """Resolve and validate authorized_document_ids (fail-closed)."""
    if requested_ids is None:
        return get_authorized_document_ids(db, user.id, statuses=("COMPLETED",))

    if len(requested_ids) == 0:
        return []

    authorized: List[uuid.UUID] = []
    for doc_id in requested_ids:
        doc = db.get(Document, doc_id)
        if not doc or doc.status == "DELETED":
            raise AppException(404, "DOCUMENT_NOT_FOUND", f"Document {doc_id} was not found")
        assert_can_read(db, doc, user)
        if doc.status != "COMPLETED":
            raise AppException(409, "DOCUMENT_NOT_READY", f"Document {doc_id} is not COMPLETED (status={doc.status})")
        authorized.append(doc.id)
    return authorized


def execute_query(
    db: Session,
    user: User,
    query_text: str,
    requested_ids: Optional[List[uuid.UUID]],
    include_sources: bool,
    trace_id: str,
    allow_web_search: Optional[bool] = None,
) -> Dict[str, Any]:
    """Execute the Self-RAG + CRAG LangGraph workflow and persist audit logs."""
    t0 = time.perf_counter()
    trace_uuid = uuid.UUID(trace_id)

    authorized_ids = resolve_query_scope(db, user, requested_ids)

    q_row = Query(
        trace_id=trace_uuid,
        user_id=user.id,
        original_query=query_text,
        status="RUNNING",
    )
    db.add(q_row)
    db.flush()

    if not authorized_ids:
        latency_ms = int((time.perf_counter() - t0) * 1000)
        q_row.status = "ABSTAINED"
        q_row.completed_at = datetime.now(timezone.utc)
        db.add(
            QueryResult(
                query_id=q_row.id,
                answer=ABSTAIN_MSG,
                sources=[],
                verification_status="ABSTAINED",
                retrieval_retry_count=0,
                regeneration_count=0,
            )
        )
        db.commit()
        return {
            "query_id": str(q_row.id),
            "status": "ABSTAINED",
            "answer": ABSTAIN_MSG,
            "sources": [],
            "verification": {
                "faithfulness": "SKIPPED",
                "answer_relevance": "SKIPPED",
            },
            "execution": {
                "retrieval_method": "none",
                "retrieval_retries": 0,
                "regeneration_count": 0,
                "latency_ms": latency_ms,
            },
        }

    use_web_search = allow_web_search if allow_web_search is not None else settings.web_search_enabled
    initial_state: RAGState = {
        "trace_id": trace_id,
        "query": query_text,
        "rewritten_query": None,
        "user_id": str(user.id),
        "authorized_document_ids": [str(d) for d in authorized_ids],
        "retrieval_required": True,
        "allow_web_search": use_web_search,
        "used_web_search": False,
        "retrieved_documents": [],
        "relevant_documents": [],
        "retrieval_attempts_log": [],
        "retrieval_quality": "IRRELEVANT",
        "retrieval_retry_count": 0,
        "generated_answer": "",
        "faithfulness_result": "SKIPPED",
        "answer_relevance": "SKIPPED",
        "regeneration_count": 0,
        "sources": [],
        "final_answer": "",
        "status": "COMPLETED",
    }

    graph = build_rag_graph(db, include_sources=include_sources)
    final_state = graph.invoke(initial_state)

    latency_ms = int((time.perf_counter() - t0) * 1000)
    final_status = final_state["status"]
    q_row.rewritten_query = final_state.get("rewritten_query")
    q_row.status = final_status
    q_row.completed_at = datetime.now(timezone.utc)

    verification_status = (
        "ABSTAINED"
        if final_status == "ABSTAINED"
        else ("SKIPPED" if not final_state["retrieval_required"] else final_state["faithfulness_result"])
    )

    db.add(
        QueryResult(
            query_id=q_row.id,
            answer=final_state["final_answer"],
            sources=final_state["sources"],
            verification_status=verification_status,
            retrieval_retry_count=final_state["retrieval_retry_count"],
            regeneration_count=final_state["regeneration_count"],
        )
    )

    for attempt_entry in final_state.get("retrieval_attempts_log", []):
        db.add(
            RetrievalLog(
                query_id=q_row.id,
                trace_id=trace_uuid,
                retrieval_method="hybrid",
                retrieved_chunks=attempt_entry["chunks"],
                relevance_result=attempt_entry.get("relevance_result"),
                retrieval_attempt=attempt_entry["attempt"],
                latency_ms=attempt_entry["latency_ms"],
            )
        )

    db.add(
        EvaluationLog(
            query_id=q_row.id,
            trace_id=trace_uuid,
            faithfulness_result=final_state["faithfulness_result"],
            relevance_result=final_state["answer_relevance"],
            evaluation_details={
                "retrieval_quality": final_state["retrieval_quality"],
                "retrieval_required": final_state["retrieval_required"],
            },
        )
    )
    db.commit()

    return {
        "query_id": str(q_row.id),
        "status": final_status,
        "answer": final_state["final_answer"],
        "sources": final_state["sources"],
        "verification": {
            "faithfulness": final_state["faithfulness_result"],
            "answer_relevance": final_state["answer_relevance"],
        },
        "execution": {
            "retrieval_method": (
                "direct"
                if not final_state["retrieval_required"]
                else ("hybrid+web" if final_state.get("used_web_search") else "hybrid")
            ),
            "retrieval_retries": final_state["retrieval_retry_count"],
            "regeneration_count": final_state["regeneration_count"],
            "latency_ms": latency_ms,
        },
    }
