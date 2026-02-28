---
status: pending
priority: p1
issue_id: "003"
tags: [code-review, quality, api, python]
dependencies: []
---

# Malformed ISO 8601 Timestamp in Public API Response

## Problem Statement

`last_probed_at` in the public status response is constructed as `latest.probed_at.isoformat() + "Z"`. Since `probed_at` is a timezone-aware datetime (`DateTime(timezone=True)`), calling `.isoformat()` already produces `+00:00` suffix. Appending `"Z"` produces `2024-01-01T12:00:00+00:00Z` — an invalid ISO 8601 / RFC 3339 string that any strict parser will reject.

The private `status.py` endpoint correctly uses `.isoformat()` without `+ "Z"`. This is an inconsistency introduced solely in the new public endpoint.

## Findings

- `backend/app/api/public.py` line 63: `latest.probed_at.isoformat() + "Z"`
- Expected: `"2024-01-01T12:00:00+00:00"` or `"2024-01-01T12:00:00Z"`
- Actual: `"2024-01-01T12:00:00+00:00Z"` (malformed — double timezone indicator)
- Frontend receives this in `PublicAppStatus.last_probed_at: string | null` — TypeScript won't catch the malformed value but `new Date(...)` will return `Invalid Date` in some environments

**Agent:** kieran-python-reviewer (P1)

## Proposed Solutions

### Option A — Use `.replace()` for clean Z suffix (Recommended)
```python
"last_probed_at": (
    latest.probed_at.isoformat().replace("+00:00", "Z") if latest else None
),
```
- **Pros:** Emits clean `Z` suffix, standard RFC 3339
- **Cons:** Assumes UTC — safe since column is always UTC
- **Effort:** Trivial
- **Risk:** None

### Option B — Use `strftime` for explicit formatting
```python
"last_probed_at": (
    latest.probed_at.strftime("%Y-%m-%dT%H:%M:%SZ") if latest else None
),
```
- **Pros:** Explicit, no dependency on isoformat behaviour
- **Cons:** Drops sub-second precision (not needed here)
- **Effort:** Trivial
- **Risk:** None

### Option C — Match `status.py` exactly (just use `.isoformat()`)
```python
"last_probed_at": latest.probed_at.isoformat() if latest else None,
```
- **Pros:** Consistent with private endpoint
- **Cons:** Returns `+00:00` suffix instead of `Z` — still valid, just less conventional
- **Effort:** Trivial

## Recommended Action

Option A — emit clean `Z` suffix, consistent with what the frontend likely expects.

## Technical Details

**Affected files:**
- `backend/app/api/public.py` line 63

## Acceptance Criteria

- [ ] `last_probed_at` value is valid RFC 3339 / ISO 8601
- [ ] Ends with `Z` or `+00:00` (not both)
- [ ] `new Date(last_probed_at)` in JavaScript returns a valid Date
- [ ] Test added or existing test verifies the format

## Work Log

- 2026-02-26: Identified by kieran-python-reviewer (P1) during v1 release review
