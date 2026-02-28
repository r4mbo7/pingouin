---
status: pending
priority: p2
issue_id: "029"
tags: [code-review, python, correctness, sql]
dependencies: []
---

# Dead `row is None` Check Obscures SQL Semantics in `get_public_app_status`

## Problem Statement

The `get_public_app_status` endpoint checks `if row is None or row.latest_is_success is None`, but `row` can never be `None` here: the `agg` CTE is an unconditional aggregate (no `GROUP BY`), which PostgreSQL guarantees returns exactly one row even when there are zero matching probe results. The dead `row is None` branch misleads future readers into thinking `fetchone()` can return `None` in this context. Additionally, subsequent `if row and ...` guards on uptime_pct and last_probed_at are equally redundant.

## Findings

- `backend/app/api/public.py` line 143: `if row is None or row.latest_is_success is None`
- `backend/app/api/public.py` line 151: `if row and row.total_24h > 0`
- `backend/app/api/public.py` line 161: `if row and row.latest_probed_at`
- The `agg` CTE (lines 123-130) always produces exactly one row — `COUNT(*)` with no `GROUP BY`

**Agents:** kieran-python-reviewer (HIGH), code-simplicity-reviewer (recommended fix)

## Proposed Solutions

### Option A — Remove dead checks and add assertion (Recommended)
```python
row = db.session.execute(sql, {"app_id": str(app_id)}).fetchone()
assert row is not None, "agg CTE must always return a row"

if row.latest_is_success is None:
    current_status = "unknown"
elif row.latest_is_success:
    current_status = "up"
else:
    current_status = "down"

uptime_pct = round(row.success_24h / row.total_24h * 100, 2) if row.total_24h > 0 else None

return jsonify({
    ...
    "last_probed_at": (
        row.latest_probed_at.isoformat().replace("+00:00", "Z")
        if row.latest_probed_at else None
    ),
})
```
- **Pros:** Documents the SQL guarantee; makes the `None` check correctly conditional
- **Effort:** Small
- **Risk:** Zero

## Recommended Action

Option A.

## Technical Details

**Affected files:**
- `backend/app/api/public.py` lines 141-163

## Acceptance Criteria

- [ ] `if row is None` branch removed
- [ ] `if row and row.total_24h` → `if row.total_24h`
- [ ] `if row and row.latest_probed_at` → `if row.latest_probed_at`
- [ ] Optional: `assert row is not None` added for documentation
- [ ] All 6 backend tests still pass

## Work Log

- 2026-02-27: Identified by kieran-python-reviewer and code-simplicity-reviewer during per-app status page review
