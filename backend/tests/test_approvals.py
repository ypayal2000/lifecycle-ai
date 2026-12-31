
from app.core.config import settings
from app.core.security import hash_password
from app.models.user import User, UserRole
from app.models.employee import Employee, EmployeeStatus
from app.models.onboarding import OnboardingRequest, OnboardingStatus

# from tests.conftest import TestingSessionLocal


def create_department(client):

    response = client.post(
        "/api/v1/departments",
        json={
            "name": "Engineering",
            "code": "ENG",
        },
    )

    return response.json()["id"]


def create_employee(client, department_id, code, email, headers):

    response = client.post(
        "/api/v1/employees",
        json={
            "employee_code": code,
            "first_name": "Test",
            "last_name": code,
            "email": email,
            "designation": "Software Engineer",
            "department_id": department_id,
            "joining_date": "2027-01-05",
        },
        headers=headers,
    )

    assert response.status_code == 201

    return response.json()["id"]


def create_manager(db, email, employee_id):

    user = User(
        email=email,
        password_hash=hash_password("ManagerTest123"),
        role=UserRole.MANAGER,
        employee_id=employee_id,
    )

    db.add(user)
    db.commit()
    db.refresh(user)

    return user.id


def prepare_approval(client, db, manager_email, headers):

    department_id = create_department(client)

    employee_id = create_employee(
        client,
        department_id,
        "EMP2001",
        "employee@example.com",
        headers,
    )

    manager_employee_id = create_employee(
        client,
        department_id,
        "EMP2002",
        manager_email,
        headers,
    )

    create_manager(
        db,
        manager_email,
        manager_employee_id,
    )

    onboarding = client.post(
        "/api/v1/onboarding/requests",
        json={
            "employee_id": employee_id,
            "manager_email": manager_email,
        },
        headers=headers,
    )

    assert onboarding.status_code == 201

    onboarding_id = onboarding.json()["id"]

    initiated = client.post(
        f"/api/v1/internal/onboarding/{onboarding_id}/initiate",
        headers={
            "X-Internal-API-Key": settings.INTERNAL_API_KEY,
        },
    )

    assert initiated.status_code == 200

    return onboarding_id


def manager_token(client, email):

    response = client.post(
        "/api/v1/auth/login",
        json={
            "email": email,
            "password": "ManagerTest123",
        },
    )

    assert response.status_code == 200

    return response.json()["access_token"]


def test_manager_can_approve_assigned_request(
    client,
    db_session,
    hr_admin_headers,
):

    email = "manager@example.com"

    onboarding_id = prepare_approval(
        client,
        db_session,
        email,
        hr_admin_headers,
    )

    token = manager_token(client, email)

    response = client.post(
        f"/api/v1/approvals/{onboarding_id}/decide",
        headers={
            "Authorization": f"Bearer {token}",
        },
        json={
            "decision": "APPROVED",
            "comments": "Approved by manager",
        },
    )

    assert response.status_code == 200
    assert response.json()["decision"] == "APPROVED"
    db_session.expire_all()
    onboarding = db_session.get(OnboardingRequest, onboarding_id)
    employee = db_session.get(Employee, onboarding.employee_id)
    assert onboarding.status == OnboardingStatus.APPROVED
    assert employee.status == EmployeeStatus.PENDING_ONBOARDING


def test_manager_can_reject_with_reason(
    client,
    db_session,
    hr_admin_headers,
):

    email = "reject-manager@example.com"

    onboarding_id = prepare_approval(
        client,
        db_session,
        email,
        hr_admin_headers,
    )

    token = manager_token(client, email)

    response = client.post(
        f"/api/v1/approvals/{onboarding_id}/decide",
        headers={
            "Authorization": f"Bearer {token}",
        },
        json={
            "decision": "REJECTED",
            "comments": "The hiring request requires further review.",
        },
    )

    assert response.status_code == 200
    assert response.json()["decision"] == "REJECTED"
    db_session.expire_all()
    onboarding = db_session.get(OnboardingRequest, onboarding_id)
    employee = db_session.get(Employee, onboarding.employee_id)
    assert onboarding.status == OnboardingStatus.REJECTED
    assert employee.status == EmployeeStatus.INACTIVE


def test_rejection_requires_reason(
    client,
    db_session,
    hr_admin_headers,
):

    email = "reason-manager@example.com"

    onboarding_id = prepare_approval(
        client,
        db_session,
        email,
        hr_admin_headers,
    )

    token = manager_token(client, email)

    response = client.post(
        f"/api/v1/approvals/{onboarding_id}/decide",
        headers={
            "Authorization": f"Bearer {token}",
        },
        json={
            "decision": "REJECTED",
            "comments": "",
        },
    )

    assert response.status_code == 422


def test_manager_cannot_approve_another_managers_request(
    client,
    db_session,
    hr_admin_headers,
):

    onboarding_id = prepare_approval(
        client,
        db_session,
        "assigned-manager@example.com",
        hr_admin_headers,
    )

    other_department_id = create_department_for_other_manager(client)

    other_employee_id = create_employee(
        client,
        other_department_id,
        "EMP2003",
        "other-manager@example.com",
        hr_admin_headers,
    )

    create_manager(
        db_session,
        "other-manager@example.com",
        other_employee_id,
    )

    token = manager_token(
        client,
        "other-manager@example.com",
    )

    response = client.post(
        f"/api/v1/approvals/{onboarding_id}/decide",
        headers={
            "Authorization": f"Bearer {token}",
        },
        json={
            "decision": "APPROVED",
            "comments": "Trying to approve another manager's request",
        },
    )

    assert response.status_code == 403


def create_department_for_other_manager(client):

    response = client.post(
        "/api/v1/departments",
        json={
            "name": "Finance",
            "code": "FIN",
        },
    )

    return response.json()["id"]


def test_approval_requires_authentication(client):

    response = client.post(
        "/api/v1/approvals/1/decide",
        json={
            "decision": "APPROVED",
            "comments": "Approved",
        },
    )

    assert response.status_code in (401, 403)
