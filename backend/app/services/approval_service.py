
from datetime import datetime, timezone

from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models.onboarding import (
    OnboardingRequest,
    OnboardingStatus,
)
from app.models.onboarding_approval import (
    OnboardingApproval,
    ApprovalDecision,
)
from app.models.employee import Employee, EmployeeStatus
from app.models.employee_lifecycle_event import EmployeeLifecycleEvent
from app.models.outbox_event import OutboxEvent
from app.models.user import User, UserRole
from app.services.it_access_service import create_it_access_request

def decide_onboarding(
    db: Session,
    onboarding_id: int,
    current_user: User,
    decision: ApprovalDecision,
    comments: str | None,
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

    if current_user.role != UserRole.MANAGER:

        raise HTTPException(
            status_code=403,
            detail="Only the assigned manager can approve this request",
        )

    if current_user.email.lower() != onboarding.manager_email.lower():

        raise HTTPException(
            status_code=403,
            detail="This onboarding request is not assigned to you",
        )

    employee = db.get(Employee, onboarding.employee_id)

    if not employee:

        raise HTTPException(
            status_code=404,
            detail="Employee record not found",
        )

    if current_user.employee_id == employee.id:

        raise HTTPException(
            status_code=403,
            detail="Managers cannot approve their own onboarding",
        )

    if onboarding.status != OnboardingStatus.PENDING_APPROVAL:

        raise HTTPException(
            status_code=409,
            detail="This onboarding request is not awaiting approval",
        )

    if decision == ApprovalDecision.REJECTED and not (
        comments and comments.strip()
    ):

        raise HTTPException(
            status_code=422,
            detail="A rejection reason is required",
        )

    existing = db.scalar(
        select(OnboardingApproval).where(
            OnboardingApproval.onboarding_id == onboarding_id
        )
    )

    if existing:

        raise HTTPException(
            status_code=409,
            detail="An approval decision already exists",
        )

    now = datetime.now(timezone.utc)

    try:

        approval = OnboardingApproval(
            onboarding_id=onboarding.id,
            approver_user_id=current_user.id,
            decision=decision,
            comments=comments.strip() if comments else None,
        )

        db.add(approval)

        if decision == ApprovalDecision.APPROVED:

            onboarding.status = OnboardingStatus.APPROVED
            onboarding.approved_at = now

            # Automatically create IT access request.
            create_it_access_request(
                db=db,
                onboarding_id=onboarding.id,
                requested_by_user_id=current_user.id,
            )

            event_type = "employee.onboarding.approved.v1"

        else:

            onboarding.status = OnboardingStatus.REJECTED
            onboarding.rejection_reason = comments.strip()
            employee.status = EmployeeStatus.INACTIVE

            event_type = "employee.onboarding.rejected.v1"

        db.add(
            EmployeeLifecycleEvent(
                employee_id=employee.id,
                event_type="ONBOARDING_APPROVAL_DECIDED",
                description=f"Onboarding {decision.value.lower()}",
                event_metadata={
                    "onboarding_id": onboarding.id,
                    "approver_user_id": current_user.id,
                    "decision": decision.value,
                },
            )
        )

        db.add(
            OutboxEvent(
                event_type=event_type,
                aggregate_type="onboarding",
                aggregate_id=onboarding.id,
                payload={
                    "onboarding_id": onboarding.id,
                    "employee_id": employee.id,
                    "employee_code": employee.employee_code,
                    "employee_email": employee.email,
                    "manager_email": onboarding.manager_email,
                    "approver_user_id": current_user.id,
                    "decision": decision.value,
                    "comments": comments,
                },
            )
        )

        db.commit()
        db.refresh(approval)

        return approval

    except IntegrityError:

        db.rollback()

        raise HTTPException(
            status_code=409,
            detail="Approval decision conflicts with an existing record",
        )
