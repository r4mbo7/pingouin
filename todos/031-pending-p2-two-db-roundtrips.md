---
status: pending
priority: p2
issue_id: "031"
tags: [code-review, performance, python, sql, database]
dependencies: []
---

# Two DB Round-Trips Per Request in Per-App Public Endpoints

## Problem Statement

All three per-app public endpoints (`get_public_app_status`, `get_public_history`, `get_public_incidents`) open with an ORM existence check (`db.session.get(App, app_id)`) then immediately execute a second raw SQL query against `probe_results`. This doubles DB round-trips for every request. The 30-second auto-refresh from public visitors means 2× DB load for no informational benefit — the existence and `is_active` check can be folded into the CTE. At scale (many concurrent public visitors) this halves connection hold time, directly improving concurrency headroom.

## Findings

- `backend/app/api/public.py` lines 108-110, 141: `db.session.get()` + `db.session.execute()` — 2 trips
- `backend/app/api/public.py` lines 170-172, 181: same pattern in `get_public_history`
- `backend/app/api/public.py` lines 232-235, 246: same pattern in `get_public_incidents`
- `get_public_status` (the all-apps endpoint) already uses a single unified query — this is the established convention the new endpoint should follow

**Agents:** performance-oracle (CRITICAL), architecture-strategist (MEDIUM)

## Proposed Solutions

### Option A — Add `app_check` CTE to fold ORM lookup into SQL (Recommended)
```sql
WITH app_check AS (
    SELECT id, name, is_active
    FROM apps
    WHERE id = :app_id
),
latest AS (...),
agg AS (...)
SELECT
    ac.id, ac.name, ac.is_active,
    l.is_success AS latest_is_success,
    ...
FROM app_check ac
CROSS JOIN agg
LEFT JOIN latest l ON l.app_id = :app_id
```
Python then checks `row is None or not row.is_active` for the 404. Eliminates the ORM call entirely.
- **Effort:** Medium (SQL change to 3 endpoints + tests)
- **Risk:** Low — same logic, fewer trips

### Option B — Keep ORM check, accept 2 round-trips
Status quo. Acceptable for self-hosted low-traffic usage.

## Recommended Action

Option A for a future cleanup pass. Not a blocker for this PR given self-hosted context, but should be addressed before any public/multi-user deployment.

## Technical Details

**Affected files:**
- `backend/app/api/public.py` lines 108-164 (`get_public_app_status`)
- `backend/app/api/public.py` lines 170-229 (`get_public_history`)
- `backend/app/api/public.py` lines 232-290 (`get_public_incidents`)

## Acceptance Criteria

- [ ] Each per-app public endpoint makes a single DB round-trip
- [ ] `db.session.get(App, app_id)` removed from all three public per-app endpoints
- [ ] `is_active` check folded into SQL `WHERE` or CTE
- [ ] All existing tests still pass
- [ ] No regression on 404 for inactive/unknown apps

## Work Log

- 2026-02-27: Identified by performance-oracle and architecture-strategist during per-app status page review
