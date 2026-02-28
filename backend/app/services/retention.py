import os
from datetime import datetime, timedelta, timezone

from app.extensions import db
from app.models.probe_result import ProbeResult


def delete_old_probe_results():
    days = int(os.environ.get("PROBE_RESULT_RETENTION_DAYS", 8))
    # Use timezone-aware datetime to match DateTime(timezone=True) column
    cutoff = datetime.now(timezone.utc) - timedelta(days=days)
    # Bulk DELETE bypasses ORM session — safe since ProbeResult has no dependent child models.
    deleted = ProbeResult.query.filter(ProbeResult.probed_at < cutoff).delete(synchronize_session=False)
    db.session.commit()
    return deleted  # useful for logging; idempotent: re-running returns 0
