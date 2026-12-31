
from datetime import datetime

from pydantic import BaseModel, ConfigDict, EmailStr, Field

from app.models.onboarding import OnboardingStatus
from app.schemas.employee import EmployeeCreate, EmployeeResponse


class OnboardingCreate(BaseModel):

    employee_id: int = Field(gt=0)

    manager_email: EmailStr


class OnboardingResponse(BaseModel):

    model_config = ConfigDict(from_attributes=True)

    id: int
    employee_id: int
    manager_email: str
    status: OnboardingStatus
    rejection_reason: str | None
    requested_at: datetime
    approved_at: datetime | None
    started_at: datetime | None
    completed_at: datetime | None
    created_at: datetime
    updated_at: datetime


class EmployeeOnboardingCreate(EmployeeCreate):

    manager_email: EmailStr


class EmployeeOnboardingResponse(BaseModel):

    employee: EmployeeResponse
    onboarding: OnboardingResponse


class OnboardingListItem(BaseModel):
    id: int
    employee_id: int
    employee_code: str
    employee_name: str
    employee_email: EmailStr
    designation: str
    department_id: int
    manager_email: EmailStr
    status: OnboardingStatus
    requested_at: datetime
    updated_at: datetime


class OnboardingListResponse(BaseModel):
    items: list[OnboardingListItem]
    total: int
    page: int
    page_size: int
