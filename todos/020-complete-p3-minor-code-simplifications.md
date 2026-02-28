---
status: complete
priority: p3
issue_id: "020"
tags: [code-review, quality, simplicity]
dependencies: []
---

# Minor Code Simplifications Batch

## Problem Statement

Several small simplification opportunities across the new code. None are bugs, all are polish.

## Findings

### 1. `total += 1` can be `total = len(apps)` — `public.py` line 65
`total` is always equal to `len(apps)` after the loop (no conditional increment). Pre-compute before the loop.

### 2. `now` intermediate variable — `public.py` lines 20-21
`now` is used exactly once to compute `window_start`. Inline it:
```python
# Before:
now = datetime.now(timezone.utc)
window_start = now - timedelta(hours=24)
# After:
window_start = datetime.now(timezone.utc) - timedelta(hours=24)
```

### 3. `useEffect` for static `document.title` — `PublicPage.tsx` lines 79-81
The title never changes. Set it at module level or in `index.html`. Removes the `useEffect` import if not used elsewhere.

### 4. Double `data &&` guard — `PublicPage.tsx` lines 111-117
Two separate `data &&` branches for mutually exclusive states. Consolidate:
```tsx
{data && (
  data.apps.length === 0
    ? <Typography color="text.secondary">No services are being monitored yet.</Typography>
    : data.apps.map((app) => <PublicAppCard key={app.id} app={app} hours={hours} />)
)}
```

### 5. `hours` default mismatch — `hooks/usePublicStatus.ts` vs `api/status.ts`
Hook defaults `hours=24`, API function defaults `hours=48`. Since the hook is the call site, the API function's default is dead. Make `hours` required in `fetchPublicHistory` to surface the mismatch at compile time.

### 6. `.delete()` missing `synchronize_session=False` — `retention.py` line 13
Explicitly pass `synchronize_session=False` since this is a bulk delete in an isolated context:
```python
deleted = ProbeResult.query.filter(ProbeResult.probed_at < cutoff).delete(synchronize_session=False)
```

### 7. `groupByChunk` size hardcoded at call site — `UptimeBars.tsx` line 22
`groupByChunk(slots, 24)` always passes 24 explicitly, making the function's `size = 24` default dead. Either rely on the default or remove the parameter entirely.

### 8. Cross-day outage end time has no date context — `UptimeBars.tsx` line 57
`dayjs(inc.ended_at).format('HH:mm')` doesn't include the date. When an outage spans midnight, "Outage: Feb 26, 23:45 – 01:10" is ambiguous. Show `'MMM D, HH:mm'` when `ended_at` is a different calendar day than `started_at`.

**Agents:** code-simplicity-reviewer, kieran-typescript-reviewer

## Technical Details

**Affected files:**
- `backend/app/api/public.py` lines 20-21, 65
- `backend/app/services/retention.py` line 13
- `frontend/src/pages/PublicPage.tsx` lines 79-81, 111-117
- `frontend/src/api/status.ts`
- `frontend/src/hooks/usePublicStatus.ts`
- `frontend/src/components/status/UptimeBars.tsx` lines 22, 57

## Acceptance Criteria

- [ ] All 8 simplifications applied
- [ ] All tests pass
- [ ] No behaviour changes

## Work Log

- 2026-02-26: Identified by code-simplicity-reviewer and kieran-python-reviewer during v1 release review
- 2026-02-27: Items 7–8 added from commit 236529b review (kieran-typescript-reviewer)
