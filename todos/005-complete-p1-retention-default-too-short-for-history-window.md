---
status: pending
priority: p1
issue_id: "005"
tags: [code-review, architecture, data, ux]
dependencies: []
---

# Default Retention (3 days) Too Short for Advertised History Windows (48h UI / 168h API)

## Problem Statement

The default `PROBE_RESULT_RETENTION_DAYS=3` means probe results are deleted after 72 hours. The public page UI offers a 48h history toggle and the history endpoint accepts `?hours=168` (7 days). On day 4, the 48h view will show a ~24-hour block of empty/grey slots at the far left — which looks like an outage to users, when it is actually a retention gap. There is no indication in the API response that empty slots are due to deletion vs. genuine downtime.

## Findings

- `backend/app/services/retention.py` line 9: `days = int(os.environ.get("PROBE_RESULT_RETENTION_DAYS", 3))`
- `backend/app/api/public.py` line 90-91: `hours = min(max(hours, 1), 168)` — max 7 days
- `frontend/src/pages/PublicPage.tsx` line 77: `useState<number>(24)` with toggle to 48h
- `.env.example`: `PROBE_RESULT_RETENTION_DAYS=3`
- `README.md`: mentions both features without noting the constraint

**Agents:** architecture-strategist (P1)

## Proposed Solutions

### Option A — Raise default retention to 8+ days (Recommended)
Change `PROBE_RESULT_RETENTION_DAYS` default to `8` in `.env.example` and `retention.py`.
- **Pros:** Simple, users can always lower it if disk is a concern
- **Cons:** Slightly more disk usage (probe results are small — ~100 bytes each × 1440/day/app)
- **Effort:** Trivial
- **Risk:** None

### Option B — Add `retention_days` to history API response
Include `"retention_days": 3` in history response so consumers know the effective window.
- **Effort:** Small
- **Risk:** None (additive)

### Option C — Reduce public history endpoint max hours to `RETENTION_DAYS * 24`
Dynamically cap the history endpoint's `hours` clamp based on the retention setting.
- **Pros:** Prevents empty-looking responses
- **Cons:** More complex, couples two config values
- **Effort:** Medium

### Option D — All of the above
- **Effort:** Medium

## Recommended Action

Option A (raise default to 8) + Option B (add retention_days to response for transparency). This is the simplest fix with the best user experience.

## Technical Details

**Affected files:**
- `backend/app/services/retention.py` line 9 (change default)
- `backend/app/api/public.py` lines 134-143 (add retention_days to response)
- `.env.example` (update default comment)
- `README.md` (document together)

## Acceptance Criteria

- [ ] Default retention covers at least the full advertised history window (48h minimum, 8+ days recommended)
- [ ] OR: API response includes metadata to explain empty slot ranges
- [ ] `.env.example` documents the relationship between retention and history window
- [ ] README mentions both values in the same section

## Work Log

- 2026-02-26: Identified by architecture-strategist (P1) during v1 release review
