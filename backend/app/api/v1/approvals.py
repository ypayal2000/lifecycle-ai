
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select, func
from sqlalchemy.orm import Session

from app.api.dependencies import get_current_user, require_roles
from app.core.database import get_db

from app.models.user import User, UserRole
from app.models.onboarding import (
    OnboardingRequest,
    OnboardingStatus,
)
from app.models.employee import Employee
from app.models.onboarding_approval import (
    OnboardingApproval,
    ApprovalDecision,
)

from app.schemas.approval import (
    ApprovalDecisionRequest,
    ApprovalResponse,
)

from app.services import approval_service


router = APIRouter(
    prefix="/approvals",
    tags=["Manager Approvals"],
)


@router.get("/me/pending")
def get_my_pending_approvals(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    current_user: User = Depends(
        require_roles(UserRole.MANAGER)
    ),
    db: Session = Depends(get_db),
):

    query = (
        select(OnboardingRequest)
        .where(
            OnboardingRequest.manager_email == current_user.email,
            OnboardingRequest.status == OnboardingStatus.PENDING_APPROVAL,
        )
        .order_by(OnboardingRequest.requested_at.desc())
    )

    total = db.scalar(
        select(func.count())
        .select_from(OnboardingRequest)
        .where(
            OnboardingRequest.manager_email == current_user.email,
            OnboardingRequest.status == OnboardingStatus.PENDING_APPROVAL,
        )
    ) or 0

    requests = db.scalars(
        query.offset((page - 1) * page_size).limit(page_size)
    ).all()

    results = []

    for request in requests:

        employee = db.get(Employee, request.employee_id)

        results.append({
            "onboarding_id": request.id,
            "employee_id": employee.id,
            "employee_code": employee.employee_code,
            "employee_name": (
                f"{employee.first_name} {employee.last_name}"
            ),
            "employee_email": employee.email,
            "designation": employee.designation,
            "department_id": employee.department_id,
            "manager_email": request.manager_email,
            "status": request.status.value,
            "requested_at": request.requested_at,
        })

    return {
        "items": results,
        "total": total,
        "page": page,
        "page_size": page_size,
    }


@router.post(
    "/{onboarding_id}/decide",
    response_model=ApprovalResponse,
)
def decide_approval(
    onboarding_id: int,
    payload: ApprovalDecisionRequest,
    current_user: User = Depends(
        require_roles(UserRole.MANAGER)
    ),
    db: Session = Depends(get_db),
):

    return approval_service.decide_onboarding(
        db=db,
        onboarding_id=onboarding_id,
        current_user=current_user,
        decision=payload.decision,
        comments=payload.comments,
    )


@router.get("/{onboarding_id}/history")
def get_approval_history(
    onboarding_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):

    onboarding = db.get(OnboardingRequest, onboarding_id)

    if not onboarding:

        raise HTTPException(
            status_code=404,
            detail="Onboarding request not found",
        )

    if (
        current_user.role == UserRole.MANAGER
        and current_user.email.lower() != onboarding.manager_email.lower()
    ):

        raise HTTPException(
            status_code=403,
            detail="You cannot access this approval history",
        )

    if current_user.role not in (
        UserRole.MANAGER,
        UserRole.HR_ADMIN,
        UserRole.IT_ADMIN,
    ):

        raise HTTPException(
            status_code=403,
            detail="Access denied",
        )

    approval = db.scalar(
        select(OnboardingApproval).where(
            OnboardingApproval.onboarding_id == onboarding_id
        )
    )

    if not approval:
        return {
            "onboarding_id": onboarding_id,
            "decision": None,
            "message": "No decision has been recorded",
        }

    return {
        "onboarding_id": approval.onboarding_id,
        "decision": approval.decision.value,
        "approver_user_id": approval.approver_user_id,
        "comments": approval.comments,
        "decided_at": approval.decided_at,
    }
