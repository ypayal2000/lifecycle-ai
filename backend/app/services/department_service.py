
from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models.department import Department
from app.repositories import department_repository


def create_department(db: Session, data: dict):

    normalized = {
        **data,
        "name": data["name"].strip(),
        "code": data["code"].strip().upper(),
    }

    existing = db.scalar(
        select(Department).where(
            (Department.name == normalized["name"]) |
            (Department.code == normalized["code"])
        )
    )

    if existing:
        raise HTTPException(
            status_code=409,
            detail="Department name or code already exists",
        )

    try:
        department = department_repository.create_department(
            db, normalized
        )

        db.commit()
        db.refresh(department)

        return department

    except IntegrityError:
        db.rollback()

        raise HTTPException(
            status_code=409,
            detail="Department name or code already exists",
        )


def update_department(db: Session, department_id: int, data: dict):

    department = department_repository.get_department(
        db, department_id
    )

    if not department:
        raise HTTPException(status_code=404, detail="Department not found")

    changes = {key: value for key, value in data.items() if value is not None}

    if "name" in changes:
        changes["name"] = changes["name"].strip()

    if "code" in changes:
        changes["code"] = changes["code"].strip().upper()

    for key in ("name", "code"):
        if key in changes:
            existing = db.scalar(
                select(Department).where(
                    getattr(Department, key) == changes[key],
                    Department.id != department_id,
                )
            )

            if existing:
                raise HTTPException(
                    status_code=409,
                    detail=f"Department {key} already exists",
                )

    try:
        department = department_repository.update_department(
            db, department, changes
        )

        db.commit()
        db.refresh(department)

        return department

    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="Duplicate department")


def get_department(db: Session, department_id: int):

    department = department_repository.get_department(
        db, department_id
    )

    if not department:
        raise HTTPException(status_code=404, detail="Department not found")

    return department


def get_departments(db: Session, page: int, page_size: int):

    return department_repository.get_departments(
        db, page, page_size
    )
