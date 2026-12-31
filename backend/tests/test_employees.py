
def create_department(client):

    response = client.post(
        "/api/v1/departments",
        json={
            "name": "Engineering",
            "code": "ENG",
        },
    )

    return response.json()["id"]


def create_employee_payload(department_id):

    return {
        "employee_code": "EMP001",
        "first_name": "Rahul",
        "last_name": "Sharma",
        "email": "rahul@example.com",
        "designation": "Software Engineer",
        "department_id": department_id,
        "joining_date": "2026-12-29",
    }


def test_create_employee(client, hr_admin_headers):

    department_id = create_department(client)

    response = client.post(
        "/api/v1/employees",
        json=create_employee_payload(department_id),
        headers=hr_admin_headers,
    )

    assert response.status_code == 201

    data = response.json()

    assert data["employee_code"] == "EMP001"
    assert data["email"] == "rahul@example.com"
    assert data["status"] == "PENDING_ONBOARDING"


def test_list_employees(client, hr_admin_headers):

    department_id = create_department(client)

    client.post(
        "/api/v1/employees",
        json=create_employee_payload(department_id),
        headers=hr_admin_headers,
    )

    response = client.get("/api/v1/employees")

    assert response.status_code == 200
    assert response.json()["total"] == 1


def test_duplicate_employee_email(client, hr_admin_headers):

    department_id = create_department(client)

    payload = create_employee_payload(department_id)

    first = client.post(
        "/api/v1/employees",
        json=payload,
        headers=hr_admin_headers,
    )

    payload["employee_code"] = "EMP002"

    second = client.post(
        "/api/v1/employees",
        json=payload,
        headers=hr_admin_headers,
    )

    assert first.status_code == 201
    assert second.status_code == 409


def test_employee_deactivation(client, hr_admin_headers):

    department_id = create_department(client)

    response = client.post(
        "/api/v1/employees",
        json=create_employee_payload(department_id),
        headers=hr_admin_headers,
    )

    employee_id = response.json()["id"]

    deactivation = client.post(
        f"/api/v1/employees/{employee_id}/deactivate"
    )

    assert deactivation.status_code == 200
    assert deactivation.json()["status"] == "INACTIVE"


def test_employee_not_found(client):

    response = client.get("/api/v1/employees/99999")

    assert response.status_code == 404


def test_employee_invalid_department(client, hr_admin_headers):

    response = client.post(
        "/api/v1/employees",
        json=create_employee_payload(99999),
        headers=hr_admin_headers,
    )

    assert response.status_code == 404
