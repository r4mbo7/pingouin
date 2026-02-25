from datetime import datetime, timedelta, timezone
from unittest.mock import patch

import pytest

from app.extensions import db
from app.models.app import App
from app.models.probe_result import ProbeResult
from app.services.mailer import send_daily_recap


def make_probe(app_id, is_success=True, minutes_ago=30):
    return ProbeResult(
        app_id=app_id,
        probed_at=datetime.now(timezone.utc) - timedelta(minutes=minutes_ago),
        is_success=is_success,
        status_code=200 if is_success else None,
        response_time_ms=100 if is_success else None,
    )


def test_daily_recap_sends_email(app):
    with app.app_context():
        a = App(name="My App", url="https://example.com", is_active=True)
        db.session.add(a)
        db.session.flush()
        for i in range(10):
            db.session.add(make_probe(a.id, is_success=True, minutes_ago=i * 10))
        db.session.commit()

        with patch("app.services.mailer.mail") as mock_mail:
            send_daily_recap()
            mock_mail.send.assert_called_once()
            msg = mock_mail.send.call_args[0][0]
            assert app.config["RECAP_EMAIL_TO"] in msg.recipients


def test_daily_recap_calculates_uptime_correctly(app):
    with app.app_context():
        a = App(name="Uptime App", url="https://uptime.com", is_active=True)
        db.session.add(a)
        db.session.flush()
        # 8 successes, 2 failures = 80% uptime
        for i in range(8):
            db.session.add(make_probe(a.id, is_success=True, minutes_ago=i * 5))
        for i in range(2):
            db.session.add(make_probe(a.id, is_success=False, minutes_ago=100 + i * 5))
        db.session.commit()

        with patch("app.services.mailer.mail") as mock_mail:
            send_daily_recap()
            msg = mock_mail.send.call_args[0][0]
            assert "80.0%" in msg.body


def test_daily_recap_no_active_apps(app):
    with app.app_context():
        with patch("app.services.mailer.mail") as mock_mail:
            send_daily_recap()
            mock_mail.send.assert_called_once()
            msg = mock_mail.send.call_args[0][0]
            assert "No active apps" in msg.body


def test_daily_recap_skips_inactive_apps(app):
    with app.app_context():
        a = App(name="Inactive App", url="https://inactive.com", is_active=False)
        db.session.add(a)
        db.session.flush()
        db.session.add(make_probe(a.id))
        db.session.commit()

        with patch("app.services.mailer.mail") as mock_mail:
            send_daily_recap()
            msg = mock_mail.send.call_args[0][0]
            assert "Inactive App" not in msg.body
