
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator

from app.models.it_access_request import ITAccessRequestStatus
from app.models.it_access_item import (
    ITApplication,
    ITAccessItemStatus,
)
from app.models.it_access_request import ITAccessRequestType


class ITAccessItemResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    access_request_id: int
    application: ITApplication
    access_level: str
    status: ITAccessItemStatus
    external_account_id: str | None
    provisioning_reference: str | None
    error_message: str | None
    provisioned_at: datetime | None
    created_at: datetime
    updated_at: datetime


class ITAccessRequestResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    employee_id: int
    onboarding_id: int | None
    status: ITAccessRequestStatus
    requested_by_user_id: int | None
    reviewed_by_user_id: int | None
    comments: str | None
    requested_at: datetime
    reviewed_at: datetime | None
    completed_at: datetime | None
    created_at: datetime
    updated_at: datetime
    items: list[ITAccessItemResponse] = []


class ITAccessReviewRequest(BaseModel):
    status: ITAccessItemStatus

    comments: str | None = Field(
        default=None,
        max_length=2000,
    )


class ITAccessProvisioningUpdate(BaseModel):
    status: ITAccessItemStatus

    external_account_id: str | None = Field(
        default=None,
        max_length=255,
    )

    provisioning_reference: str | None = Field(
        default=None,
        max_length=255,
    )

    error_message: str | None = None


class ITAccessAuditResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    access_request_id: int
    access_item_id: int | None
    actor_user_id: int | None
    action: str
    description: str | None
    audit_metadata: dict | None
    occurred_at: datetime


class ITAccessItemCreate(BaseModel):
    application: ITApplication

    access_level: str = Field(
        default="STANDARD",
        min_length=1,
        max_length=100,
    )


class ITAccessRequestCreate(BaseModel):
    employee_id: int

    request_type: ITAccessRequestType = (
        ITAccessRequestType.ADDITIONAL_ACCESS
    )

    comments: str | None = Field(
        default=None,
        max_length=2000,
    )

    items: list[ITAccessItemCreate] = Field(
        min_length=1,
        max_length=4,
    )


class ITAccessRecommendationItem(BaseModel):
    application: ITApplication
    rationale: str = Field(min_length=1, max_length=500)
    access_level: Literal["STANDARD"] = "STANDARD"


class ITAccessRecommendationModelOutput(BaseModel):
    summary: str = Field(min_length=1, max_length=1000)
    recommendations: list[ITAccessRecommendationItem] = Field(
        min_length=0,
        max_length=4,
    )

    @model_validator(mode="after")
    def validate_unique_applications(self):
        applications = [item.application for item in self.recommendations]
        if len(applications) != len(set(applications)):
            raise ValueError("Recommendations must use unique applications")
        return self


class ITAccessRecommendationResponse(ITAccessRecommendationModelOutput):
    employee_id: int
    designation: str
    department: str
    model: str
    advisory_only: bool = True


class ITAccessRecommendationRequest(BaseModel):
    employee_id: int = Field(gt=0)
