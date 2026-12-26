import uuid

from fastapi import APIRouter, Depends, Request
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.dependencies import get_current_user
from app.api.routes.auth import limiter
from app.core.config import settings
from app.core.exceptions import AppException
from app.database.models import EvaluationLog, Query, QueryResult, User
from app.database.postgres import get_db
from app.schemas.query import QueryRequest
from app.services.query_service import execute_query

router = APIRouter(prefix="/query", tags=["query"])


@router.post("")
@limiter.limit(settings.rate_limit_query)
def run_query(
    payload: QueryRequest,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict:
    data = execute_query(
        db=db,
        user=current_user,
        query_text=payload.query,
        requested_ids=payload.document_ids,
        include_sources=payload.include_sources,
        trace_id=request.state.trace_id,
        allow_web_search=payload.allow_web_search,
    )
    return {
        "success": True,
        "message": "Query processed successfully",
        "trace_id": request.state.trace_id,
        "data": data,
    }


@router.get("/{query_id}")
def get_query_details(
    query_id: uuid.UUID,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict:
    q_row = db.get(Query, query_id)
    if not q_row:
        raise AppException(404, "QUERY_NOT_FOUND", "The requested query was not found")
    if q_row.user_id != current_user.id:
        raise AppException(403, "PERMISSION_DENIED", "You cannot access another user's query")

    res = db.scalar(select(QueryResult).where(QueryResult.query_id == q_row.id))
    eval_row = db.scalar(select(EvaluationLog).where(EvaluationLog.query_id == q_row.id))

    return {
        "success": True,
        "message": "Request completed successfully",
        "trace_id": request.state.trace_id,
        "data": {
            "query_id": str(q_row.id),
            "query": q_row.original_query,
            "rewritten_query": q_row.rewritten_query,
            "answer": res.answer if res else None,
            "sources": res.sources if res else [],
            "verification": {
                "faithfulness": eval_row.faithfulness_result if eval_row else None,
                "answer_relevance": eval_row.relevance_result if eval_row else None,
            },
            "execution": {
                "retrieval_method": "hybrid",
                "retrieval_retries": res.retrieval_retry_count if res else 0,
                "regeneration_count": res.regeneration_count if res else 0,
            },
            "status": q_row.status,
            "created_at": q_row.created_at.isoformat() if q_row.created_at else None,
        },
    }


@router.get("/{query_id}/evaluation")
def get_query_evaluation(
    query_id: uuid.UUID,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict:
    q_row = db.get(Query, query_id)
    if not q_row:
        raise AppException(404, "QUERY_NOT_FOUND", "The requested query was not found")
    if q_row.user_id != current_user.id:
        raise AppException(403, "PERMISSION_DENIED", "You cannot access another user's query evaluation")

    res = db.scalar(select(QueryResult).where(QueryResult.query_id == q_row.id))
    eval_row = db.scalar(select(EvaluationLog).where(EvaluationLog.query_id == q_row.id))
    details = (eval_row.evaluation_details or {}) if eval_row else {}

    return {
        "success": True,
        "message": "Request completed successfully",
        "trace_id": request.state.trace_id,
        "data": {
            "query_id": str(q_row.id),
            "retrieval_quality": details.get("retrieval_quality"),
            "faithfulness": eval_row.faithfulness_result if eval_row else None,
            "answer_relevance": eval_row.relevance_result if eval_row else None,
            "retrieval_retry_count": res.retrieval_retry_count if res else 0,
            "regeneration_count": res.regeneration_count if res else 0,
        },
    }
