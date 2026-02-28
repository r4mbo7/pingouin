---
status: pending
priority: p2
issue_id: "021"
tags: [code-review, architecture, python, maintainability]
dependencies: []
---

# SQL Logic Duplicated Between Public and Private Endpoints

## Problem Statement

The history SQL block and the incidents SQL block are byte-for-byte identical between `public.py` and `status.py`. If a bug is fixed or the schema changes in one file, the other will silently diverge. There is currently no mechanism to catch this divergence. What constitutes an "incident" or how uptime is calculated is business logic that now lives in two routing files.

## Findings

- `backend/app/api/public.py` lines 109–160 (history handler body) == `backend/app/api/status.py` lines 117–168
- `backend/app/api/public.py` lines 174–223 (incidents handler body) == `backend/app/api/status.py` lines 172–233
- The only difference between the two files is `@jwt_required()` and the 404 guard (public checks `not app.is_active`; private does not)
- Total duplication: ~100 lines of SQL + Python
- **Agents:** architecture-strategist, code-simplicity-reviewer

## Proposed Solution

**Option A — Extract shared query helpers (recommended)**

Create `backend/app/api/_probe_queries.py` (or `backend/app/services/probe_queries.py`) with two functions:

```python
def query_hourly_history(app, hours: int) -> dict:
    """Execute hourly slot aggregation and return serialised response dict."""
    sql = text("""...""")
    rows = db.session.execute(sql, {"hours": hours, "app_id": str(app.id)}).fetchall()
    slots = [...]
    ...
    return {"app_id": str(app.id), "app_name": app.name, "slots": slots, ...}

def query_incidents(app, hours: int) -> dict:
    """Execute gaps-and-islands SQL and return serialised response dict."""
    ...
    return {"app_id": str(app.id), "incidents": incidents}
```

Each route handler drops to ~5 lines:
```python
@status_bp.get("/<uuid:app_id>/history")
@jwt_required()
def get_history(app_id):
    app = db.session.get(App, app_id)
    if not app:
        return jsonify({"error": "App not found"}), 404
    hours = min(max(request.args.get("hours", 48, type=int), 1), 168)
    return jsonify(query_hourly_history(app, hours)), 200
```

- Pros: Single source of truth for SQL; auth stays at route level; easy to test
- Cons: Adds a new module
- Effort: Medium
- Risk: Low (pure refactor, behaviour unchanged)

**Option B — Add a comment block documenting the invariant**

Add a comment at the top of both files: "SQL in this file mirrors public.py — changes must be applied to both or extracted to probe_queries.py."

- Pros: Zero code change
- Cons: Doesn't prevent divergence, just makes it visible
- Effort: Trivial
- Risk: None

**Recommended:** Option A for the long term. Option B as an immediate stopgap if time is short.

## Technical Details

**Affected files:**
- `backend/app/api/public.py` lines 99–223
- `backend/app/api/status.py` lines 107–233
- New file: `backend/app/api/_probe_queries.py` or `backend/app/services/probe_queries.py`

## Acceptance Criteria

- [ ] History SQL exists in exactly one location
- [ ] Incidents SQL exists in exactly one location
- [ ] Both public and private endpoints call the shared helper
- [ ] All existing backend tests pass
- [ ] If Option A: new module has its own test coverage

## Work Log

- 2026-02-27: Identified by architecture-strategist and code-simplicity-reviewer during commit 236529b review
