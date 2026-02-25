import uuid

import pytest

from app.extensions import db
from app.models.app import App
from app.models.probe_result import ProbeResult


def make_app(name="Test App", url="https://example.com", is_active=True):
    return App(name=name, url=url, is_active=is_active)


def test_create_app_success(client, auth_headers):
    response = client.post(
        "/api/v1/apps/",
        json={"name": "My Service", "url": "https://example.com"},
        headers=auth_headers,
    )
    assert response.status_code == 201
    data = response.get_json()["app"]
    assert data["name"] == "My Service"
    assert data["url"] == "https://example.com"
    assert data["is_active"] is True
    assert "id" in data


def test_create_app_duplicate_name(client, auth_headers):
    client.post(
        "/api/v1/apps/",
        json={"name": "Dupe", "url": "https://example.com"},
        headers=auth_headers,
    )
    response = client.post(
        "/api/v1/apps/",
        json={"name": "Dupe", "url": "https://other.com"},
        headers=auth_headers,
    )
    assert response.status_code == 409


def test_create_app_missing_name(client, auth_headers):
    response = client.post(
        "/api/v1/apps/",
        json={"url": "https://example.com"},
        headers=auth_headers,
    )
    assert response.status_code == 400


def test_create_app_invalid_url(client, auth_headers):
    response = client.post(
        "/api/v1/apps/",
        json={"name": "Bad URL App", "url": "not-a-url"},
        headers=auth_headers,
    )
    assert response.status_code == 400


def test_list_apps_empty(client, auth_headers):
    response = client.get("/api/v1/apps/", headers=auth_headers)
    assert response.status_code == 200
    assert response.get_json() == {"apps": []}


def test_list_apps_returns_all(client, auth_headers, app):
    with app.app_context():
        for i in range(3):
            db.session.add(make_app(name=f"App {i}", url=f"https://app{i}.com"))
        db.session.commit()

    response = client.get("/api/v1/apps/", headers=auth_headers)
    assert response.status_code == 200
    assert len(response.get_json()["apps"]) == 3


def test_get_app(client, auth_headers, app):
    with app.app_context():
        a = make_app()
        db.session.add(a)
        db.session.commit()
        app_id = str(a.id)

    response = client.get(f"/api/v1/apps/{app_id}", headers=auth_headers)
    assert response.status_code == 200
    assert response.get_json()["app"]["id"] == app_id


def test_get_app_not_found(client, auth_headers):
    response = client.get(f"/api/v1/apps/{uuid.uuid4()}", headers=auth_headers)
    assert response.status_code == 404


def test_update_app_name(client, auth_headers, app):
    with app.app_context():
        a = make_app()
        db.session.add(a)
        db.session.commit()
        app_id = str(a.id)

    response = client.put(
        f"/api/v1/apps/{app_id}",
        json={"name": "Updated Name"},
        headers=auth_headers,
    )
    assert response.status_code == 200
    assert response.get_json()["app"]["name"] == "Updated Name"


def test_update_app_not_found(client, auth_headers):
    response = client.put(
        f"/api/v1/apps/{uuid.uuid4()}",
        json={"name": "New Name"},
        headers=auth_headers,
    )
    assert response.status_code == 404


def test_update_app_duplicate_name(client, auth_headers, app):
    with app.app_context():
        a1 = make_app(name="App One", url="https://one.com")
        a2 = make_app(name="App Two", url="https://two.com")
        db.session.add_all([a1, a2])
        db.session.commit()
        a2_id = str(a2.id)

    response = client.put(
        f"/api/v1/apps/{a2_id}",
        json={"name": "App One"},
        headers=auth_headers,
    )
    assert response.status_code == 409


def test_delete_app(client, auth_headers, app):
    with app.app_context():
        a = make_app()
        db.session.add(a)
        db.session.commit()
        app_id = str(a.id)

    response = client.delete(f"/api/v1/apps/{app_id}", headers=auth_headers)
    assert response.status_code == 204

    get_response = client.get(f"/api/v1/apps/{app_id}", headers=auth_headers)
    assert get_response.status_code == 404


def test_delete_app_cascades_probe_results(client, auth_headers, app):
    from datetime import datetime, timezone

    with app.app_context():
        a = make_app()
        db.session.add(a)
        db.session.flush()
        result = ProbeResult(
            app_id=a.id,
            probed_at=datetime.now(timezone.utc),
            is_success=True,
            status_code=200,
            response_time_ms=100,
        )
        db.session.add(result)
        db.session.commit()
        app_id = str(a.id)

    client.delete(f"/api/v1/apps/{app_id}", headers=auth_headers)

    with app.app_context():
        count = ProbeResult.query.count()
        assert count == 0


def test_delete_app_not_found(client, auth_headers):
    response = client.delete(f"/api/v1/apps/{uuid.uuid4()}", headers=auth_headers)
    assert response.status_code == 404
