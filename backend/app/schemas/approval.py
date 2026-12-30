
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field

from app.models.onboarding_approval import ApprovalDecision


class ApprovalDecisionRequest(BaseModel):

    decision: ApprovalDecision

    comments: str | None = Field(
        default=None,
        max_length=2000,
    )


class ApprovalResponse(BaseModel):

    model_config = ConfigDict(from_attributes=True)

    id: int

    onboarding_id: int

    approver_user_id: int

    decision: ApprovalDecision

    comments: str | None

    decided_at: datetime
