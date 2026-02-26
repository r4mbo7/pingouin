from datetime import datetime, timedelta, timezone

from app.extensions import db
from app.models.app import App
from app.models.probe_result import ProbeResult
from app.services.retention import delete_old_probe_results


def make_app():
    return App(name="Retention App", url="https://example.com", is_active=True)


def make_probe(app_id, days_ago=1, is_success=True):
    return ProbeResult(
        app_id=app_id,
        probed_at=datetime.now(timezone.utc) - timedelta(days=days_ago),
        is_success=is_success,
        status_code=200 if is_success else None,
        response_time_ms=50 if is_success else None,
    )


def test_retention_deletes_old_results(app, monkeypatch):
    monkeypatch.setenv("PROBE_RESULT_RETENTION_DAYS", "3")
    with app.app_context():
        a = make_app()
        db.session.add(a)
        db.session.flush()
        # 2 old probes (4 days ago) + 1 recent probe (1 day ago)
        db.session.add(make_probe(a.id, days_ago=4))
        db.session.add(make_probe(a.id, days_ago=5))
        db.session.add(make_probe(a.id, days_ago=1))
        db.session.commit()

        deleted = delete_old_probe_results()

        assert deleted == 2
        remaining = ProbeResult.query.filter_by(app_id=a.id).count()
        assert remaining == 1


def test_retention_idempotent(app, monkeypatch):
    monkeypatch.setenv("PROBE_RESULT_RETENTION_DAYS", "3")
    with app.app_context():
        a = make_app()
        db.session.add(a)
        db.session.flush()
        db.session.add(make_probe(a.id, days_ago=4))
        db.session.commit()

        first = delete_old_probe_results()
        second = delete_old_probe_results()

        assert first == 1
        assert second == 0


def test_retention_keeps_recent_results(app, monkeypatch):
    monkeypatch.setenv("PROBE_RESULT_RETENTION_DAYS", "3")
    with app.app_context():
        a = make_app()
        db.session.add(a)
        db.session.flush()
        db.session.add(make_probe(a.id, days_ago=1))
        db.session.add(make_probe(a.id, days_ago=2))
        db.session.commit()

        deleted = delete_old_probe_results()

        assert deleted == 0
        assert ProbeResult.query.count() == 2


def test_retention_respects_env_var(app, monkeypatch):
    monkeypatch.setenv("PROBE_RESULT_RETENTION_DAYS", "7")
    with app.app_context():
        a = make_app()
        db.session.add(a)
        db.session.flush()
        # This probe is 5 days old — would be deleted with 3-day retention but kept with 7-day
        db.session.add(make_probe(a.id, days_ago=5))
        db.session.commit()

        deleted = delete_old_probe_results()

        assert deleted == 0
