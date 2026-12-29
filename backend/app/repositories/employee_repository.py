
from sqlalchemy import func, select
from sqlalchemy.orm import Session, joinedload

from app.models.employee import Employee


def create_employee(db: Session, data: dict):

    employee = Employee(**data)

    db.add(employee)
    db.flush()

    return employee


def get_employee(db: Session, employee_id: int):

    statement = (
        select(Employee)
        .options(joinedload(Employee.department))
        .where(Employee.id == employee_id)
    )

    return db.scalars(statement).unique().first()


def get_employees(
    db: Session,
    page: int = 1,
    page_size: int = 20,
    department_id: int | None = None,
    status=None,
):

    query = select(Employee).options(
        joinedload(Employee.department)
    )

    count_query = select(func.count()).select_from(Employee)

    if department_id is not None:
        query = query.where(Employee.department_id == department_id)
        count_query = count_query.where(
            Employee.department_id == department_id
        )

    if status is not None:
        query = query.where(Employee.status == status)
        count_query = count_query.where(Employee.status == status)

    query = (
        query
        .order_by(Employee.id.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    )

    items = db.scalars(query).unique().all()
    total = db.scalar(count_query) or 0

    return items, total


def update_employee(
    db: Session,
    employee: Employee,
    data: dict,
):

    for key, value in data.items():
        setattr(employee, key, value)

    db.flush()

    return employee
