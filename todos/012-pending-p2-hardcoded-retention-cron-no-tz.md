---
status: pending
priority: p2
issue_id: "012"
tags: [code-review, architecture, scheduler, python]
dependencies: []
---

# Retention Cron Hardcoded at 3am with No Timezone Awareness

## Problem Statement

`CronTrigger(hour=3, minute=0)` fires at 3:00am in whatever timezone the host system uses. Unlike `daily_recap_job` which reads `RECAP_HOUR`/`RECAP_MINUTE` from config, the retention job is not configurable. A server in UTC+9 runs retention at peak UTC traffic hours. Users cannot change the time without editing source code.

## Findings

- `backend/app/scheduler/jobs.py` lines 44-51: hardcoded `hour=3, minute=0`, no `timezone` param
- `backend/app/scheduler/jobs.py` lines 28-44: `daily_recap_job` uses `flask_app.config['RECAP_HOUR']` — inconsistent pattern
- `backend/app/config.py`: no `RETENTION_HOUR`/`RETENTION_MINUTE` config vars
- `.env.example`: no retention schedule vars documented
- **Agent:** architecture-strategist (P2)

## Proposed Solution

Follow the existing `RECAP_HOUR`/`RECAP_MINUTE` pattern:

In `backend/app/config.py`:
```python
PROBE_RESULT_RETENTION_HOUR = int(os.environ.get("RETENTION_HOUR", 3))
PROBE_RESULT_RETENTION_MINUTE = int(os.environ.get("RETENTION_MINUTE", 0))
```

In `scheduler/jobs.py`:
```python
scheduler.add_job(
    func=retention_job,
    args=[flask_app],
    trigger=CronTrigger(
        hour=flask_app.config['PROBE_RESULT_RETENTION_HOUR'],
        minute=flask_app.config['PROBE_RESULT_RETENTION_MINUTE'],
        timezone='UTC',  # make explicit
    ),
    id="data_retention",
    replace_existing=True,
    max_instances=1,
)
```

Add `RETENTION_HOUR` and `RETENTION_MINUTE` to `.env.example` and `docker-compose.prod.yml`.

## Technical Details

**Affected files:**
- `backend/app/scheduler/jobs.py`
- `backend/app/config.py`
- `.env.example`
- `docker-compose.prod.yml`

## Acceptance Criteria

- [ ] Retention schedule configurable via `RETENTION_HOUR` / `RETENTION_MINUTE` env vars
- [ ] `CronTrigger` uses explicit `timezone='UTC'`
- [ ] Defaults documented in `.env.example`

## Work Log

- 2026-02-26: Identified by architecture-strategist (P2) during v1 release review
