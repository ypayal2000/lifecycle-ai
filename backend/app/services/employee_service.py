
from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models.department import Department
from app.models.employee import Employee, EmployeeStatus
from app.models.employee_lifecycle_event import EmployeeLifecycleEvent
from app.repositories import employee_repository


def create_employee(db: Session, data: dict):

    department = db.get(Department, data["department_id"])

    if not department or not department.is_active:
        raise HTTPException(
            status_code=404,
            detail="Active department not found",
        )

    existing = db.scalar(
        select(Employee).where(
            (Employee.email == data["email"]) |
            (Employee.employee_code == data["employee_code"])
        )
    )

    if existing:
        raise HTTPException(
            status_code=409,
            detail="Employee email or employee code already exists",
        )

    try:
        employee = employee_repository.create_employee(db, data)

        event = EmployeeLifecycleEvent(
            employee_id=employee.id,
            event_type="CREATED",
            description="Employee record created",
            event_metadata={
                "employee_code": employee.employee_code,
                "department_id": employee.department_id,
                "initial_status": employee.status.value,
            },
        )

        db.add(event)
        db.commit()
        db.refresh(employee)

        return employee

    except IntegrityError:
        db.rollback()

        raise HTTPException(
            status_code=409,
            detail="Employee email or employee code already exists",
        )


def get_employee(db: Session, employee_id: int):

    employee = employee_repository.get_employee(
        db, employee_id
    )

    if not employee:
        raise HTTPException(status_code=404, detail="Employee not found")

    return employee


def get_employees(
    db: Session,
    page: int,
    page_size: int,
    department_id: int | None = None,
    status: EmployeeStatus | None = None,
):

    return employee_repository.get_employees(
        db,
        page,
        page_size,
        department_id,
        status,
    )


def update_employee(db: Session, employee_id: int, data: dict):

    employee = get_employee(db, employee_id)

    changes = {
        key: value
        for key, value in data.items()
        if value is not None
    }

    if "department_id" in changes:
        department = db.get(Department, changes["department_id"])

        if not department or not department.is_active:
            raise HTTPException(
                status_code=404,
                detail="Active department not found",
            )

    if "email" in changes:
        existing = db.scalar(
            select(Employee).where(
                Employee.email == changes["email"],
                Employee.id != employee_id,
            )
        )

        if existing:
            raise HTTPException(
                status_code=409,
                detail="Email already belongs to another employee",
            )

    previous_status = employee.status
    previous_department = employee.department_id

    try:
        employee = employee_repository.update_employee(
            db, employee, changes
        )

        if "status" in changes and changes["status"] != previous_status:
            db.add(
                EmployeeLifecycleEvent(
                    employee_id=employee.id,
                    event_type="STATUS_CHANGED",
                    description="Employee status updated",
                    event_metadata={
                        "previous_status": previous_status.value,
                        "new_status": changes["status"].value,
                    },
                )
            )

        if (
            "department_id" in changes
            and changes["department_id"] != previous_department
        ):
            db.add(
                EmployeeLifecycleEvent(
                    employee_id=employee.id,
                    event_type="DEPARTMENT_CHANGED",
                    description="Employee department updated",
                    event_metadata={
                        "previous_department_id": previous_department,
                        "new_department_id": changes["department_id"],
                    },
                )
            )

        db.commit()
        db.refresh(employee)

        return employee

    except IntegrityError:
        db.rollback()

        raise HTTPException(
            status_code=409,
            detail="Employee update conflicts with existing data",
        )


def deactivate_employee(db: Session, employee_id: int):

    employee = get_employee(db, employee_id)

    if employee.status == EmployeeStatus.TERMINATED:
        raise HTTPException(
            status_code=409,
            detail="Terminated employees cannot be deactivated",
        )

    if employee.status == EmployeeStatus.INACTIVE:
        return employee

    previous_status = employee.status

    employee.status = EmployeeStatus.INACTIVE

    db.add(
        EmployeeLifecycleEvent(
            employee_id=employee.id,
            event_type="DEACTIVATED",
            description="Employee marked inactive",
            event_metadata={
                "previous_status": previous_status.value,
                "new_status": EmployeeStatus.INACTIVE.value,
            },
        )
    )

    db.commit()
    db.refresh(employee)

    return employee
