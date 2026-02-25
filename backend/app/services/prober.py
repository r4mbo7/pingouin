import time
from datetime import datetime, timezone

import requests as http_requests

from app.extensions import db
from app.models.app import App
from app.models.probe_result import ProbeResult

PROBE_TIMEOUT_SECONDS = 10


def probe_app(app: App) -> ProbeResult:
    start = time.monotonic()
    try:
        response = http_requests.get(
            app.url, timeout=PROBE_TIMEOUT_SECONDS, allow_redirects=True
        )
        elapsed_ms = int((time.monotonic() - start) * 1000)
        is_success = 200 <= response.status_code < 300
        return ProbeResult(
            app_id=app.id,
            probed_at=datetime.now(timezone.utc),
            is_success=is_success,
            status_code=response.status_code,
            response_time_ms=elapsed_ms,
            error_message=None,
        )
    except http_requests.exceptions.Timeout:
        return ProbeResult(
            app_id=app.id,
            probed_at=datetime.now(timezone.utc),
            is_success=False,
            status_code=None,
            response_time_ms=None,
            error_message="Connection timed out",
        )
    except http_requests.exceptions.RequestException as e:
        return ProbeResult(
            app_id=app.id,
            probed_at=datetime.now(timezone.utc),
            is_success=False,
            status_code=None,
            response_time_ms=None,
            error_message=str(e)[:500],
        )


def probe_all_apps() -> int:
    apps = App.query.filter_by(is_active=True).all()
    for app in apps:
        result = probe_app(app)
        db.session.add(result)
    db.session.commit()
    return len(apps)
