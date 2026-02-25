from datetime import datetime, timezone
from unittest.mock import MagicMock

import pytest
import responses as responses_lib

from app.extensions import db
from app.models.app import App
from app.models.probe_result import ProbeResult
from app.services.prober import probe_all_apps, probe_app


def make_app(url="https://example.com", is_active=True):
    return App(name="Test", url=url, is_active=is_active)


@responses_lib.activate
def test_probe_success_200(app):
    responses_lib.add(responses_lib.GET, "https://example.com", status=200)
    with app.app_context():
        a = make_app()
        result = probe_app(a)
        assert result.is_success is True
        assert result.status_code == 200
        assert result.response_time_ms is not None
        assert result.error_message is None


@responses_lib.activate
def test_probe_failure_500(app):
    responses_lib.add(responses_lib.GET, "https://example.com", status=500)
    with app.app_context():
        a = make_app()
        result = probe_app(a)
        assert result.is_success is False
        assert result.status_code == 500
        assert result.error_message is None


@responses_lib.activate
def test_probe_failure_404(app):
    responses_lib.add(responses_lib.GET, "https://example.com", status=404)
    with app.app_context():
        a = make_app()
        result = probe_app(a)
        assert result.is_success is False
        assert result.status_code == 404


@responses_lib.activate
def test_probe_timeout(app):
    import requests.exceptions

    responses_lib.add(
        responses_lib.GET,
        "https://example.com",
        body=requests.exceptions.Timeout(),
    )
    with app.app_context():
        a = make_app()
        result = probe_app(a)
        assert result.is_success is False
        assert result.status_code is None
        assert "timed out" in result.error_message.lower()


@responses_lib.activate
def test_probe_connection_error(app):
    import requests.exceptions

    responses_lib.add(
        responses_lib.GET,
        "https://example.com",
        body=requests.exceptions.ConnectionError("refused"),
    )
    with app.app_context():
        a = make_app()
        result = probe_app(a)
        assert result.is_success is False
        assert result.status_code is None
        assert result.error_message is not None


@responses_lib.activate
def test_probe_all_apps_skips_inactive(app):
    responses_lib.add(responses_lib.GET, "https://active.com", status=200)
    with app.app_context():
        active = App(name="Active", url="https://active.com", is_active=True)
        inactive = App(name="Inactive", url="https://inactive.com", is_active=False)
        db.session.add_all([active, inactive])
        db.session.commit()

        count = probe_all_apps()
        assert count == 1
        assert ProbeResult.query.count() == 1
        result = ProbeResult.query.first()
        assert result.app_id == active.id


@responses_lib.activate
def test_probe_all_apps_commits_results(app):
    for i in range(3):
        responses_lib.add(responses_lib.GET, f"https://app{i}.com", status=200)

    with app.app_context():
        for i in range(3):
            db.session.add(App(name=f"App{i}", url=f"https://app{i}.com", is_active=True))
        db.session.commit()

        count = probe_all_apps()
        assert count == 3
        assert ProbeResult.query.count() == 3
