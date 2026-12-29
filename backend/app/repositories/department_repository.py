
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.department import Department


def create_department(db: Session, data: dict):

    department = Department(**data)

    db.add(department)
    db.flush()

    return department


def get_department(db: Session, department_id: int):

    return db.get(Department, department_id)


def get_departments(
    db: Session,
    page: int = 1,
    page_size: int = 20,
):

    query = select(Department).order_by(Department.id.desc())

    total = db.scalar(
        select(func.count()).select_from(Department)
    )

    items = db.scalars(
        query.offset((page - 1) * page_size).limit(page_size)
    ).all()

    return items, total or 0


def update_department(
    db: Session,
    department: Department,
    data: dict,
):

    for key, value in data.items():
        setattr(department, key, value)

    db.flush()

    return department
