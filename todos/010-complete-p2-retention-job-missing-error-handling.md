---
status: complete
priority: p2
issue_id: "010"
tags: [code-review, quality, python, scheduler]
dependencies: []
---

# Retention Job Has No Error Handling or Logging

## Problem Statement

`retention_job()` in `scheduler/jobs.py` has no try/except and logs nothing. APScheduler silently swallows job exceptions (logs at ERROR but does not notify). If retention fails (bad env var, DB connection error, lock timeout), it is skipped at 3am with no observable signal. Disk usage grows unbounded. The return value (rows deleted) is also never logged, so there is no operational confirmation that retention is actually running.

## Findings

- `backend/app/scheduler/jobs.py` lines 17-23: no logging, no error handling
- `backend/app/services/retention.py` line 9: `int(os.environ.get(...))` raises `ValueError` on invalid env var — unhandled in the job wrapper
- Compare with `probe_all_apps_job` which also lacks this — but retention failure has higher impact (unbounded table growth)
- **Agent:** kieran-python-reviewer (P2)

## Proposed Solution

```python
import logging

logger = logging.getLogger(__name__)

def retention_job(app) -> None:
    from app.services.retention import delete_old_probe_results
    with app.app_context():
        try:
            deleted = delete_old_probe_results()
            logger.info("Retention job completed: deleted %d probe result(s).", deleted)
        except Exception:
            logger.exception("Retention job failed.")
            raise  # re-raise so APScheduler marks the execution as failed
```

Also add guard in `delete_old_probe_results`:
```python
raw = os.environ.get("PROBE_RESULT_RETENTION_DAYS", "3")
try:
    days = int(raw)
except ValueError:
    raise ValueError(f"PROBE_RESULT_RETENTION_DAYS must be a positive integer, got: {raw!r}")
if days < 1:
    raise ValueError(f"PROBE_RESULT_RETENTION_DAYS must be >= 1, got: {days}")
```

## Technical Details

**Affected files:**
- `backend/app/scheduler/jobs.py`
- `backend/app/services/retention.py`

## Acceptance Criteria

- [ ] Retention job logs rows deleted on success
- [ ] Retention job logs exception on failure and re-raises
- [ ] Invalid `PROBE_RESULT_RETENTION_DAYS` env var raises a descriptive `ValueError`
- [ ] `days < 1` is rejected with a descriptive error

## Work Log

- 2026-02-26: Identified by kieran-python-reviewer (P2) during v1 release review
