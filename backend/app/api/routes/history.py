from datetime import date
from typing import Optional

from fastapi import APIRouter, Depends, Query as FastAPIQuery, Request
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.api.dependencies import get_current_user
from app.database.models import Query, User
from app.database.postgres import get_db

router = APIRouter(prefix="/history", tags=["history"])


@router.get("")
def get_query_history(
    request: Request,
    page: int = FastAPIQuery(default=1, ge=1),
    page_size: int = FastAPIQuery(default=10, ge=1, le=100),
    status: Optional[str] = FastAPIQuery(default=None),
    start_date: Optional[date] = FastAPIQuery(default=None),
    end_date: Optional[date] = FastAPIQuery(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict:
    base = select(Query).where(Query.user_id == current_user.id)
    if status:
        base = base.where(Query.status == status)
    if start_date:
        base = base.where(func.date(Query.created_at) >= start_date)
    if end_date:
        base = base.where(func.date(Query.created_at) <= end_date)

    total = db.scalar(select(func.count()).select_from(base.subquery())) or 0
    rows = db.scalars(
        base.order_by(Query.created_at.desc()).offset((page - 1) * page_size).limit(page_size)
    ).all()

    return {
        "success": True,
        "message": "Request completed successfully",
        "trace_id": request.state.trace_id,
        "data": {
            "items": [
                {
                    "query_id": str(r.id),
                    "query": r.original_query,
                    "status": r.status,
                    "created_at": r.created_at.isoformat() if r.created_at else None,
                }
                for r in rows
            ],
            "pagination": {"page": page, "page_size": page_size, "total": total},
        },
    }
