
from fastapi import HTTPException
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models.employee import Employee, EmployeeStatus
from app.models.employee_lifecycle_event import EmployeeLifecycleEvent
from app.models.onboarding import (
    OnboardingRequest,
    OnboardingStatus,
)
from app.models.outbox_event import OutboxEvent
from app.repositories import onboarding_repository


def create_onboarding(db: Session, data: dict):

    employee = db.get(Employee, data["employee_id"])

    if not employee:
        raise HTTPException(
            status_code=404,
            detail="Employee not found",
        )

    if employee.status != EmployeeStatus.PENDING_ONBOARDING:
        raise HTTPException(
            status_code=409,
            detail="Employee is not eligible for onboarding",
        )

    existing = onboarding_repository.get_onboarding_by_employee(
        db,
        employee.id,
    )

    if existing:
        raise HTTPException(
            status_code=409,
            detail="Onboarding request already exists",
        )

    try:
        onboarding = onboarding_repository.create_onboarding(
            db,
            {
                "employee_id": employee.id,
                "manager_email": str(data["manager_email"]).lower(),
                "status": OnboardingStatus.REQUESTED,
            },
        )

        db.flush()

        db.add(
            EmployeeLifecycleEvent(
                employee_id=employee.id,
                event_type="ONBOARDING_REQUESTED",
                description="Employee onboarding request created",
                event_metadata={
                    "onboarding_id": onboarding.id,
                    "manager_email": str(data["manager_email"]).lower(),
                },
            )
        )

        db.add(
            OutboxEvent(
                event_type="employee.onboarding.requested.v1",
                aggregate_type="onboarding",
                aggregate_id=onboarding.id,
                payload={
                    "event_type": "employee.onboarding.requested.v1",
                    "onboarding_id": onboarding.id,
                    "employee_id": employee.id,
                    "employee_code": employee.employee_code,
                    "employee_name": (
                        f"{employee.first_name} {employee.last_name}"
                    ),
                    "employee_email": employee.email,
                    "department_id": employee.department_id,
                    "designation": employee.designation,
                    "manager_email": str(data["manager_email"]).lower(),
                },
            )
        )

        db.commit()
        db.refresh(onboarding)

        return onboarding

    except IntegrityError:
        db.rollback()

        raise HTTPException(
            status_code=409,
            detail="Onboarding request already exists or conflicts with data",
        )


def get_onboarding(db: Session, onboarding_id: int):

    onboarding = onboarding_repository.get_onboarding(
        db,
        onboarding_id,
    )

    if not onboarding:
        raise HTTPException(
            status_code=404,
            detail="Onboarding request not found",
        )

    return onboarding
