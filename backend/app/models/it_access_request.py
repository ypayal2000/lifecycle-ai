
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
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


class ITAccessRequestType(str, enum.Enum):
    ONBOARDING = "ONBOARDING"
    ADDITIONAL_ACCESS = "ADDITIONAL_ACCESS"


class ITAccessRequestStatus(str, enum.Enum):
    REQUESTED = "REQUESTED"
    UNDER_REVIEW = "UNDER_REVIEW"
    APPROVED = "APPROVED"
    REJECTED = "REJECTED"
    IN_PROGRESS = "IN_PROGRESS"
    COMPLETED = "COMPLETED"
    FAILED = "FAILED"


class ITAccessRequest(Base):

    __tablename__ = "it_access_requests"

    __table_args__ = (
        UniqueConstraint(
            "onboarding_id",
            name="uq_it_access_requests_onboarding_id",
        ),
    )

    id: Mapped[int] = mapped_column(primary_key=True)

    employee_id: Mapped[int] = mapped_column(
        ForeignKey("employees.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )

    onboarding_id: Mapped[int | None] = mapped_column(
        ForeignKey("onboarding_requests.id", ondelete="RESTRICT"),
        nullable=True,
        index=True,
    )

    request_type: Mapped[ITAccessRequestType] = mapped_column(
        SQLAlchemyEnum(
            ITAccessRequestType,
            values_callable=lambda enum_cls: [
                item.value for item in enum_cls
            ],
            native_enum=False,
            length=30,
        ),
        default=ITAccessRequestType.ADDITIONAL_ACCESS,
        nullable=False,
        index=True,
    )

    status: Mapped[ITAccessRequestStatus] = mapped_column(
        SQLAlchemyEnum(
            ITAccessRequestStatus,
            values_callable=lambda enum_cls: [
                item.value for item in enum_cls
            ],
            native_enum=False,
            length=30,
        ),
        default=ITAccessRequestStatus.REQUESTED,
        nullable=False,
        index=True,
    )

    requested_by_user_id: Mapped[int | None] = mapped_column(
        ForeignKey("users.id", ondelete="RESTRICT"),
        nullable=True,
    )

    reviewed_by_user_id: Mapped[int | None] = mapped_column(
        ForeignKey("users.id", ondelete="RESTRICT"),
        nullable=True,
    )

    comments: Mapped[str | None] = mapped_column(
        Text,
        nullable=True,
    )

    requested_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )

    reviewed_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True),
        nullable=True,
    )

    completed_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True),
        nullable=True,
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )

    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )

    employee: Mapped["Employee"] = relationship(
        "Employee",
        back_populates="it_access_requests",
    )

    onboarding: Mapped["OnboardingRequest | None"] = relationship(
        "OnboardingRequest",
    )

    items: Mapped[list["ITAccessItem"]] = relationship(
        "ITAccessItem",
        back_populates="access_request",
        cascade="all, delete-orphan",
        order_by="ITAccessItem.id",
    )

    audit_events: Mapped[list["ITAccessAudit"]] = relationship(
        "ITAccessAudit",
        back_populates="access_request",
        cascade="all, delete-orphan",
        order_by="ITAccessAudit.occurred_at",
    )
