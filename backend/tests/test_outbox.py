
from app.core.config import settings


def test_empty_outbox_returns_no_events(client):

    response = client.post(
        "/api/v1/internal/outbox/claim",
        headers={
            "X-Internal-API-Key": settings.INTERNAL_API_KEY,
        },
    )

    assert response.status_code == 200
    assert response.json()["count"] == 0
    assert response.json()["events"] == []


def test_invalid_claim_limit(client):

    response = client.post(
        "/api/v1/internal/outbox/claim?limit=100",
        headers={
            "X-Internal-API-Key": settings.INTERNAL_API_KEY,
        },
    )

    assert response.status_code == 422
