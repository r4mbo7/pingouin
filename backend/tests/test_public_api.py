import uuid
from datetime import datetime, timedelta, timezone

from app.extensions import db
from app.models.app import App
from app.models.probe_result import ProbeResult


def make_app(name="Public App", url="https://example.com", is_active=True):
    return App(name=name, url=url, is_active=is_active)


def make_probe(app_id, is_success=True, minutes_ago=1, status_code=200):
    return ProbeResult(
        app_id=app_id,
        probed_at=datetime.now(timezone.utc) - timedelta(minutes=minutes_ago),
        is_success=is_success,
        status_code=status_code if is_success else None,
        response_time_ms=100 if is_success else None,
    )


# --- /api/v1/public/status ---

def test_public_status_requires_no_auth(client):
    response = client.get("/api/v1/public/status")
    assert response.status_code == 200


def test_public_status_empty(client):
    response = client.get("/api/v1/public/status")
    data = response.get_json()
    assert data["apps"] == []
    assert data["summary"]["total_apps"] == 0


def test_public_status_filters_inactive_apps(client, app):
    with app.app_context():
        active = make_app(name="Active", url="https://active.com", is_active=True)
        inactive = make_app(name="Inactive", url="https://inactive.com", is_active=False)
        db.session.add_all([active, inactive])
        db.session.commit()

    response = client.get("/api/v1/public/status")
    data = response.get_json()
    assert len(data["apps"]) == 1
    assert data["apps"][0]["name"] == "Active"


def test_public_status_no_url_in_response(client, app):
    with app.app_context():
        a = make_app()
        db.session.add(a)
        db.session.commit()

    response = client.get("/api/v1/public/status")
    data = response.get_json()
    assert len(data["apps"]) == 1
    assert "url" not in data["apps"][0]


def test_public_status_current_status_up(client, app):
    with app.app_context():
        a = make_app()
        db.session.add(a)
        db.session.flush()
        db.session.add(make_probe(a.id, is_success=True))
        db.session.commit()

    response = client.get("/api/v1/public/status")
    apps = response.get_json()["apps"]
    assert apps[0]["current_status"] == "up"
    assert apps[0]["uptime_24h_pct"] == 100.0


def test_public_status_current_status_down(client, app):
    with app.app_context():
        a = make_app()
        db.session.add(a)
        db.session.flush()
        db.session.add(make_probe(a.id, is_success=False))
        db.session.commit()

    response = client.get("/api/v1/public/status")
    apps = response.get_json()["apps"]
    assert apps[0]["current_status"] == "down"


def test_public_status_unknown_no_probes(client, app):
    with app.app_context():
        a = make_app()
        db.session.add(a)
        db.session.commit()

    response = client.get("/api/v1/public/status")
    apps = response.get_json()["apps"]
    assert apps[0]["current_status"] == "unknown"
    assert apps[0]["uptime_24h_pct"] is None


def test_public_status_summary(client, app):
    with app.app_context():
        a1 = make_app(name="Up", url="https://up.com")
        a2 = make_app(name="Down", url="https://down.com")
        db.session.add_all([a1, a2])
        db.session.flush()
        db.session.add(make_probe(a1.id, is_success=True))
        db.session.add(make_probe(a2.id, is_success=False))
        db.session.commit()

    response = client.get("/api/v1/public/status")
    summary = response.get_json()["summary"]
    assert summary["total_apps"] == 2
    assert summary["apps_up"] == 1
    assert summary["apps_down"] == 1
    assert summary["apps_unknown"] == 0
    # overall_uptime_pct is the average of per-app probe success rates (not apps_up/total)
    # a1: 1/1 = 100%, a2: 0/1 = 0% → average = 50%
    assert summary["overall_uptime_pct"] == 50.0


# --- /api/v1/public/status/<id> (single-app summary) ---


def test_public_app_status_requires_no_auth(client, app):
    with app.app_context():
        a = make_app()
        db.session.add(a)
        db.session.commit()
        app_id = str(a.id)

    response = client.get(f"/api/v1/public/status/{app_id}")
    assert response.status_code == 200


def test_public_app_status_returns_expected_fields(client, app):
    with app.app_context():
        a = make_app()
        db.session.add(a)
        db.session.flush()
        db.session.add(make_probe(a.id, is_success=True))
        db.session.commit()
        app_id = str(a.id)

    response = client.get(f"/api/v1/public/status/{app_id}")
    data = response.get_json()
    assert data["id"] == app_id
    assert data["name"] == "Public App"
    assert data["current_status"] == "up"
    assert data["uptime_24h_pct"] == 100.0
    assert data["last_probed_at"] is not None
    assert "url" not in data


def test_public_app_status_down(client, app):
    with app.app_context():
        a = make_app()
        db.session.add(a)
        db.session.flush()
        db.session.add(make_probe(a.id, is_success=False))
        db.session.commit()
        app_id = str(a.id)

    response = client.get(f"/api/v1/public/status/{app_id}")
    data = response.get_json()
    assert data["current_status"] == "down"


def test_public_app_status_unknown_no_probes(client, app):
    with app.app_context():
        a = make_app()
        db.session.add(a)
        db.session.commit()
        app_id = str(a.id)

    response = client.get(f"/api/v1/public/status/{app_id}")
    data = response.get_json()
    assert data["current_status"] == "unknown"
    assert data["uptime_24h_pct"] is None
    assert data["last_probed_at"] is None


def test_public_app_status_inactive_returns_404(client, app):
    with app.app_context():
        a = make_app(is_active=False)
        db.session.add(a)
        db.session.commit()
        app_id = str(a.id)

    response = client.get(f"/api/v1/public/status/{app_id}")
    assert response.status_code == 404


def test_public_app_status_unknown_id_returns_404(client):
    response = client.get(f"/api/v1/public/status/{uuid.uuid4()}")
    assert response.status_code == 404


# --- /api/v1/public/status/<id>/history ---

def test_public_history_requires_no_auth(client, app):
    with app.app_context():
        a = make_app()
        db.session.add(a)
        db.session.commit()
        app_id = str(a.id)

    response = client.get(f"/api/v1/public/status/{app_id}/history?hours=1")
    assert response.status_code == 200


def test_public_history_returns_slots(client, app):
    with app.app_context():
        a = make_app()
        db.session.add(a)
        db.session.commit()
        app_id = str(a.id)

    response = client.get(f"/api/v1/public/status/{app_id}/history?hours=1")
    data = response.get_json()
    # 1 hour = 2 hourly slots (current hour + previous hour)
    assert 1 <= data["total_slots"] <= 2
    assert data["app_id"] == app_id
    # Verify new slot shape
    slot = data["slots"][0]
    assert "probe_count" in slot
    assert "success_count" in slot
    assert "avg_response_time_ms" in slot
    assert "is_success" not in slot


def test_public_history_inactive_app_returns_404(client, app):
    with app.app_context():
        a = make_app(is_active=False)
        db.session.add(a)
        db.session.commit()
        app_id = str(a.id)

    response = client.get(f"/api/v1/public/status/{app_id}/history?hours=1")
    assert response.status_code == 404


def test_public_history_unknown_id_returns_404(client):
    response = client.get(f"/api/v1/public/status/{uuid.uuid4()}/history")
    assert response.status_code == 404


# --- /api/v1/public/status/<id>/incidents ---


def test_public_incidents_requires_no_auth(client, app):
    with app.app_context():
        a = make_app()
        db.session.add(a)
        db.session.commit()
        app_id = str(a.id)

    response = client.get(f"/api/v1/public/status/{app_id}/incidents?hours=24")
    assert response.status_code == 200


def test_public_incidents_empty(client, app):
    with app.app_context():
        a = make_app()
        db.session.add(a)
        db.session.flush()
        db.session.add(make_probe(a.id, is_success=True, minutes_ago=5))
        db.session.commit()
        app_id = str(a.id)

    response = client.get(f"/api/v1/public/status/{app_id}/incidents?hours=24")
    data = response.get_json()
    assert data["incidents"] == []


def test_public_incidents_returns_failure_runs(client, app):
    with app.app_context():
        a = make_app()
        db.session.add(a)
        db.session.flush()
        db.session.add(make_probe(a.id, is_success=True, minutes_ago=30))
        db.session.add(make_probe(a.id, is_success=False, minutes_ago=25))
        db.session.add(make_probe(a.id, is_success=False, minutes_ago=20))
        db.session.add(make_probe(a.id, is_success=True, minutes_ago=10))
        db.session.commit()
        app_id = str(a.id)

    response = client.get(f"/api/v1/public/status/{app_id}/incidents?hours=24")
    data = response.get_json()
    assert len(data["incidents"]) == 1
    assert data["incidents"][0]["ongoing"] is False


def test_public_incidents_inactive_app_returns_404(client, app):
    with app.app_context():
        a = make_app(is_active=False)
        db.session.add(a)
        db.session.commit()
        app_id = str(a.id)

    response = client.get(f"/api/v1/public/status/{app_id}/incidents?hours=24")
    assert response.status_code == 404


def test_public_incidents_unknown_id_returns_404(client):
    response = client.get(f"/api/v1/public/status/{uuid.uuid4()}/incidents")
    assert response.status_code == 404
