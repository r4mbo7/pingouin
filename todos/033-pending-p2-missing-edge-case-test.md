---
status: pending
priority: p2
issue_id: "033"
tags: [code-review, python, testing, sql]
dependencies: []
---

# Missing Test: Old Probe Affects `current_status` But Not `uptime_24h_pct`

## Problem Statement

The `get_public_app_status` SQL uses two CTEs with different time scopes: `latest` (no time filter — finds the most recent probe ever) and `agg` (filters to last 24h only). This means an app with a successful probe from 26h ago will report `current_status = "up"` but `uptime_24h_pct = None`. No test covers this boundary case. If someone "fixes" the `latest` CTE by adding a 24h time filter for consistency, the test suite would not catch the regression.

## Findings

- `backend/app/api/public.py` lines 114-122 (`latest` CTE): no time filter
- `backend/app/api/public.py` lines 123-130 (`agg` CTE): `probed_at >= NOW() - INTERVAL '24 hours'`
- `backend/tests/test_public_api.py`: no test covers probe outside 24h window
- CLAUDE.md convention: "every new API endpoint needs a test"

**Agents:** kieran-python-reviewer (LOW — recommended addition)

## Proposed Solutions

### Option A — Add the missing test (Recommended)
```python
def test_public_app_status_old_probe_current_status_not_uptime(client, app):
    """A probe older than 24h affects current_status (latest CTE has no time filter)
    but not uptime_24h_pct (agg CTE filters to 24h window)."""
    with app.app_context():
        a = make_app()
        db.session.add(a)
        db.session.flush()
        db.session.add(make_probe(a.id, is_success=True, minutes_ago=60 * 26))  # 26h ago
        db.session.commit()
        app_id = str(a.id)

    response = client.get(f"/api/v1/public/status/{app_id}")
    data = response.get_json()
    assert data["current_status"] == "up"       # latest CTE picks up old probe
    assert data["uptime_24h_pct"] is None        # agg CTE finds nothing in 24h
    assert data["last_probed_at"] is not None    # still populated from latest CTE
```
- **Effort:** Small
- **Risk:** Zero

## Recommended Action

Option A.

## Technical Details

**Affected files:**
- `backend/tests/test_public_api.py`

## Acceptance Criteria

- [ ] Test `test_public_app_status_old_probe_current_status_not_uptime` added
- [ ] Test passes with current implementation
- [ ] Test would fail if `latest` CTE is given a 24h time filter

## Work Log

- 2026-02-27: Identified by kieran-python-reviewer during per-app status page review
