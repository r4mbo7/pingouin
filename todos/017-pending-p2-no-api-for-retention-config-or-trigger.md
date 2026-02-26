---
status: pending
priority: p2
issue_id: "017"
tags: [code-review, agent-native, api, operations]
dependencies: []
---

# No API to Read Retention Config or Trigger Manual Retention Run

## Problem Statement

The retention system is completely opaque to agents and operators: there is no API to read the current retention setting, no API to trigger a manual run, and no way to verify how much history is available without querying the database directly. The admin blueprint already provides `POST /admin/probe-now` and `POST /admin/email-recap-now` for exactly this class of "trigger a scheduled job on demand" use case — retention is the only scheduled job without one. An agent asked "why are the uptime bars empty?" cannot diagnose retention without filesystem/env access.

## Findings

- `backend/app/api/admin.py`: has `probe-now` and `email-recap-now` but no `retention-now`
- `backend/app/services/retention.py`: idempotent, safe to call on demand
- **Agent:** agent-native-reviewer (P2)

## Proposed Solutions

### Option A — Add two admin endpoints

**GET /api/v1/admin/config** (read retention and other runtime config):
```python
@admin_bp.get("/config")
@jwt_required()
def get_config():
    return jsonify({
        "probe_result_retention_days": current_app.config.get("PROBE_RESULT_RETENTION_DAYS", 3),
        "recap_hour": current_app.config.get("RECAP_HOUR", 8),
        "recap_minute": current_app.config.get("RECAP_MINUTE", 0),
    }), 200
```

**POST /api/v1/admin/retention-now** (manual trigger):
```python
@admin_bp.post("/retention-now")
@jwt_required()
def retention_now():
    from app.services.retention import delete_old_probe_results
    deleted = delete_old_probe_results()
    return jsonify({"message": f"Retention complete", "deleted": deleted}), 200
```

## Technical Details

**Affected files:** `backend/app/api/admin.py`

## Acceptance Criteria

- [ ] `GET /admin/config` returns current retention setting (auth required)
- [ ] `POST /admin/retention-now` triggers deletion and returns count (auth required)
- [ ] Both endpoints covered by tests
- [ ] README or API docs mention these endpoints

## Work Log

- 2026-02-26: Identified by agent-native-reviewer (P2) during v1 release review
