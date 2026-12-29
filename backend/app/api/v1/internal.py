
import secrets
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, Header, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.database import get_db
from app.models.employee_lifecycle_event import EmployeeLifecycleEvent
from app.models.onboarding import OnboardingRequest, OnboardingStatus
from app.models.outbox_event import OutboxEvent, OutboxStatus


router = APIRouter(
    prefix="/internal",
    tags=["Internal Workflow Integration"],
)


def verify_internal_key(
    x_internal_api_key: str = Header(...),
):

    if not secrets.compare_digest(
        x_internal_api_key,
        settings.INTERNAL_API_KEY,
    ):
        raise HTTPException(
            status_code=401,
            detail="Invalid internal API key",
        )


class OutboxAcknowledge(BaseModel):

    event_id: int = Field(gt=0)
    success: bool
    error: str | None = None


@router.post(
    "/outbox/claim",
    dependencies=[Depends(verify_internal_key)],
)
def claim_outbox_events(
    limit: int = 10,
    db: Session = Depends(get_db),
):

    now = datetime.now(timezone.utc)

    if limit < 1 or limit > 50:
        raise HTTPException(
            status_code=422,
            detail="Limit must be between 1 and 50",
        )

    statement = (
        select(OutboxEvent)
        .where(
            OutboxEvent.attempts < 5,
            OutboxEvent.available_at <= now,
            or_(
                OutboxEvent.status == OutboxStatus.PENDING,
                (
                    (OutboxEvent.status == OutboxStatus.PROCESSING)
                    & (OutboxEvent.locked_until <= now)
                ),
            ),
        )
        .order_by(OutboxEvent.created_at.asc())
        .limit(limit)
        .with_for_update(skip_locked=True)
    )

    events = db.scalars(statement).all()

    result = []

    for event in events:

        event.status = OutboxStatus.PROCESSING
        event.attempts += 1
        event.locked_until = now + timedelta(minutes=5)

        result.append({
            "id": event.id,
            "event_type": event.event_type,
            "aggregate_type": event.aggregate_type,
            "aggregate_id": event.aggregate_id,
            "payload": event.payload,
            "attempts": event.attempts,
        })

    db.commit()

    return {
        "events": result,
        "count": len(result),
    }


@router.post(
    "/outbox/acknowledge",
    dependencies=[Depends(verify_internal_key)],
)
def acknowledge_outbox_event(
    payload: OutboxAcknowledge,
    db: Session = Depends(get_db),
):

    event = db.get(OutboxEvent, payload.event_id)

    if not event:
        raise HTTPException(
            status_code=404,
            detail="Outbox event not found",
        )

    if event.status == OutboxStatus.DELIVERED:
        return {
            "status": "already_delivered",
            "event_id": event.id,
        }

    if event.status != OutboxStatus.PROCESSING:
        raise HTTPException(
            status_code=409,
            detail="Event is not currently being processed",
        )

    now = datetime.now(timezone.utc)

    if payload.success:

        event.status = OutboxStatus.DELIVERED
        event.delivered_at = now
        event.locked_until = None
        event.last_error = None

    else:

        event.locked_until = None
        event.last_error = (payload.error or "Workflow failed")[:2000]

        if event.attempts >= 5:
            event.status = OutboxStatus.FAILED
        else:
            event.status = OutboxStatus.PENDING
            event.available_at = now + timedelta(
                seconds=min(30 * (2 ** event.attempts), 3600)
            )

    db.commit()

    return {
        "status": event.status.value,
        "event_id": event.id,
        "attempts": event.attempts,
    }


@router.post(
    "/onboarding/{onboarding_id}/initiate",
    dependencies=[Depends(verify_internal_key)],
)
def initiate_onboarding(
    onboarding_id: int,
    db: Session = Depends(get_db),
):

    onboarding = db.scalar(
        select(OnboardingRequest)
        .where(OnboardingRequest.id == onboarding_id)
        .with_for_update()
    )

    if not onboarding:
        raise HTTPException(
            status_code=404,
            detail="Onboarding request not found",
        )

    if onboarding.status == OnboardingStatus.PENDING_APPROVAL:
        return {
            "status": onboarding.status.value,
            "onboarding_id": onboarding.id,
            "message": "Onboarding already initiated",
        }

    if onboarding.status != OnboardingStatus.REQUESTED:
        raise HTTPException(
            status_code=409,
            detail="Onboarding cannot be initiated from its current state",
        )

    onboarding.status = OnboardingStatus.PENDING_APPROVAL
    onboarding.started_at = datetime.now(timezone.utc)

    db.add(
        EmployeeLifecycleEvent(
            employee_id=onboarding.employee_id,
            event_type="ONBOARDING_INITIATED",
            description="Onboarding workflow initiated by n8n",
            event_metadata={
                "onboarding_id": onboarding.id,
            },
        )
    )

    db.commit()

    return {
        "status": onboarding.status.value,
        "onboarding_id": onboarding.id,
        "message": "Onboarding initiated successfully",
    }
