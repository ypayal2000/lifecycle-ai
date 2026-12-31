from datetime import date

from app.models.department import Department
from app.models.employee import Employee, EmployeeStatus
from app.models.it_access_item import ITAccessItem, ITAccessItemStatus, ITApplication
from app.models.it_access_request import ITAccessRequest, ITAccessRequestStatus, ITAccessRequestType
from app.models.onboarding import OnboardingRequest, OnboardingStatus


def test_it_admin_can_load_additional_access_request_with_no_onboarding_id(
    client,
    db_session,
    it_admin_headers,
):
    department = Department(name="Operations", code="OPS")
    db_session.add(department)
    db_session.flush()
    employee = Employee(
        employee_code="IT-REQ-01",
        first_name="Access",
        last_name="Test",
        email="access-test@example.com",
        designation="Operations Analyst",
        department_id=department.id,
        status=EmployeeStatus.ACTIVE,
        joining_date=date(2027, 1, 5),
    )
    db_session.add(employee)
    db_session.flush()
    request = ITAccessRequest(
        employee_id=employee.id,
        onboarding_id=None,
        request_type=ITAccessRequestType.ADDITIONAL_ACCESS,
        status=ITAccessRequestStatus.REQUESTED,
    )
    db_session.add(request)
    db_session.flush()
    db_session.add(
        ITAccessItem(
            access_request_id=request.id,
            application=ITApplication.GITHUB,
            status=ITAccessItemStatus.PENDING,
        )
    )
    db_session.commit()

    response = client.get("/api/v1/it-access/", headers=it_admin_headers)

    assert response.status_code == 200
    assert response.json()[0]["onboarding_id"] is None
    assert response.json()[0]["items"][0]["application"] == "GITHUB"


def test_rejected_onboarding_access_marks_employee_inactive(
    client,
    db_session,
    it_admin_headers,
):
    department = Department(name="Finance", code="FIN")
    db_session.add(department)
    db_session.flush()
    employee = Employee(
        employee_code="IT-REQ-02",
        first_name="Pending",
        last_name="Onboarding",
        email="pending-onboarding@example.com",
        designation="Analyst",
        department_id=department.id,
        status=EmployeeStatus.PENDING_ONBOARDING,
        joining_date=date(2027, 1, 5),
    )
    db_session.add(employee)
    db_session.flush()
    onboarding = OnboardingRequest(
        employee_id=employee.id,
        manager_email="manager@example.com",
        status=OnboardingStatus.APPROVED,
    )
    db_session.add(onboarding)
    db_session.flush()
    request = ITAccessRequest(
        employee_id=employee.id,
        onboarding_id=onboarding.id,
        request_type=ITAccessRequestType.ONBOARDING,
        status=ITAccessRequestStatus.UNDER_REVIEW,
    )
    db_session.add(request)
    db_session.flush()
    item = ITAccessItem(
        access_request_id=request.id,
        application=ITApplication.GITHUB,
        status=ITAccessItemStatus.PENDING,
    )
    db_session.add(item)
    db_session.commit()

    response = client.post(
        f"/api/v1/it-access/{request.id}/items/{item.id}/review",
        headers=it_admin_headers,
        json={"status": "REJECTED", "comments": "Not required for this role."},
    )

    assert response.status_code == 200
    db_session.expire_all()
    assert db_session.get(Employee, employee.id).status == EmployeeStatus.INACTIVE
    assert db_session.get(OnboardingRequest, onboarding.id).status == OnboardingStatus.FAILED


def test_completed_onboarding_provisioning_activates_employee(
    client,
    db_session,
    it_admin_headers,
):
    department = Department(name="Product", code="PROD")
    db_session.add(department)
    db_session.flush()
    employee = Employee(
        employee_code="IT-REQ-03",
        first_name="Complete",
        last_name="Onboarding",
        email="complete-onboarding@example.com",
        designation="Product Engineer",
        department_id=department.id,
        status=EmployeeStatus.PENDING_ONBOARDING,
        joining_date=date(2027, 1, 5),
    )
    db_session.add(employee)
    db_session.flush()
    onboarding = OnboardingRequest(
        employee_id=employee.id,
        manager_email="manager@example.com",
        status=OnboardingStatus.APPROVED,
    )
    db_session.add(onboarding)
    db_session.flush()
    request = ITAccessRequest(
        employee_id=employee.id,
        onboarding_id=onboarding.id,
        request_type=ITAccessRequestType.ONBOARDING,
        status=ITAccessRequestStatus.APPROVED,
    )
    db_session.add(request)
    db_session.flush()
    provisioned_item = ITAccessItem(
        access_request_id=request.id,
        application=ITApplication.GITHUB,
        status=ITAccessItemStatus.PROVISIONED,
        external_account_id="github-user-1",
    )
    rejected_item = ITAccessItem(
        access_request_id=request.id,
        application=ITApplication.SLACK,
        status=ITAccessItemStatus.REJECTED,
    )
    final_item = ITAccessItem(
        access_request_id=request.id,
        application=ITApplication.JIRA,
        status=ITAccessItemStatus.APPROVED,
    )
    db_session.add_all([provisioned_item, rejected_item, final_item])
    db_session.commit()

    response = client.patch(
        f"/api/v1/it-access/{request.id}/items/{final_item.id}/provisioning",
        headers=it_admin_headers,
        json={
            "status": "PROVISIONED",
            "external_account_id": "jira-user-1",
        },
    )

    assert response.status_code == 200
    db_session.expire_all()
    assert db_session.get(Employee, employee.id).status == EmployeeStatus.ACTIVE
    assert db_session.get(OnboardingRequest, onboarding.id).status == OnboardingStatus.COMPLETED
