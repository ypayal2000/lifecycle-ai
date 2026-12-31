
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


class ITApplication(str, enum.Enum):
    GOOGLE_WORKSPACE = "GOOGLE_WORKSPACE"
    GITHUB = "GITHUB"
    SLACK = "SLACK"
    JIRA = "JIRA"


class ITAccessItemStatus(str, enum.Enum):
    PENDING = "PENDING"
    APPROVED = "APPROVED"
    REJECTED = "REJECTED"
    IN_PROGRESS = "IN_PROGRESS"
    PROVISIONED = "PROVISIONED"
    FAILED = "FAILED"
    REVOKED = "REVOKED"


class ITAccessItem(Base):

    __tablename__ = "it_access_items"

    __table_args__ = (
        UniqueConstraint(
            "access_request_id",
            "application",
            name="uq_it_access_item_request_application",
        ),
    )

    id: Mapped[int] = mapped_column(primary_key=True)

    access_request_id: Mapped[int] = mapped_column(
        ForeignKey("it_access_requests.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )

    application: Mapped[ITApplication] = mapped_column(
        SQLAlchemyEnum(
            ITApplication,
            values_callable=lambda enum_cls: [
                item.value for item in enum_cls
            ],
            native_enum=False,
            length=30,
        ),
        nullable=False,
    )

    access_level: Mapped[str] = mapped_column(
        String(100),
        nullable=False,
        default="STANDARD",
    )

    status: Mapped[ITAccessItemStatus] = mapped_column(
        SQLAlchemyEnum(
            ITAccessItemStatus,
            values_callable=lambda enum_cls: [
                item.value for item in enum_cls
            ],
            native_enum=False,
            length=30,
        ),
        default=ITAccessItemStatus.PENDING,
        nullable=False,
        index=True,
    )

    external_account_id: Mapped[str | None] = mapped_column(
        String(255),
        nullable=True,
    )

    provisioning_reference: Mapped[str | None] = mapped_column(
        String(255),
        nullable=True,
    )

    error_message: Mapped[str | None] = mapped_column(
        Text,
        nullable=True,
    )

    provisioned_at: Mapped[datetime | None] = mapped_column(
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

    access_request: Mapped["ITAccessRequest"] = relationship(
        "ITAccessRequest",
        back_populates="items",
    )
