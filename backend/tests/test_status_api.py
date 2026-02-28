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
    # 1 hour = 2 hourly slots (current hour + previous hour)
    assert 1 <= data["total_slots"] <= 2
    assert data["app_id"] == app_id
    # Verify new slot shape
    slot = data["slots"][0]
    assert "probe_count" in slot
    assert "success_count" in slot
    assert "avg_response_time_ms" in slot
    assert "is_success" not in slot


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
    # 48 hours = 49 hourly slots (±1 for timing)
    assert 48 <= data["total_slots"] <= 50


def test_history_24h_slot_count(client, auth_headers, app):
    with app.app_context():
        a = make_app()
        db.session.add(a)
        db.session.commit()
        app_id = str(a.id)

    response = client.get(
        f"/api/v1/status/{app_id}/history?hours=24", headers=auth_headers
    )
    data = response.get_json()
    # 24 hours = 25 hourly slots (±1 for timing)
    assert 24 <= data["total_slots"] <= 26


def test_history_no_data_slots(client, auth_headers, app):
    with app.app_context():
        a = make_app()
        db.session.add(a)
        db.session.commit()
        app_id = str(a.id)

    response = client.get(
        f"/api/v1/status/{app_id}/history?hours=1", headers=auth_headers
    )
    data = response.get_json()
    # All slots should have probe_count=0 since no probes exist
    empty_slots = [s for s in data["slots"] if s["probe_count"] == 0]
    assert len(empty_slots) == data["total_slots"]
    assert data["uptime_pct"] is None


def test_history_with_probes_aggregation(client, auth_headers, app):
    with app.app_context():
        a = make_app()
        db.session.add(a)
        db.session.flush()
        # Add probes in the current hour: 2 success, 1 failure
        db.session.add(make_probe(a.id, is_success=True, minutes_ago=5))
        db.session.add(make_probe(a.id, is_success=True, minutes_ago=10))
        db.session.add(make_probe(a.id, is_success=False, minutes_ago=15))
        db.session.commit()
        app_id = str(a.id)

    response = client.get(
        f"/api/v1/status/{app_id}/history?hours=1", headers=auth_headers
    )
    data = response.get_json()
    # Find the slot with data
    probed_slots = [s for s in data["slots"] if s["probe_count"] > 0]
    assert len(probed_slots) == 1
    assert probed_slots[0]["probe_count"] == 3
    assert probed_slots[0]["success_count"] == 2
    assert probed_slots[0]["avg_response_time_ms"] is not None
    # uptime = 2/3 * 100 = 66.67
    assert data["uptime_pct"] == 66.67


def test_history_unknown_app(client, auth_headers):
    response = client.get(
        f"/api/v1/status/{uuid.uuid4()}/history", headers=auth_headers
    )
    assert response.status_code == 404


# --- /api/v1/status/<id>/incidents ---


def test_incidents_empty(client, auth_headers, app):
    """No failures → empty incidents list."""
    with app.app_context():
        a = make_app()
        db.session.add(a)
        db.session.flush()
        db.session.add(make_probe(a.id, is_success=True, minutes_ago=5))
        db.session.commit()
        app_id = str(a.id)

    response = client.get(
        f"/api/v1/status/{app_id}/incidents?hours=24", headers=auth_headers
    )
    assert response.status_code == 200
    data = response.get_json()
    assert data["app_id"] == app_id
    assert data["incidents"] == []


def test_incidents_single_outage(client, auth_headers, app):
    """One contiguous failure run → one incident."""
    with app.app_context():
        a = make_app()
        db.session.add(a)
        db.session.flush()
        # success → failure × 3 → success
        db.session.add(make_probe(a.id, is_success=True, minutes_ago=30))
        db.session.add(make_probe(a.id, is_success=False, minutes_ago=25))
        db.session.add(make_probe(a.id, is_success=False, minutes_ago=20))
        db.session.add(make_probe(a.id, is_success=False, minutes_ago=15))
        db.session.add(make_probe(a.id, is_success=True, minutes_ago=10))
        db.session.commit()
        app_id = str(a.id)

    response = client.get(
        f"/api/v1/status/{app_id}/incidents?hours=24", headers=auth_headers
    )
    data = response.get_json()
    assert len(data["incidents"]) == 1
    assert data["incidents"][0]["ongoing"] is False


def test_incidents_two_outages_same_hour(client, auth_headers, app):
    """Two separate failure runs within the same hour → two incidents."""
    with app.app_context():
        a = make_app()
        db.session.add(a)
        db.session.flush()
        # First outage
        db.session.add(make_probe(a.id, is_success=True, minutes_ago=50))
        db.session.add(make_probe(a.id, is_success=False, minutes_ago=45))
        db.session.add(make_probe(a.id, is_success=False, minutes_ago=40))
        # Recovery
        db.session.add(make_probe(a.id, is_success=True, minutes_ago=35))
        # Second outage
        db.session.add(make_probe(a.id, is_success=False, minutes_ago=20))
        db.session.add(make_probe(a.id, is_success=False, minutes_ago=15))
        # Recovery
        db.session.add(make_probe(a.id, is_success=True, minutes_ago=10))
        db.session.commit()
        app_id = str(a.id)

    response = client.get(
        f"/api/v1/status/{app_id}/incidents?hours=24", headers=auth_headers
    )
    data = response.get_json()
    assert len(data["incidents"]) == 2
    assert data["incidents"][0]["ongoing"] is False
    assert data["incidents"][1]["ongoing"] is False


def test_incidents_ongoing(client, auth_headers, app):
    """Last probe is a failure → ongoing incident."""
    with app.app_context():
        a = make_app()
        db.session.add(a)
        db.session.flush()
        db.session.add(make_probe(a.id, is_success=True, minutes_ago=20))
        db.session.add(make_probe(a.id, is_success=False, minutes_ago=10))
        db.session.add(make_probe(a.id, is_success=False, minutes_ago=5))
        db.session.commit()
        app_id = str(a.id)

    response = client.get(
        f"/api/v1/status/{app_id}/incidents?hours=24", headers=auth_headers
    )
    data = response.get_json()
    assert len(data["incidents"]) == 1
    assert data["incidents"][0]["ongoing"] is True


def test_incidents_unknown_app(client, auth_headers):
    response = client.get(
        f"/api/v1/status/{uuid.uuid4()}/incidents", headers=auth_headers
    )
    assert response.status_code == 404
