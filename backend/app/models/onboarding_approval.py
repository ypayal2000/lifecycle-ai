
import enum
from datetime import datetime

from sqlalchemy import (
    DateTime,
    Enum as SQLAlchemyEnum,
    ForeignKey,
    String,
    Text,
    UniqueConstraint,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


class ApprovalDecision(str, enum.Enum):

    APPROVED = "APPROVED"
    REJECTED = "REJECTED"


class OnboardingApproval(Base):

    __tablename__ = "onboarding_approvals"

    __table_args__ = (
        UniqueConstraint(
            "onboarding_id",
            name="uq_onboarding_approval_request",
        ),
    )

    id: Mapped[int] = mapped_column(primary_key=True)

    onboarding_id: Mapped[int] = mapped_column(
        ForeignKey("onboarding_requests.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )

    approver_user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )

    decision: Mapped[ApprovalDecision] = mapped_column(
        SQLAlchemyEnum(
            ApprovalDecision,
            values_callable=lambda enum_cls: [
                item.value for item in enum_cls
            ],
            native_enum=False,
            length=20,
        ),
        nullable=False,
    )

    comments: Mapped[str | None] = mapped_column(
        Text,
        nullable=True,
    )

    decided_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )
