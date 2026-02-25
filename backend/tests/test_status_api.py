import uuid
from datetime import datetime, timedelta, timezone

import pytest

from app.extensions import db
from app.models.app import App
from app.models.probe_result import ProbeResult


def make_app(name="Status App", url="https://example.com"):
    return App(name=name, url=url, is_active=True)


def make_probe(app_id, is_success=True, minutes_ago=1, status_code=200):
    return ProbeResult(
        app_id=app_id,
        probed_at=datetime.now(timezone.utc) - timedelta(minutes=minutes_ago),
        is_success=is_success,
        status_code=status_code if is_success else None,
        response_time_ms=100 if is_success else None,
    )


def test_status_empty(client, auth_headers):
    response = client.get("/api/v1/status/", headers=auth_headers)
    assert response.status_code == 200
    assert response.get_json() == {"apps": []}


def test_status_with_probes(client, auth_headers, app):
    with app.app_context():
        a = make_app()
        db.session.add(a)
        db.session.flush()
        db.session.add(make_probe(a.id, is_success=True))
        db.session.commit()

    response = client.get("/api/v1/status/", headers=auth_headers)
    assert response.status_code == 200
    apps = response.get_json()["apps"]
    assert len(apps) == 1
    assert apps[0]["current_status"] == "up"
    assert apps[0]["uptime_24h_pct"] == 100.0


def test_status_down_app(client, auth_headers, app):
    with app.app_context():
        a = make_app()
        db.session.add(a)
        db.session.flush()
        db.session.add(make_probe(a.id, is_success=False))
        db.session.commit()

    response = client.get("/api/v1/status/", headers=auth_headers)
    apps = response.get_json()["apps"]
    assert apps[0]["current_status"] == "down"


def test_status_unknown_no_probes(client, auth_headers, app):
    with app.app_context():
        a = make_app()
        db.session.add(a)
        db.session.commit()

    response = client.get("/api/v1/status/", headers=auth_headers)
    apps = response.get_json()["apps"]
    assert apps[0]["current_status"] == "unknown"
    assert apps[0]["uptime_24h_pct"] is None


def test_summary_empty(client, auth_headers):
    response = client.get("/api/v1/status/summary", headers=auth_headers)
    assert response.status_code == 200
    data = response.get_json()
    assert data["total_apps"] == 0
    assert data["apps_up"] == 0


def test_summary_counts(client, auth_headers, app):
    with app.app_context():
        a1 = make_app(name="Up App", url="https://up.com")
        a2 = make_app(name="Down App", url="https://down.com")
        db.session.add_all([a1, a2])
        db.session.flush()
        db.session.add(make_probe(a1.id, is_success=True))
        db.session.add(make_probe(a2.id, is_success=False))
        db.session.commit()

    response = client.get("/api/v1/status/summary", headers=auth_headers)
    data = response.get_json()
    assert data["total_apps"] == 2
    assert data["apps_up"] == 1
    assert data["apps_down"] == 1


def test_history_returns_slots(client, auth_headers, app):
    with app.app_context():
        a = make_app()
        db.session.add(a)
        db.session.commit()
        app_id = str(a.id)

    response = client.get(
        f"/api/v1/status/{app_id}/history?hours=1", headers=auth_headers
    )
    assert response.status_code == 200
    data = response.get_json()
    # 1 hour = 60 minutes = ~60 slots (may vary by 1 due to timing)
    assert 59 <= data["total_slots"] <= 62
    assert data["app_id"] == app_id


def test_history_48h_slot_count(client, auth_headers, app):
    with app.app_context():
        a = make_app()
        db.session.add(a)
        db.session.commit()
        app_id = str(a.id)

    response = client.get(
        f"/api/v1/status/{app_id}/history?hours=48", headers=auth_headers
    )
    data = response.get_json()
    # 48 hours * 60 minutes = 2880 slots (±1 for timing)
    assert 2879 <= data["total_slots"] <= 2882


def test_history_null_slots_no_data(client, auth_headers, app):
    with app.app_context():
        a = make_app()
        db.session.add(a)
        db.session.commit()
        app_id = str(a.id)

    response = client.get(
        f"/api/v1/status/{app_id}/history?hours=1", headers=auth_headers
    )
    data = response.get_json()
    # All slots should have null is_success since no probes exist
    null_slots = [s for s in data["slots"] if s["is_success"] is None]
    assert len(null_slots) == data["total_slots"]
    assert data["uptime_pct"] is None


def test_history_unknown_app(client, auth_headers):
    response = client.get(
        f"/api/v1/status/{uuid.uuid4()}/history", headers=auth_headers
    )
    assert response.status_code == 404
