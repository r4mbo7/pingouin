---
status: complete
priority: p3
issue_id: "025"
tags: [code-review, api, python, typescript, quality]
dependencies: []
---

# Timestamp Formatting Inconsistent Across Endpoints

## Problem Statement

The public status endpoint normalises `last_probed_at` to a `Z`-suffixed UTC string (`isoformat().replace("+00:00", "Z")`). The history and incidents endpoints do not — they emit bare datetime strings without a timezone indicator (e.g., `"2026-02-27T14:00:00"` instead of `"2026-02-27T14:00:00Z"`). A caller consuming multiple endpoints sees inconsistent timestamp formats and cannot safely compare them without assuming UTC.

Additionally, `dayjs` on the frontend parses ISO strings without explicit UTC parsing (`dayjs(inc.started_at).format(...)`). If the backend ever emits strings without a `Z` suffix, browsers in non-UTC timezones will misinterpret them as local time.

## Findings

- `backend/app/api/public.py` line 79: `row.latest_probed_at.isoformat().replace("+00:00", "Z")` — normalised ✓
- `backend/app/api/public.py` line 136: `row.slot_start.isoformat()` — NOT normalised
- `backend/app/api/public.py` lines 218–219: `row.started_at.isoformat()`, `row.ended_at.isoformat()` — NOT normalised
- Same pattern in `status.py` lines 144, 228–229
- `frontend/src/components/status/UptimeBar.tsx` line 25: `dayjs(slot.slot_start)` — no UTC parse
- `frontend/src/components/status/UptimeBars.tsx` lines 28, 55–57: `dayjs(inc.started_at)` etc. — no UTC parse
- **Agents:** kieran-typescript-reviewer (HIGH), agent-native-reviewer

## Proposed Solution

**Option A — Normalise all datetimes in the backend (recommended)**

Apply `.replace("+00:00", "Z")` consistently to all datetime fields:

```python
# history slots
"slot_start": row.slot_start.isoformat().replace("+00:00", "Z"),

# incidents
"started_at": row.started_at.isoformat().replace("+00:00", "Z"),
"ended_at": row.ended_at.isoformat().replace("+00:00", "Z"),
```

This ensures all clients receive unambiguous UTC timestamps.

- Pros: Fixes at the source; frontend `dayjs` parsing becomes correct automatically
- Cons: None
- Effort: Trivial
- Risk: Low

**Option B — Add dayjs UTC plugin on the frontend**

```typescript
import utc from 'dayjs/plugin/utc'
dayjs.extend(utc)

const time = dayjs.utc(slot.slot_start).local().format('MMM D, HH:00')
```

- Pros: Handles timezone display correctly in the browser
- Cons: Doesn't fix the inconsistent backend format; adds a dependency
- Effort: Small
- Risk: Low

**Recommended:** Option A first; Option B as a follow-up for correct local time display.

## Technical Details

**Affected files:**
- `backend/app/api/public.py` lines 136, 218–219
- `backend/app/api/status.py` lines 144, 228–229
- `frontend/src/components/status/UptimeBar.tsx` line 25 (if Option B)
- `frontend/src/components/status/UptimeBars.tsx` lines 28, 55–57 (if Option B)

## Acceptance Criteria

- [ ] All datetime fields in history and incidents responses include a `Z` suffix or `+00:00` offset
- [ ] Format is consistent with `last_probed_at` in the public status endpoint
- [ ] Existing tests updated to assert `Z`-suffixed timestamps where applicable

## Work Log

- 2026-02-27: Identified by kieran-typescript-reviewer and agent-native-reviewer during commit 236529b review
