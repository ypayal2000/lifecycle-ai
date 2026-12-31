
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.api.dependencies import get_current_user, require_roles
from app.core.database import get_db
from app.schemas.onboarding import (
    OnboardingCreate,
    OnboardingListResponse,
    OnboardingResponse,
)
from app.services import onboarding_service
from app.models.employee import Employee
from app.models.onboarding import OnboardingRequest, OnboardingStatus
from app.models.user import User, UserRole

router = APIRouter(
    prefix="/onboarding",
    tags=["Employee Onboarding"],
)


@router.get(
    "/requests",
    response_model=OnboardingListResponse,
)
def list_onboarding_requests(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    status_filter: OnboardingStatus | None = Query(default=None, alias="status"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if current_user.role not in (UserRole.HR_ADMIN, UserRole.MANAGER):
        raise HTTPException(status_code=403, detail="Access denied")

    conditions = []
    if current_user.role == UserRole.MANAGER:
        conditions.append(OnboardingRequest.manager_email == current_user.email)
    if status_filter:
        conditions.append(OnboardingRequest.status == status_filter)

    total = db.scalar(
        select(func.count())
        .select_from(OnboardingRequest)
        .where(*conditions)
    ) or 0
    rows = db.execute(
        select(OnboardingRequest, Employee)
        .join(Employee, Employee.id == OnboardingRequest.employee_id)
        .where(*conditions)
        .order_by(OnboardingRequest.requested_at.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    ).all()

    return {
        "items": [
            {
                "id": request.id,
                "employee_id": employee.id,
                "employee_code": employee.employee_code,
                "employee_name": f"{employee.first_name} {employee.last_name}",
                "employee_email": employee.email,
                "designation": employee.designation,
                "department_id": employee.department_id,
                "manager_email": request.manager_email,
                "status": request.status,
                "requested_at": request.requested_at,
                "updated_at": request.updated_at,
            }
            for request, employee in rows
        ],
        "total": total,
        "page": page,
        "page_size": page_size,
    }


@router.post(
    "/requests",
    response_model=OnboardingResponse,
    status_code=status.HTTP_201_CREATED,
)

def create_onboarding_request(
    payload: OnboardingCreate,
    db: Session = Depends(get_db),
    current_user=Depends(require_roles(UserRole.HR_ADMIN)),
):

    return onboarding_service.create_onboarding(
        db,
        payload.model_dump(),
    )


@router.get(
    "/requests/{onboarding_id}",
    response_model=OnboardingResponse,
)
def get_onboarding_request(
    onboarding_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):

    onboarding = onboarding_service.get_onboarding(
        db,
        onboarding_id,
    )

    if current_user.role == UserRole.MANAGER:
        if onboarding.manager_email.lower() != current_user.email.lower():
            raise HTTPException(status_code=403, detail="Access denied")
    elif current_user.role != UserRole.HR_ADMIN:
        raise HTTPException(status_code=403, detail="Access denied")

    return onboarding
