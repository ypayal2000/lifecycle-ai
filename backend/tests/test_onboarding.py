
from app.core.config import settings


def create_department(client):

    response = client.post(
        "/api/v1/departments",
        json={
            "name": "Engineering",
            "code": "ENG",
        },
    )

    return response.json()["id"]


def create_employee(client, department_id, headers):

    response = client.post(
        "/api/v1/employees",
        json={
            "employee_code": "EMP1001",
            "first_name": "Aarav",
            "last_name": "Sharma",
            "email": "aarav@example.com",
            "designation": "Software Engineer",
            "department_id": department_id,
            "joining_date": "2027-01-05",
        },
        headers=headers,
    )

    return response.json()["id"]


def test_create_onboarding_request(client, hr_admin_headers):

    department_id = create_department(client)
    employee_id = create_employee(client, department_id, hr_admin_headers)

    response = client.post(
        "/api/v1/onboarding/requests",
        json={
            "employee_id": employee_id,
            "manager_email": "manager@example.com",
        },
        headers=hr_admin_headers,
    )

    assert response.status_code == 201
    assert response.json()["status"] == "REQUESTED"


def test_duplicate_onboarding_request(client, hr_admin_headers):

    department_id = create_department(client)
    employee_id = create_employee(client, department_id, hr_admin_headers)

    payload = {
        "employee_id": employee_id,
        "manager_email": "manager@example.com",
    }

    first = client.post(
        "/api/v1/onboarding/requests",
        json=payload,
        headers=hr_admin_headers,
    )
    second = client.post(
        "/api/v1/onboarding/requests",
        json=payload,
        headers=hr_admin_headers,
    )

    assert first.status_code == 201
    assert second.status_code == 409


def test_onboarding_employee_not_found(client, hr_admin_headers):

    response = client.post(
        "/api/v1/onboarding/requests",
        json={
            "employee_id": 99999,
            "manager_email": "manager@example.com",
        },
        headers=hr_admin_headers,
    )

    assert response.status_code == 404


def test_hr_can_list_onboarding_requests(client, hr_admin_headers):
    department_id = create_department(client)
    employee_id = create_employee(client, department_id, hr_admin_headers)
    created = client.post(
        "/api/v1/onboarding/requests",
        json={
            "employee_id": employee_id,
            "manager_email": "manager@example.com",
        },
        headers=hr_admin_headers,
    )
    assert created.status_code == 201

    response = client.get(
        "/api/v1/onboarding/requests?page=1&page_size=10",
        headers=hr_admin_headers,
    )

    assert response.status_code == 200
    assert response.json()["total"] == 1
    assert response.json()["items"][0]["employee_id"] == employee_id


def test_onboarding_list_rejects_unauthenticated_request(client):
    response = client.get("/api/v1/onboarding/requests")

    assert response.status_code in (401, 403)


def test_internal_api_requires_authentication(client):

    response = client.post(
        "/api/v1/internal/outbox/claim",
    )

    assert response.status_code == 422


def test_internal_api_rejects_invalid_key(client):

    response = client.post(
        "/api/v1/internal/outbox/claim",
        headers={
            "X-Internal-API-Key": "invalid-key",
        },
    )

    assert response.status_code == 401


def test_outbox_claim_and_acknowledge(client, hr_admin_headers):

    department_id = create_department(client)
    employee_id = create_employee(client, department_id, hr_admin_headers)

    client.post(
        "/api/v1/onboarding/requests",
        json={
            "employee_id": employee_id,
            "manager_email": "manager@example.com",
        },
        headers=hr_admin_headers,
    )

    headers = {
        "X-Internal-API-Key": settings.INTERNAL_API_KEY,
    }

    claim = client.post(
        "/api/v1/internal/outbox/claim",
        headers=headers,
    )

    assert claim.status_code == 200

    events = claim.json()["events"]

    assert len(events) == 1

    event_id = events[0]["id"]

    ack = client.post(
        "/api/v1/internal/outbox/acknowledge",
        headers=headers,
        json={
            "event_id": event_id,
            "success": True,
        },
    )

    assert ack.status_code == 200
    assert ack.json()["status"] == "DELIVERED"
