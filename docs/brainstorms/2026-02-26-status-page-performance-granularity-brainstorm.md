# Status Page Performance & Granularity

**Date:** 2026-02-26
**Status:** Brainstorm complete

---

## What We're Building

Two related improvements to the public (and dashboard) status page:

1. **Performance**: Replace 1,440-row minute-level history fetches with 24-row hourly aggregates — a 60× reduction in data per monitor.
2. **Visual redesign**: Replace the current "one row per hour, 60 minute-bars per row" layout with "one row per day, 24 hourly bars". Default view = 1 day (24 bars). A toggle shows 2 days (2 rows × 24 bars).

Downtime incidents (contiguous failed hours) are extracted client-side from the hourly data and displayed as alert chips below each monitor row.

---

## Why This Approach (B — Backend hourly aggregation)

**Root cause of slowness:**
- `generate_series` runs at 1-minute granularity → 1,440 slots per 24h window per monitor
- Each monitor card fires an independent history request (N+1 pattern)
- All 1,440 rows are transmitted as JSON, then rendered as individual DOM nodes (each with a MUI Tooltip)

**Why hourly aggregation at the SQL level wins:**
- Returns 24 rows for 24h (60× less JSON, 60× fewer DOM nodes)
- No change to the N+1 pattern is needed — with 24 rows per call, even 10 simultaneous requests are trivially fast
- Incidents can be computed client-side from already-fetched data (no extra endpoint)
- Minimal API surface change: `hours` param stays, response schema gains aggregated fields

**Why not frontend-only (A):** Still downloads 1,440 rows. Doesn't fix slow load.
**Why not batch endpoint (C):** Useful for large deployments, but overkill given the current monitor count. Can be added later.

---

## Key Decisions

| Decision | Choice | Rationale |
|---|---|---|
| Aggregation level | 1 hour | Matches the desired "24 bars = 24 hours" display |
| API parameter | Keep `hours=N` (send 24 or 48) | No breaking change to callers |
| Response schema | Add `probe_count`, `success_count`, `avg_response_time_ms` per slot | Enables uptime % tooltip and incident detection |
| Default history window | 24h (1 row × 24 bars) | Simple, fast |
| Extended view | 48h (2 rows × 24 bars) | Toggle on UI, grouped by day on frontend |
| Incident detection | Client-side from hourly slots | No extra endpoint; contiguous failed slots = one incident |
| DOM reduction | 24 bars/row (from 60) | Roughly 60× fewer Tooltip+Box nodes per monitor |

---

## SQL Change (Sketch)

```sql
-- Before: 1,440 rows for 24h
generate_series(..., INTERVAL '1 minute')

-- After: 24 rows for 24h
WITH slots AS (
    SELECT generate_series(
        date_trunc('hour', NOW() - CAST(:hours || ' hours' AS INTERVAL)),
        date_trunc('hour', NOW()),
        INTERVAL '1 hour'
    ) AS slot_start
)
SELECT
    s.slot_start,
    COUNT(pr.id)                                    AS probe_count,
    COUNT(CASE WHEN pr.is_success THEN 1 END)       AS success_count,
    AVG(pr.response_time_ms)                        AS avg_response_time_ms,
    BOOL_AND(pr.is_success)                         AS all_success
FROM slots s
LEFT JOIN probe_results pr
    ON pr.app_id = :app_id
    AND date_trunc('hour', pr.probed_at) = s.slot_start
GROUP BY s.slot_start
ORDER BY s.slot_start ASC
```

---

## Frontend Layout (Sketch)

```
Monitor: api.example.com   ●  Operational
─────────────────────────────────────────
[Thu 26 Feb]  ▓▓▓▓▓▓▓▓▓▓▓▓▓░░░░▓▓▓▓▓▓▓▓
               00:00                 23:00

  ⚠ Outage: 14:00–16:00 (2 h) — HTTP 503
  ⚠ Outage: 16:00–17:00 (1 h) — timeout
```

- Green bar = hour where `all_success = true`
- Red/orange bar = hour with failures (`success_count < probe_count`)
- Grey bar = no data (`probe_count = 0`)
- Tooltip on hover: "14:00 — 8/10 probes OK, avg 342 ms"
- Incidents listed below the bar as MUI Alert chips (severity=warning/error)

---

## Scope

**In scope:**
- Backend: change `generate_series` + aggregation in both `status.py` and `public.py`
- Frontend: update `UptimeBars` to accept hourly slots, render 1 row × 24 bars
- Frontend: add day-grouping for 48h toggle (2 rows × 24 bars)
- Frontend: add incident extraction + display below each monitor card
- Tests: update API tests for new response shape; update unit tests for `UptimeBars`

**Out of scope:**
- Batch history endpoint (can be added if N+1 remains a concern at scale)
- Configurable granularity (hour vs day) — keep it simple
- Server-side caching (can be layered later if needed)
