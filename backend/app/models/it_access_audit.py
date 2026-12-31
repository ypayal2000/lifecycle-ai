
from datetime import datetime
from typing import Any

from sqlalchemy import (
    DateTime,
    ForeignKey,
    JSON,
    String,
    Text,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


class ITAccessAudit(Base):

    __tablename__ = "it_access_audits"

    id: Mapped[int] = mapped_column(primary_key=True)

    access_request_id: Mapped[int] = mapped_column(
        ForeignKey("it_access_requests.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )

    access_item_id: Mapped[int | None] = mapped_column(
        ForeignKey("it_access_items.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )

    actor_user_id: Mapped[int | None] = mapped_column(
        ForeignKey("users.id", ondelete="RESTRICT"),
        nullable=True,
    )

    action: Mapped[str] = mapped_column(
        String(100),
        nullable=False,
    )

    description: Mapped[str | None] = mapped_column(
        Text,
        nullable=True,
    )

    audit_metadata: Mapped[dict[str, Any] | None] = mapped_column(
        JSON,
        nullable=True,
    )

    occurred_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )

    access_request: Mapped["ITAccessRequest"] = relationship(
        "ITAccessRequest",
        back_populates="audit_events",
    )
