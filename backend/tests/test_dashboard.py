from datetime import date

from app.models.department import Department
from app.models.employee import Employee, EmployeeStatus
from app.models.employee_lifecycle_event import EmployeeLifecycleEvent
from app.models.onboarding import OnboardingRequest, OnboardingStatus
from app.models.outbox_event import OutboxEvent
from app.models.outbox_event import OutboxStatus


def add_employee(db_session, code, email, status):
    department = db_session.query(Department).filter_by(code="ENG").one_or_none()
    if department is None:
        department = Department(name="Engineering", code="ENG")
        db_session.add(department)
        db_session.flush()

    employee = Employee(
        employee_code=code,
        first_name="Test",
        last_name=code,
        email=email,
        designation="Software Engineer",
        department_id=department.id,
        status=status,
        joining_date=date(2027, 1, 5),
    )
    db_session.add(employee)
    db_session.flush()
    return employee


def test_dashboard_summary_uses_live_hr_database_counts(
    client,
    db_session,
    hr_admin_headers,
):
    active = add_employee(
        db_session,
        "DASH001",
        "active-dashboard@example.com",
        EmployeeStatus.ACTIVE,
    )
    pending = add_employee(
        db_session,
        "DASH002",
        "pending-dashboard@example.com",
        EmployeeStatus.PENDING_ONBOARDING,
    )
    db_session.add(
        OnboardingRequest(
            employee_id=pending.id,
            manager_email="manager-test@company.com",
            status=OnboardingStatus.PENDING_APPROVAL,
        )
    )
    db_session.add(
        EmployeeLifecycleEvent(
            employee_id=active.id,
            event_type="CREATED",
            description="Employee record created",
        )
    )
    db_session.add(
        OutboxEvent(
            event_type="test.dashboard.event.v1",
            aggregate_type="onboarding",
            aggregate_id=1,
            payload={"test": True},
            status=OutboxStatus.PENDING,
        )
    )
    db_session.commit()

    response = client.get(
        "/api/v1/dashboard/summary",
        headers=hr_admin_headers,
    )

    assert response.status_code == 200
    data = response.json()
    cards = {card["label"]: card["value"] for card in data["cards"]}
    assert data["role"] == "HR_ADMIN"
    assert cards["Total employees"] == 2
    assert cards["Active employees"] == 1
    assert cards["Pending onboarding"] == 1
    assert cards["Pending approvals"] == 1
    assert data["recent_activity"][0]["title"] == "Test DASH001"


def test_dashboard_summary_is_authenticated(client):
    response = client.get("/api/v1/dashboard/summary")

    assert response.status_code in (401, 403)


def test_manager_dashboard_only_counts_assigned_requests(
    client,
    db_session,
    manager_headers,
):
    employee = add_employee(
        db_session,
        "DASH003",
        "manager-dashboard@example.com",
        EmployeeStatus.PENDING_ONBOARDING,
    )
    db_session.add(
        OnboardingRequest(
            employee_id=employee.id,
            manager_email="manager-test@company.com",
            status=OnboardingStatus.PENDING_APPROVAL,
        )
    )
    db_session.commit()

    response = client.get(
        "/api/v1/dashboard/summary",
        headers=manager_headers,
    )

    assert response.status_code == 200
    cards = {card["label"]: card["value"] for card in response.json()["cards"]}
    assert cards["Assigned requests"] == 1
    assert cards["Pending decisions"] == 1
