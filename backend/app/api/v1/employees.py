
from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models.employee import EmployeeStatus
from app.schemas.employee import (
    EmployeeCreate,
    EmployeeUpdate,
    EmployeeResponse,
    EmployeeListResponse,
)
from app.services import employee_service
from app.api.dependencies import require_roles
from app.models.user import UserRole
from app.schemas.onboarding import (
    EmployeeOnboardingCreate,
    EmployeeOnboardingResponse,
)
from app.services import onboarding_service


router = APIRouter(
    prefix="/employees",
    tags=["Employees"],
)

@router.post(
    "/onboard",
    response_model=EmployeeOnboardingResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_employee_with_onboarding(
    payload: EmployeeOnboardingCreate,
    db: Session = Depends(get_db),
    current_user=Depends(require_roles(UserRole.HR_ADMIN)),
):
    return onboarding_service.create_employee_onboarding(
        db,
        payload.model_dump(),
    )

@router.post(
    "",
    response_model=EmployeeResponse,
    status_code=status.HTTP_201_CREATED,
)

def create_employee(
    payload: EmployeeCreate,
    db: Session = Depends(get_db),
    current_user=Depends(require_roles(UserRole.HR_ADMIN)),
):

    return employee_service.create_employee(
        db,
        payload.model_dump(),
    )


@router.get(
    "",
    response_model=EmployeeListResponse,
)
def list_employees(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    department_id: int | None = Query(default=None, gt=0),
    status_filter: EmployeeStatus | None = Query(
        default=None,
        alias="status",
    ),
    db: Session = Depends(get_db),
):

    items, total = employee_service.get_employees(
        db,
        page,
        page_size,
        department_id,
        status_filter,
    )

    return {
        "items": items,
        "total": total,
        "page": page,
        "page_size": page_size,
    }


@router.get(
    "/{employee_id}",
    response_model=EmployeeResponse,
)
def get_employee(
    employee_id: int,
    db: Session = Depends(get_db),
):

    return employee_service.get_employee(
        db, employee_id
    )


@router.patch(
    "/{employee_id}",
    response_model=EmployeeResponse,
)
def update_employee(
    employee_id: int,
    payload: EmployeeUpdate,
    db: Session = Depends(get_db),
):

    return employee_service.update_employee(
        db,
        employee_id,
        payload.model_dump(exclude_unset=True),
    )


@router.post(
    "/{employee_id}/deactivate",
    response_model=EmployeeResponse,
)
def deactivate_employee(
    employee_id: int,
    db: Session = Depends(get_db),
):

    return employee_service.deactivate_employee(
        db, employee_id
    )
