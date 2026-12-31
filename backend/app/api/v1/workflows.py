from datetime import datetime

from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel, ConfigDict
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.api.dependencies import require_roles
from app.core.database import get_db
from app.models.outbox_event import OutboxEvent, OutboxStatus
from app.models.user import User, UserRole


router = APIRouter(prefix="/workflows", tags=["Workflow Monitor"])


class WorkflowEventResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    event_type: str
    aggregate_type: str
    aggregate_id: int
    status: OutboxStatus
    attempts: int
    available_at: datetime
    created_at: datetime
    delivered_at: datetime | None
    last_error: str | None


class WorkflowEventListResponse(BaseModel):
    items: list[WorkflowEventResponse]
    total: int
    page: int
    page_size: int


@router.get("/outbox", response_model=WorkflowEventListResponse)
def list_workflow_events(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=25, ge=1, le=100),
    status_filter: OutboxStatus | None = Query(default=None, alias="status"),
    current_user: User = Depends(
        require_roles(UserRole.HR_ADMIN, UserRole.IT_ADMIN)
    ),
    db: Session = Depends(get_db),
):
    conditions = []
    if status_filter:
        conditions.append(OutboxEvent.status == status_filter)

    total = db.scalar(
        select(func.count()).select_from(OutboxEvent).where(*conditions)
    ) or 0
    events = db.scalars(
        select(OutboxEvent)
        .where(*conditions)
        .order_by(OutboxEvent.created_at.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    ).all()

    return {
        "items": events,
        "total": total,
        "page": page,
        "page_size": page_size,
    }
