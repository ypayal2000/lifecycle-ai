
import re
from datetime import date, datetime

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    field_validator,
)

from app.models.employee import EmployeeStatus


class EmployeeCreate(BaseModel):

    employee_code: str = Field(min_length=2, max_length=30)
    first_name: str = Field(min_length=1, max_length=100)
    last_name: str = Field(min_length=1, max_length=100)
    email: str = Field(max_length=255)
    designation: str = Field(min_length=2, max_length=150)
    department_id: int = Field(gt=0)
    joining_date: date

    @field_validator("email")
    @classmethod
    def validate_email(cls, value: str) -> str:

        value = value.strip().lower()

        pattern = r"^[^@\s]+@[^@\s]+\.[^@\s]+$"

        if not re.match(pattern, value):
            raise ValueError("Invalid email address")

        return value

    @field_validator("employee_code")
    @classmethod
    def normalize_employee_code(cls, value: str) -> str:
        return value.strip().upper()


class EmployeeUpdate(BaseModel):

    first_name: str | None = Field(default=None, min_length=1, max_length=100)
    last_name: str | None = Field(default=None, min_length=1, max_length=100)
    email: str | None = Field(default=None, max_length=255)
    designation: str | None = Field(default=None, min_length=2, max_length=150)
    department_id: int | None = Field(default=None, gt=0)
    joining_date: date | None = None
    status: EmployeeStatus | None = None

    @field_validator("email")
    @classmethod
    def validate_email(cls, value: str | None) -> str | None:

        if value is None:
            return value

        value = value.strip().lower()

        if not re.match(r"^[^@\s]+@[^@\s]+\.[^@\s]+$", value):
            raise ValueError("Invalid email address")

        return value


class EmployeeResponse(BaseModel):

    model_config = ConfigDict(from_attributes=True)

    id: int
    employee_code: str
    first_name: str
    last_name: str
    email: str
    designation: str
    department_id: int
    status: EmployeeStatus
    joining_date: date
    created_at: datetime
    updated_at: datetime


class EmployeeListResponse(BaseModel):

    items: list[EmployeeResponse]
    total: int
    page: int
    page_size: int
