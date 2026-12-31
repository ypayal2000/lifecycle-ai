
import enum
from datetime import date, datetime

from sqlalchemy import (
    Date,
    DateTime,
    Enum as SQLAlchemyEnum,
    ForeignKey,
    Index,
    String,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


class EmployeeStatus(str, enum.Enum):

    PENDING_ONBOARDING = "PENDING_ONBOARDING"
    ACTIVE = "ACTIVE"
    ON_LEAVE = "ON_LEAVE"
    INACTIVE = "INACTIVE"
    TERMINATED = "TERMINATED"


class Employee(Base):

    __tablename__ = "employees"

    __table_args__ = (
        Index("ix_employees_department_status", "department_id", "status"),
    )

    id: Mapped[int] = mapped_column(
        primary_key=True,
        index=True,
    )

    employee_code: Mapped[str] = mapped_column(
        String(30),
        unique=True,
        nullable=False,
        index=True,
    )

    first_name: Mapped[str] = mapped_column(
        String(100),
        nullable=False,
    )

    last_name: Mapped[str] = mapped_column(
        String(100),
        nullable=False,
    )

    email: Mapped[str] = mapped_column(
        String(255),
        unique=True,
        nullable=False,
        index=True,
    )

    designation: Mapped[str] = mapped_column(
        String(150),
        nullable=False,
    )

    department_id: Mapped[int] = mapped_column(
        ForeignKey(
            "departments.id",
            ondelete="RESTRICT",
        ),
        nullable=False,
    )

    status: Mapped[EmployeeStatus] = mapped_column(
        SQLAlchemyEnum(
            EmployeeStatus,
            values_callable=lambda enum_cls: [
                item.value for item in enum_cls
            ],
            native_enum=False,
            length=30,
        ),
        default=EmployeeStatus.PENDING_ONBOARDING,
        nullable=False,
    )

    joining_date: Mapped[date] = mapped_column(
        Date,
        nullable=False,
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

    department: Mapped["Department"] = relationship(
        back_populates="employees",
    )

    lifecycle_events: Mapped[list["EmployeeLifecycleEvent"]] = relationship(
        back_populates="employee",
        cascade="all, delete-orphan",
        order_by="EmployeeLifecycleEvent.occurred_at",
    )

    onboarding_request: Mapped["OnboardingRequest | None"] = relationship(
        back_populates="employee",
        uselist=False,
    )

    it_access_requests: Mapped[list["ITAccessRequest"]] = relationship(
        "ITAccessRequest",
        back_populates="employee",
    )
