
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

from sqlalchemy import select

from app.models.department import Department
from app.models.employee_lifecycle_event import EmployeeLifecycleEvent
from app.repositories import employee_repository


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


def create_employee_onboarding(db: Session, data: dict):

    employee_data = {
        key: value
        for key, value in data.items()
        if key != "manager_email"
    }

    manager_email = str(data["manager_email"]).strip().lower()

    # Validate department
    department = db.get(
        Department,
        employee_data["department_id"],
    )

    if not department or not department.is_active:
        raise HTTPException(
            status_code=404,
            detail="Active department not found",
        )

    # Check for duplicate employee
    existing = db.scalar(
        select(Employee).where(
            (Employee.email == employee_data["email"]) |
            (Employee.employee_code == employee_data["employee_code"])
        )
    )

    if existing:
        raise HTTPException(
            status_code=409,
            detail="Employee email or employee code already exists",
        )

    try:
        # 1. Create employee
        employee = employee_repository.create_employee(
            db,
            employee_data,
        )

        # 2. Record employee creation
        db.add(
            EmployeeLifecycleEvent(
                employee_id=employee.id,
                event_type="CREATED",
                description="Employee record created",
                event_metadata={
                    "employee_code": employee.employee_code,
                    "department_id": employee.department_id,
                    "initial_status": employee.status.value,
                },
            )
        )

        # 3. Create onboarding request
        onboarding = onboarding_repository.create_onboarding(
            db,
            {
                "employee_id": employee.id,
                "manager_email": manager_email,
                "status": OnboardingStatus.REQUESTED,
            },
        )

        # 4. Record onboarding lifecycle event
        db.add(
            EmployeeLifecycleEvent(
                employee_id=employee.id,
                event_type="ONBOARDING_REQUESTED",
                description="Employee onboarding request created",
                event_metadata={
                    "onboarding_id": onboarding.id,
                    "manager_email": manager_email,
                },
            )
        )

        # 5. Add event to transactional outbox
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
                    "manager_email": manager_email,
                },
            )
        )

        # 6. Commit everything together
        db.commit()

        db.refresh(employee)
        db.refresh(onboarding)

        return {
            "employee": employee,
            "onboarding": onboarding,
        }

    except IntegrityError:
        db.rollback()

        raise HTTPException(
            status_code=409,
            detail="Employee or onboarding request conflicts with existing data",
        )

    except Exception:
        db.rollback()
        raise