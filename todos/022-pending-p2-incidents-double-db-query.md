---
status: pending
priority: p2
issue_id: "022"
tags: [code-review, performance, sql, postgresql, python]
dependencies: ["021"]
---

# Incidents Endpoint Makes Two Sequential DB Round-Trips

## Problem Statement

Both the public and private incidents endpoints execute two separate SQL queries on every request: one to fetch the failure runs via gaps-and-islands, and a second to fetch `MAX(probed_at)` for ongoing detection. Both queries scan the same rows with the same `WHERE` clause. The second round-trip is unnecessary — the maximum can be computed inside the first query using a window function.

## Findings

- `backend/app/api/public.py` lines 174–209: main incidents SQL + separate `latest_sql`
- `backend/app/api/status.py` lines 172–218: identical double-query pattern
- Second query: `SELECT MAX(probed_at) AS latest FROM probe_results WHERE app_id=:app_id AND probed_at >= ...`
- The result is only used to compare `row.ended_at == latest_probe_at` for the ongoing flag
- **Agents:** performance-oracle, security-sentinel, code-simplicity-reviewer

## Proposed Solution

**Option A — Add `MAX(probed_at) OVER ()` as window function in the CTE (recommended)**

```sql
WITH numbered AS (
    SELECT
        probed_at,
        is_success,
        MAX(probed_at) OVER () AS window_latest,
        ROW_NUMBER() OVER (ORDER BY probed_at) -
        ROW_NUMBER() OVER (PARTITION BY is_success ORDER BY probed_at) AS grp
    FROM probe_results
    WHERE app_id = :app_id
      AND probed_at >= NOW() - (:hours * INTERVAL '1 hour')
)
SELECT
    MIN(probed_at) AS started_at,
    MAX(probed_at) AS ended_at,
    MAX(window_latest) AS window_latest
FROM numbered
WHERE is_success = false
GROUP BY grp
ORDER BY started_at ASC
```

Then in Python:
```python
rows = db.session.execute(sql, params).fetchall()
incidents = []
for row in rows:
    ongoing = (row.window_latest is not None and row.ended_at == row.window_latest)
    incidents.append({...})
```

- Pros: One fewer DB round-trip; eliminates `latest_probe_at` Python variable; atomically consistent
- Cons: Slightly more complex SQL
- Effort: Small
- Risk: Low — same result, fewer queries

**Option B — Keep two queries, document why**

- Pros: Simpler SQL
- Cons: Extra latency on every request; non-atomic (a probe can land between the two queries)
- Effort: None
- Risk: None immediately, but the race condition remains

**Recommended:** Option A.

## Technical Details

**Affected files:**
- `backend/app/api/public.py` lines 174–223
- `backend/app/api/status.py` lines 172–233

Note: If todo 021 (SQL deduplication) is resolved first, this fix applies only to the shared helper.

## Acceptance Criteria

- [ ] Incidents handler issues exactly one DB query per request
- [ ] `ongoing` flag works correctly for both ongoing and resolved incidents
- [ ] `test_incidents_ongoing` and `test_public_incidents_returns_failure_runs` pass
- [ ] No `latest_probe_at` intermediate variable needed

## Work Log

- 2026-02-27: Identified by performance-oracle, security-sentinel, code-simplicity-reviewer during commit 236529b review
