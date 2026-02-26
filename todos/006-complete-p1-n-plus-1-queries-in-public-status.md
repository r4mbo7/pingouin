---
status: pending
priority: p1
issue_id: "006"
tags: [code-review, performance, python, sql]
dependencies: []
---

# N+1 Query Problem in `get_public_status` — 3N+1 DB Round-Trips Per Request

## Problem Statement

For every active app, `get_public_status()` issues 3 separate SQL queries: (1) latest probe via `.first()`, (2) total 24h count via `.count()`, (3) success 24h count via `.count()`. With N apps this is 3N+1 queries per request. At 10 apps = 31 queries. This endpoint is unauthenticated, polled every 30 seconds from every visitor's browser, and is the main vector for public page load.

The same pattern exists in the private `status.py` but is less critical there (authenticated, less traffic).

## Findings

- `backend/app/api/public.py` lines 26-64: loop issues 3 queries per app
- `frontend/src/hooks/usePublicStatus.ts` line 6: `refetchInterval: 30_000`
- At 5 concurrent visitors × 30s poll × 31 queries = 310 DB queries/minute for 10 apps
- All confirmed by performance-oracle (P1), security-sentinel (P1), architecture-strategist (P1)

## Proposed Solutions

### Option A — Single aggregating SQL query (Recommended)
Replace the loop with one SQL query using CTE + GROUP BY:
```sql
WITH latest AS (
    SELECT DISTINCT ON (app_id)
        app_id, is_success, probed_at
    FROM probe_results
    ORDER BY app_id, probed_at DESC
),
agg AS (
    SELECT
        app_id,
        COUNT(*) AS total_24h,
        COUNT(*) FILTER (WHERE is_success IS TRUE) AS success_24h
    FROM probe_results
    WHERE probed_at >= NOW() - INTERVAL '24 hours'
    GROUP BY app_id
)
SELECT
    a.id, a.name,
    l.is_success AS latest_is_success,
    l.probed_at  AS latest_probed_at,
    COALESCE(ag.total_24h, 0) AS total_24h,
    COALESCE(ag.success_24h, 0) AS success_24h
FROM apps a
LEFT JOIN latest l  ON l.app_id = a.id
LEFT JOIN agg ag    ON ag.app_id = a.id
WHERE a.is_active = TRUE
ORDER BY a.name ASC;
```
- **Pros:** Reduces to 1 query regardless of app count
- **Cons:** Raw SQL in the view layer; also apply to private `status.py`
- **Effort:** Medium
- **Risk:** Low (covered by existing tests)

### Option B — SQLAlchemy ORM with joined load
Use `joinedload` or subqueries via the ORM.
- **Pros:** Stays in ORM idioms
- **Cons:** Complex ORM constructs for this aggregation pattern; raw SQL is cleaner here
- **Effort:** Medium
- **Risk:** Low

## Recommended Action

Option A — raw SQL CTE matches the existing style in `get_public_history()` and is straightforward. Apply same fix to private `status.py` for consistency.

## Technical Details

**Affected files:**
- `backend/app/api/public.py` lines 18-79 (refactor status loop)
- `backend/app/api/status.py` lines 15-56 (same fix for consistency, out of strict scope)

## Acceptance Criteria

- [ ] `get_public_status()` executes exactly 1 SQL query regardless of app count
- [ ] All existing tests in `test_public_api.py` pass
- [ ] Behaviour is identical to current implementation

## Work Log

- 2026-02-26: Identified by performance-oracle (P1), security-sentinel (P1), architecture-strategist (P1) during v1 release review
