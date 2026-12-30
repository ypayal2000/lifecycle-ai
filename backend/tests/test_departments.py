
def test_create_department(client):

    response = client.post(
        "/api/v1/departments",
        json={
            "name": "Engineering",
            "code": "ENG",
            "description": "Software engineering department",
        },
    )

    assert response.status_code == 201

    data = response.json()

    assert data["name"] == "Engineering"
    assert data["code"] == "ENG"
    assert data["is_active"] is True


def test_duplicate_department(client):

    payload = {
        "name": "Engineering",
        "code": "ENG",
    }

    first = client.post(
        "/api/v1/departments",
        json=payload,
    )

    second = client.post(
        "/api/v1/departments",
        json=payload,
    )

    assert first.status_code == 201
    assert second.status_code == 409


def test_list_departments(client):

    client.post(
        "/api/v1/departments",
        json={
            "name": "Human Resources",
            "code": "HR",
        },
    )

    response = client.get("/api/v1/departments")

    assert response.status_code == 200
    assert response.json()["total"] == 1
