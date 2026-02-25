def test_login_success(client):
    response = client.post(
        "/api/v1/auth/login",
        json={"username": "admin", "password": "testpassword"},
    )
    assert response.status_code == 200
    data = response.get_json()
    assert "access_token" in data
    assert data["token_type"] == "bearer"


def test_login_wrong_password(client):
    response = client.post(
        "/api/v1/auth/login",
        json={"username": "admin", "password": "wrongpassword"},
    )
    assert response.status_code == 401
    assert "error" in response.get_json()


def test_login_wrong_username(client):
    response = client.post(
        "/api/v1/auth/login",
        json={"username": "hacker", "password": "testpassword"},
    )
    assert response.status_code == 401


def test_login_missing_fields(client):
    response = client.post("/api/v1/auth/login", json={})
    assert response.status_code == 400
    assert "error" in response.get_json()


def test_login_missing_password(client):
    response = client.post("/api/v1/auth/login", json={"username": "admin"})
    assert response.status_code == 400


def test_protected_without_token(client):
    response = client.get("/api/v1/apps/")
    assert response.status_code == 401


def test_protected_with_invalid_token(client):
    response = client.get(
        "/api/v1/apps/", headers={"Authorization": "Bearer garbage.token.here"}
    )
    assert response.status_code == 422
