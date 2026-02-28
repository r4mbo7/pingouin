---
status: complete
priority: p1
issue_id: "018"
tags: [code-review, quality, api, python, bug]
dependencies: []
---

# `overall_uptime_pct` in Public Status Uses Wrong Formula

## Problem Statement

`get_public_status` computes `overall_uptime_pct` as `(apps_up / total_apps) * 100` — the fraction of apps whose **current status** is UP. This is not uptime. A system that was down for 23 of 24 hours but recovered 5 minutes ago will show 100% "uptime" if it's the only monitored app.

The private `get_summary` in `status.py` computes it correctly: it averages the per-app `success_24h / total_24h` rates over the window. The public endpoint has `success_24h` and `total_24h` already in its SQL result — it just isn't using them for this calculation.

Users viewing the public status page are being shown a misleading metric that understates or overstates actual uptime.

## Findings

- `backend/app/api/public.py` line 85: `overall_uptime = round((up / total) * 100, 2)`
- Compare to `backend/app/api/status.py` lines 82–94: correctly averages probe success rates
- The columns `success_24h` and `total_24h` are already in every `row` from the SQL query (lines 32–33) — no schema or SQL change needed
- No test asserts the value of `overall_uptime_pct`, which allowed this to go undetected
- **Agents:** kieran-python-reviewer (CRITICAL), code-simplicity-reviewer (P2/P3), architecture-strategist

## Proposed Solution

**Option A — Compute the correct probe-based average (recommended)**

Replace the current loop logic:
```python
# Current (wrong): counts apps with current_status == "up"
overall_uptime = round((up / total) * 100, 2) if total > 0 else None
```

With the same pattern used in `status.py`:
```python
uptime_pcts = []
for row in rows:
    # ... existing current_status logic ...
    uptime_pct_24h = (
        row.success_24h / row.total_24h * 100 if row.total_24h > 0 else None
    )
    app_list.append({...})  # include uptime_24h_pct as before
    if uptime_pct_24h is not None:
        uptime_pcts.append(uptime_pct_24h)
    total += 1

overall_uptime = round(sum(uptime_pcts) / len(uptime_pcts), 2) if uptime_pcts else None
```

- Pros: Correct semantics; consistent with authenticated endpoint
- Cons: None
- Effort: Small
- Risk: Low — pure Python change, no SQL change

**Option B — Rename field to `pct_apps_up` and keep current formula**

- Pros: Honest about what it measures
- Cons: Still not useful; raw counts (`apps_up`, `apps_down`) already convey this
- Effort: Small
- Risk: Low but misleading data stays

**Option C — Remove the field**

- Pros: Removes confusion entirely; raw counts cover the use case
- Cons: API change for any consumer that already reads `overall_uptime_pct`
- Effort: Small
- Risk: Breaking change for existing consumers

**Recommended:** Option A — correct the formula.

## Technical Details

**Affected files:**
- `backend/app/api/public.py` lines 68–85
- `backend/tests/test_public_api.py` — add assertion for `overall_uptime_pct` value

## Acceptance Criteria

- [ ] `overall_uptime_pct` in the public status response represents the average of per-app probe success rates over 24h (not the fraction of apps currently UP)
- [ ] Value matches what `status.py` would return for the same time window
- [ ] Test `test_public_status_summary` asserts the expected `overall_uptime_pct` value given known probe counts
- [ ] No change to the JSON field name (backwards compatible)

## Work Log

- 2026-02-26: Identified by code-simplicity-reviewer as P3 naming issue during v1 release review
- 2026-02-27: Escalated to P1 by kieran-python-reviewer during hourly-aggregation commit review — confirmed as logic bug, not just naming
