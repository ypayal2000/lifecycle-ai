from datetime import date

from app.models.department import Department
from app.models.employee import Employee, EmployeeStatus
from app.services import it_access_service


def create_employee(db_session):
    department = Department(
        name="Engineering",
        code="ENG",
    )
    db_session.add(department)
    db_session.flush()

    employee = Employee(
        employee_code="EMP-AI-01",
        first_name="Test",
        last_name="Employee",
        email="employee-ai@example.com",
        designation="Software Engineer",
        department_id=department.id,
        status=EmployeeStatus.ACTIVE,
        joining_date=date(2027, 1, 5),
    )
    db_session.add(employee)
    db_session.commit()
    return employee


def test_it_admin_can_get_advisory_access_recommendations(
    client,
    db_session,
    it_admin_headers,
    monkeypatch,
):
    employee = create_employee(db_session)
    prompts = []

    async def fake_generate_json_response(prompt, response_schema):
        prompts.append(prompt)
        return (
            '{"summary":"Engineering role recommendation",'
            '"recommendations":[{"application":"GITHUB",'
            '"rationale":"The role includes software development."},'
            '{"application":"github","rationale":"Duplicate suggestion."},'
            '{"application":"slack","rationale":"Team communication."}]}'
        )

    monkeypatch.setattr(
        it_access_service,
        "generate_json_response",
        fake_generate_json_response,
    )

    response = client.post(
        "/api/v1/it-access/recommendations",
        headers=it_admin_headers,
        json={"employee_id": employee.id},
    )

    assert response.status_code == 200
    data = response.json()
    assert data["employee_id"] == employee.id
    assert data["advisory_only"] is True
    assert [
        item["application"] for item in data["recommendations"]
    ] == ["GITHUB", "SLACK"]
    assert data["recommendations"][0]["access_level"] == "STANDARD"
    assert prompts
    assert "employee-ai@example.com" not in prompts[0]
    assert "Test Employee" not in prompts[0]


def test_ai_recommendation_parser_normalizes_and_deduplicates():
    parsed = it_access_service._parse_recommendation_response(
        '{"summary":"Role summary","recommendations":['
        '{"application":"github","rationale":"First."},'
        '{"application":"GITHUB","rationale":"Repeat."}]}'
    )

    assert len(parsed.recommendations) == 1
    assert parsed.recommendations[0].application.value == "GITHUB"
    assert parsed.recommendations[0].access_level == "STANDARD"


def test_access_recommendations_require_it_admin(client):
    response = client.post(
        "/api/v1/it-access/recommendations",
        json={"employee_id": 1},
    )

    assert response.status_code in (401, 403)


def test_access_recommendation_rejects_unknown_employee(
    client,
    it_admin_headers,
):
    response = client.post(
        "/api/v1/it-access/recommendations",
        headers=it_admin_headers,
        json={"employee_id": 99999},
    )

    assert response.status_code == 404


def test_invalid_ai_recommendation_returns_gateway_error(
    client,
    db_session,
    it_admin_headers,
    monkeypatch,
):
    employee = create_employee(db_session)

    async def fake_generate_json_response(prompt, response_schema):
        return "not json"

    monkeypatch.setattr(
        it_access_service,
        "generate_json_response",
        fake_generate_json_response,
    )

    response = client.post(
        "/api/v1/it-access/recommendations",
        headers=it_admin_headers,
        json={"employee_id": employee.id},
    )

    assert response.status_code == 502
