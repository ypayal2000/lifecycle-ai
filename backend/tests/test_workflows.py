from app.models.outbox_event import OutboxEvent, OutboxStatus


def test_hr_can_list_workflow_outbox(client, db_session, hr_admin_headers):
    db_session.add(
        OutboxEvent(
            event_type="employee.onboarding.requested.v1",
            aggregate_type="onboarding",
            aggregate_id=7,
            payload={"private": "not returned"},
            status=OutboxStatus.PENDING,
        )
    )
    db_session.commit()

    response = client.get(
        "/api/v1/workflows/outbox",
        headers=hr_admin_headers,
    )

    assert response.status_code == 200
    data = response.json()
    assert data["total"] == 1
    assert data["items"][0]["event_type"] == "employee.onboarding.requested.v1"
    assert "payload" not in data["items"][0]


def test_workflow_monitor_requires_authorized_role(client, manager_headers):
    response = client.get(
        "/api/v1/workflows/outbox",
        headers=manager_headers,
    )

    assert response.status_code == 403
