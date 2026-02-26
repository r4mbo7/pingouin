---
status: pending
priority: p2
issue_id: "014"
tags: [code-review, performance, sql, postgresql]
dependencies: []
---

# History JOIN Condition Defeats Composite Index (Non-Sargable `date_trunc`)

## Problem Statement

The history endpoint joins on `date_trunc('minute', pr.probed_at) = s.slot_start`. Wrapping `probed_at` in `date_trunc()` prevents PostgreSQL from using the `ix_probe_results_app_id_probed_at` index with an equality seek — it must evaluate the function for every row matching `app_id`, doing a full index scan instead of a bounded range scan. This compounds with the 10,080-row `generate_series` at `hours=168`.

## Findings

- `backend/app/api/public.py` lines 100-112: JOIN on `date_trunc('minute', pr.probed_at) = s.slot_start`
- Same pattern in `backend/app/api/status.py` lines 117-136 (pre-existing)
- Existing index: `ix_probe_results_app_id_probed_at (app_id, probed_at)` — cannot be used for function-wrapped equality
- **Agent:** performance-oracle (P2)

## Proposed Solution

Replace the function-wrapped equality with a sargable range condition:
```sql
LEFT JOIN probe_results pr
    ON  pr.app_id = :app_id
    AND pr.probed_at >= s.slot_start
    AND pr.probed_at <  s.slot_start + INTERVAL '1 minute'
```

This allows the planner to do a bounded index range scan per slot, using the existing `(app_id, probed_at)` index efficiently.

Also fix the fragile `CAST(:hours || ' hours' AS INTERVAL)` pattern:
```sql
-- Before:
NOW() - CAST(:hours || ' hours' AS INTERVAL)

-- After:
NOW() - (:hours * INTERVAL '1 hour')
```

Apply both fixes to `status.py` as well.

## Technical Details

**Affected files:**
- `backend/app/api/public.py` lines 93-113
- `backend/app/api/status.py` lines 117-137

## Acceptance Criteria

- [ ] History JOIN uses range condition (`>= slot_start AND < slot_start + 1 minute`)
- [ ] No `date_trunc()` wrapping the indexed `probed_at` column in the JOIN
- [ ] `CAST(:hours || ' hours')` replaced with `(:hours * INTERVAL '1 hour')`
- [ ] `EXPLAIN ANALYZE` shows index scan (not seq scan) for the join
- [ ] Existing history tests pass

## Work Log

- 2026-02-26: Identified by performance-oracle (P2) during v1 release review
