
from app.core.security import hash_password
from app.models.user import User, UserRole


def test_login_and_get_current_user(client, db_session):

    # Create the test user in the same database
    # used by the FastAPI test client.
    user = User(
        email="hr-auth-test@company.com",
        password_hash=hash_password("TestPassword123"),
        role=UserRole.HR_ADMIN,
        employee_id=None,
        is_active=True,
    )

    db_session.add(user)
    db_session.commit()

    # Test login.
    login_response = client.post(
        "/api/v1/auth/login",
        json={
            "email": "hr-auth-test@company.com",
            "password": "TestPassword123",
        },
    )

    assert login_response.status_code == 200

    token = login_response.json()["access_token"]

    # Test current-user endpoint.
    profile_response = client.get(
        "/api/v1/auth/me",
        headers={
            "Authorization": f"Bearer {token}",
        },
    )

    assert profile_response.status_code == 200

    data = profile_response.json()

    assert data["email"] == "hr-auth-test@company.com"
    assert data["role"] == "HR_ADMIN"
    assert data["is_active"] is True

    # Sensitive information must not be exposed.
    assert "password_hash" not in data


def test_current_user_requires_authentication(client):

    response = client.get("/api/v1/auth/me")

    assert response.status_code in (401, 403)


def test_current_user_rejects_invalid_token(client):

    response = client.get(
        "/api/v1/auth/me",
        headers={
            "Authorization": "Bearer invalid-token",
        },
    )

    assert response.status_code == 401
