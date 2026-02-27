---
status: pending
priority: p2
issue_id: "014"
tags: [code-review, performance, sql, postgresql]
dependencies: []
---

# History JOIN Condition Defeats Composite Index (Non-Sargable `date_trunc`)

## Problem Statement

The history endpoint joins on `date_trunc('hour', pr.probed_at) = s.slot_start`. Wrapping `probed_at` in `date_trunc()` prevents PostgreSQL from using the `ix_probe_results_app_id_probed_at` index with an equality seek — it must evaluate the function for every row matching `app_id`, doing a full scan over the app's rows instead of a bounded range scan. At 8-day retention (≈11,520 rows/app), the 48h default window scans ≈2,880 rows with no index range restriction; at max 168h it scans all rows for the app.

## Findings

- `backend/app/api/public.py` line 126: JOIN on `date_trunc('hour', pr.probed_at) = s.slot_start`
- Same pattern in `backend/app/api/status.py` line 134
- Existing index: `ix_probe_results_app_id_probed_at (app_id, probed_at)` — cannot be used for function-wrapped equality
- Commit `236529b` changed granularity from minute → hour; the non-sargable pattern carries over
- **Agent:** performance-oracle (P2)

## Proposed Solution

Replace the function-wrapped equality with a sargable range condition:
```sql
LEFT JOIN probe_results pr
    ON  pr.app_id = :app_id
    AND pr.probed_at >= s.slot_start
    AND pr.probed_at <  s.slot_start + INTERVAL '1 hour'
```

This allows the planner to do a bounded index range scan per slot, using the existing `(app_id, probed_at)` index efficiently. No migration required.

Also replace the interval construction pattern for clarity and plan caching:
```sql
-- Before:
NOW() - CAST(:hours || ' hours' AS INTERVAL)

-- After:
NOW() - (:hours * INTERVAL '1 hour')
```

Apply both fixes to both `public.py` and `status.py`.

## Technical Details

**Affected files:**
- `backend/app/api/public.py` lines 113–130 (history), lines 184–194 (incidents)
- `backend/app/api/status.py` lines 121–138 (history), lines 184–194 (incidents)

## Acceptance Criteria

- [ ] History JOIN uses range condition (`>= slot_start AND < slot_start + 1 hour`)
- [ ] No `date_trunc()` wrapping the indexed `probed_at` column in the JOIN
- [ ] `CAST(:hours || ' hours' AS INTERVAL)` replaced with `(:hours * INTERVAL '1 hour')`
- [ ] `EXPLAIN ANALYZE` shows index range scan (not full scan) for the join
- [ ] Existing history tests pass

## Work Log

- 2026-02-26: Identified by performance-oracle (P2) during v1 release review
- 2026-02-27: Updated for hourly granularity (commit `236529b` changed minute→hour; same fix applies)
