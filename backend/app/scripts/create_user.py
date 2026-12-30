
import getpass
import re

from sqlalchemy import select

from app.core.database import SessionLocal
from app.core.security import hash_password
from app.models.employee import Employee
from app.models.user import User, UserRole


def main():

    email = input("User email: ").strip().lower()

    role_value = input(
        "Role (HR_ADMIN / MANAGER / IT_ADMIN): "
    ).strip().upper()

    try:
        role = UserRole(role_value)
    except ValueError:
        raise SystemExit("Invalid role")

    password = getpass.getpass("Password: ")
    confirm = getpass.getpass("Confirm password: ")

    if password != confirm:
        raise SystemExit("Passwords do not match")

    if len(password) < 12:
        raise SystemExit("Password must contain at least 12 characters")

    if not re.search(r"[A-Z]", password):
        raise SystemExit("Password must contain an uppercase letter")

    if not re.search(r"[a-z]", password):
        raise SystemExit("Password must contain a lowercase letter")

    if not re.search(r"\d", password):
        raise SystemExit("Password must contain a number")

    employee_id = input(
        "Associated employee ID (leave blank if none): "
    ).strip()

    with SessionLocal() as db:

        existing = db.scalar(
            select(User).where(User.email == email)
        )

        if existing:
            raise SystemExit("User already exists")

        linked_employee_id = None

        if employee_id:

            linked_employee_id = int(employee_id)

            employee = db.get(Employee, linked_employee_id)

            if not employee:
                raise SystemExit("Employee not found")

            if employee.email.lower() != email:
                raise SystemExit(
                    "User email must match the associated employee email"
                )

        user = User(
            email=email,
            password_hash=hash_password(password),
            role=role,
            employee_id=linked_employee_id,
        )

        db.add(user)
        db.commit()

        print("User created successfully.")
        print(f"User ID: {user.id}")
        print(f"Role: {user.role.value}")


if __name__ == "__main__":
    main()
