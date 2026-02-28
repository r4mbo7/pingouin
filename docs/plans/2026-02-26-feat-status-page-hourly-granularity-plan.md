---
title: "feat: Status page hourly granularity and incident display"
type: feat
status: completed
date: 2026-02-26
origin: docs/brainstorms/2026-02-26-status-page-performance-granularity-brainstorm.md
---

# feat: Status page hourly granularity and incident display

## Overview

Replace the current 1-minute-granularity history API with 1-hour granularity, reducing
history payload by 60×. Redesign `UptimeBars` to display 1 row × 24 hourly bars (default
24h view) or 2 rows × 24 bars (48h toggle). Add a three-state bar color (green / orange /
red). Add a dedicated `/incidents` endpoint per monitor that finds precise failure start/end
times from raw `probe_results`, handling multiple outages within the same hour correctly.

(see brainstorm: docs/brainstorms/2026-02-26-status-page-performance-granularity-brainstorm.md)

---

## Problem Statement

The status page has two linked issues:

1. **Slow load**: the backend generates `generate_series` at 1-minute intervals, returning
   1,440 slots for a 24h window — per monitor. With N monitors, N+1 simultaneous requests
   each download a large JSON payload.

2. **Cluttered UI**: `UptimeBars` renders 24 rows of 60 bars each (1,440 MUI `<Tooltip>` +
   `<Box>` nodes per monitor). Hard to read and slow to paint.

---

## Proposed Solution

### A. History endpoint — hourly aggregation

**Files:** `backend/app/api/status.py` and `backend/app/api/public.py`

Change the `generate_series` query from 1-minute to 1-hour granularity with per-slot
aggregation. Return `probe_count`, `success_count`, `avg_response_time_ms` per slot instead
of one probe result per slot.

**New SQL** (replace existing `generate_series` block in both files):

```sql
WITH slots AS (
    SELECT generate_series(
        date_trunc('hour', NOW() - CAST(:hours || ' hours' AS INTERVAL)),
        date_trunc('hour', NOW()),
        INTERVAL '1 hour'
    ) AS slot_start
)
SELECT
    s.slot_start,
    COUNT(pr.id)                                      AS probe_count,
    COUNT(pr.id) FILTER (WHERE pr.is_success = true)  AS success_count,
    AVG(pr.response_time_ms)::integer                 AS avg_response_time_ms
FROM slots s
LEFT JOIN probe_results pr
    ON pr.app_id = :app_id
    AND date_trunc('hour', pr.probed_at) = s.slot_start
GROUP BY s.slot_start
ORDER BY s.slot_start ASC
```

**New slot serialisation** (replace per-slot dict):

```python
{
    "slot_start":           slot.slot_start.isoformat(),
    "probe_count":          slot.probe_count or 0,
    "success_count":        slot.success_count or 0,
    "avg_response_time_ms": int(slot.avg_response_time_ms)
                            if slot.avg_response_time_ms is not None else None,
}
```

**Updated `uptime_pct` / `successful_slots`** (after building `slots_list`):

```python
total_probes   = sum(s["probe_count"]   for s in slots_list)
success_probes = sum(s["success_count"] for s in slots_list)
uptime_pct     = (success_probes / total_probes * 100) if total_probes > 0 else None
successful_slots = success_probes  # kept for API compat; now = successful probe count
```

---

### B. Incidents endpoint — new, per monitor

**Files:** `backend/app/api/status.py` and `backend/app/api/public.py`

Add a new endpoint that queries raw `probe_results` and finds contiguous failure runs at
probe resolution. This correctly handles multiple outages within a single hour.

**Endpoints:**

```
GET /api/v1/status/<uuid:app_id>/incidents?hours=24          (JWT-protected)
GET /api/v1/public/status/<uuid:app_id>/incidents?hours=24   (unauthenticated)
```

**SQL — gaps-and-islands pattern:**

```sql
WITH numbered AS (
    SELECT
        probed_at,
        is_success,
        ROW_NUMBER() OVER (ORDER BY probed_at) -
        ROW_NUMBER() OVER (PARTITION BY is_success ORDER BY probed_at) AS grp
    FROM probe_results
    WHERE app_id = :app_id
      AND probed_at >= NOW() - CAST(:hours || ' hours' AS INTERVAL)
)
SELECT
    MIN(probed_at) AS started_at,
    MAX(probed_at) AS ended_at
FROM numbered
WHERE is_success = false
GROUP BY grp
ORDER BY started_at ASC
```

This returns one row per contiguous failure run. `ended_at` is the timestamp of the last
failing probe before recovery (or the current time if still ongoing).

**To detect `resolved_at`** (first success after each incident), run a second pass in Python
after the SQL result — or accept that `ended_at` is sufficient for display. Initial
implementation uses `ended_at` only; `resolved_at` can be added later.

**Response shape:**

```python
{
    "app_id": str(app.id),
    "incidents": [
        {
            "started_at": row.started_at.isoformat(),
            "ended_at":   row.ended_at.isoformat(),
            "ongoing":    False,  # True if ended_at is within the last probe interval
        }
    ]
}
```

`ongoing` is `True` when the most recent probe in the window is a failure (the last incident
group has no subsequent success). Detect this by checking if `ended_at` equals the
`MAX(probed_at)` of all probes in the window for this app.

---

### C. Frontend types (`frontend/src/types/status.ts`)

**Replace `UptimeSlot`** and **add `Incident`**:

```typescript
// Replace existing UptimeSlot
export interface UptimeSlot {
  slot_start: string
  probe_count: number            // 0 = no data (grey bar)
  success_count: number          // 0 < n < probe_count = degraded (orange)
  avg_response_time_ms: number | null
}

// New
export interface Incident {
  started_at: string             // ISO8601 — first failing probe
  ended_at: string               // ISO8601 — last failing probe before recovery
  ongoing: boolean               // true if still failing now
}

export interface AppIncidents {
  app_id: string
  incidents: Incident[]
}
```

---

### D. Frontend hooks

**File:** `frontend/src/hooks/useStatus.ts` — add:

```typescript
export function useIncidents(appId: string, hours = 24) {
  return useQuery({
    queryKey: ['status', appId, 'incidents', hours],
    queryFn: () => fetchIncidents(appId, hours),
    refetchInterval: 60_000,
    enabled: !!appId,
  })
}
```

**File:** `frontend/src/hooks/usePublicStatus.ts` — add:

```typescript
export function usePublicIncidents(appId: string, hours = 24) {
  return useQuery({
    queryKey: ['public', appId, 'incidents', hours],
    queryFn: () => fetchPublicIncidents(appId, hours),
    refetchInterval: 60_000,
    enabled: !!appId,
  })
}
```

**File:** `frontend/src/api/status.ts` — add two fetch functions mirroring the existing
`fetchAppHistory` / `fetchPublicHistory` pattern.

---

### E. Frontend component: `UptimeBar.tsx`

Three changes:

1. **Color logic** — three states from `probe_count` / `success_count`:
   - `probe_count === 0` → grey (`text.disabled`)
   - `success_count === probe_count` → green (`success.main`)
   - `success_count === 0` → red (`error.main`)
   - else → orange (`warning.main`)

2. **Tooltip content:**
   ```
   "Feb 26, 14:00 — 8/10 probes OK, avg 142 ms"
   "Feb 26, 14:00 — No data"    (probe_count = 0)
   ```
   Time format: `dayjs(slot.slot_start).format('MMM D, HH:00')`

3. **Bar width** — widen from `4px` to `12px`; remove `overflowX: auto` (24 bars × ~14px
   fits any card without scrolling).

---

### F. Frontend component: `UptimeBars.tsx`

Remove `groupByHour` and the client-side `detectIncidents` function. Accept `incidents` as
a prop from the parent card (which fetches them via the new hook).

```typescript
interface UptimeBarsProps {
  slots: UptimeSlot[]
  incidents: Incident[]   // ← new; passed from parent
}

function groupByChunk(slots: UptimeSlot[], size = 24): UptimeSlot[][] {
  const groups: UptimeSlot[][] = []
  for (let i = 0; i < slots.length; i += size) {
    groups.push(slots.slice(i, i + size))
  }
  return groups
}

export default function UptimeBars({ slots, incidents }: UptimeBarsProps) {
  const rows = groupByChunk(slots, 24)
  return (
    <Box>
      {rows.map((row, i) => (
        <Box key={i} sx={{ display: 'flex', alignItems: 'center', mb: 0.5 }}>
          <Typography variant="caption" sx={{ minWidth: 56, color: 'text.secondary' }}>
            {dayjs(row[0].slot_start).format('MMM D')}
          </Typography>
          <Box sx={{ display: 'flex', gap: '2px' }}>
            {row.map((slot, j) => <UptimeBar key={j} slot={slot} />)}
          </Box>
        </Box>
      ))}

      {incidents.length > 0 && (
        <Box sx={{ mt: 1, display: 'flex', flexDirection: 'column', gap: 0.5 }}>
          {incidents.map((inc, i) => (
            <Alert key={i} severity={inc.ongoing ? 'error' : 'warning'} sx={{ py: 0 }}>
              {inc.ongoing ? 'Ongoing outage' : 'Outage'}:{' '}
              {dayjs(inc.started_at).format('MMM D, HH:mm')}
              {' – '}
              {dayjs(inc.ended_at).format('HH:mm')}
            </Alert>
          ))}
        </Box>
      )}
    </Box>
  )
}
```

**Parent card components** (`AppStatusCard`, `PublicAppCard`) call the new incidents hook
and pass the result to `<UptimeBars incidents={incidents.data ?? []} />`.

---

## Technical Considerations

- **No API parameter change on history** — `hours=24` / `hours=48` unchanged.
- **Incidents endpoint uses the same `hours` param** — so the incident list covers the same
  window as the bars displayed.
- **`successful_slots` in `AppHistory`** — semantics change (now = successful probe count,
  not hour count). Field kept for API compatibility; only `uptime_pct` is displayed in the
  UI.
- **`ongoing` detection** — requires one extra scalar query (`MAX(probed_at)` for the app in
  the window) or can be derived by checking whether `ended_at` ≥ `NOW() - 2 * probe_interval`.
  Use the simpler `ended_at ≥ NOW() - INTERVAL '2 minutes'` heuristic for the initial
  implementation.
- **Dark mode** — use MUI theme tokens throughout; no hardcoded hex values.
- **`PROBE_RESULT_RETENTION_DAYS`** — 8-day default covers the 48h window with margin.

---

## System-Wide Impact

- **Interaction graph per monitor card:**
  - `useAppHistory(id, hours)` → `GET /history` → 24 aggregated rows
  - `useIncidents(id, hours)` → `GET /incidents` → 0-N incident rows
  - Both feed `<UptimeBars slots={...} incidents={...} />`
- **Request count**: N monitors → `1 + N + N` requests (list + N history + N incidents).
  History payloads are now tiny; incidents are tiny. Still N+1+N, but each call is fast.
- **Error propagation**: unchanged — 404/422 handled in hooks; stale data shown during refetch.
- **State lifecycle**: no new persistent state. Incidents are server-computed, not derived from
  client state.
- **API parity**: `status.py` and `public.py` must both get the new `/incidents` route. The
  public endpoint returns the same shape, omitting app URL as with all public endpoints.
- **Integration scenario**: 10 monitors at 24h → 21 requests total. History: 24 rows × 10 =
  240 rows total (vs 14,400 previously). Incidents: typically 0 rows per monitor.

---

## Acceptance Criteria

**History endpoint (both authenticated + public):**
- [x] `hours=24` returns exactly 24 slots with `probe_count`, `success_count`,
      `avg_response_time_ms` (no `is_success`, `status_code`)
- [x] `hours=48` returns exactly 48 slots
- [x] `uptime_pct` = `SUM(success_count) / SUM(probe_count) * 100`

**Incidents endpoint (both authenticated + public):**
- [x] Returns `[]` when no failures exist in the window
- [x] Returns one entry per contiguous failure run, with precise `started_at` / `ended_at`
- [x] Two separate outages within the same hour appear as two distinct incidents
- [x] `ongoing: true` when the most recent probe in the window is still failing

**Frontend:**
- [x] 24h view: 1 row × 24 hourly bars per monitor
- [x] 48h view: 2 rows × 24 bars per monitor
- [x] Green / orange / red / grey bar states render correctly
- [x] Bar tooltip: `"MMM D, HH:00 — X/Y probes OK, avg Zms"` (or `"No data"`)
- [x] Incident alerts appear below bars with precise `HH:mm` start and end times
- [x] Ongoing incidents show `severity="error"`; resolved incidents show `severity="warning"`
- [x] Dark mode: no visual regression (MUI theme tokens only)

**Tests:**
- [x] Backend: `test_status_api.py` slot count assertions updated to hour-counts
- [x] Backend: `test_public_api.py` slot count assertion updated
- [x] Backend: new tests for `/incidents` endpoint (empty, single incident, two incidents
      in same hour, ongoing incident)
- [x] Backend: new tests for `/public/status/<id>/incidents`

---

## Success Metrics

- History payload per monitor: ~72 KB → ~1.2 KB (60× reduction)
- DOM nodes per monitor: ~1,440 → 24
- Incidents display precise failure times (minute-level, not hour-level)

---

## Dependencies & Risks

| Risk | Mitigation |
|---|---|
| `status.py` and `public.py` must be updated atomically | Same PR; CI covers both |
| `UptimeSlot` type change breaks `slot.is_success` usages | Grep all call sites before merging |
| `AppStatusCard` / `PublicAppCard` need updating to pass `incidents` | Covered in file checklist |
| N+1+N request pattern (list + history + incidents per monitor) | Each call is now tiny; acceptable for expected monitor counts |

---

## File Checklist

| File | Change |
|---|---|
| `backend/app/api/status.py` | Hourly history SQL + serialisation; add `GET /<id>/incidents` route |
| `backend/app/api/public.py` | Same changes |
| `backend/tests/test_status_api.py` | Update slot count assertions; add incident endpoint tests |
| `backend/tests/test_public_api.py` | Update slot count assertion; add public incident endpoint tests |
| `frontend/src/types/status.ts` | Replace `UptimeSlot` fields; add `Incident` + `AppIncidents` types |
| `frontend/src/api/status.ts` | Add `fetchIncidents` and `fetchPublicIncidents` functions |
| `frontend/src/hooks/useStatus.ts` | Add `useIncidents` hook |
| `frontend/src/hooks/usePublicStatus.ts` | Add `usePublicIncidents` hook |
| `frontend/src/components/status/UptimeBars.tsx` | Replace `groupByHour` + client-side incident detection; accept `incidents` prop; render Alert chips |
| `frontend/src/components/status/UptimeBar.tsx` | Three-state color logic; wider bars; updated tooltip |
| `frontend/src/components/status/AppStatusCard.tsx` | Call `useIncidents`; pass to `<UptimeBars>` |
| `frontend/src/components/status/PublicAppCard.tsx` | Call `usePublicIncidents`; pass to `<UptimeBars>` |

Files confirmed **not** changing: `hooks/useStatus.ts` (existing hooks), `pages/StatusPage.tsx`,
`pages/PublicPage.tsx`, `api/client.ts`, `api/publicClient.ts`, all E2E tests.

---

## Sources & References

### Origin
- **Brainstorm:** [docs/brainstorms/2026-02-26-status-page-performance-granularity-brainstorm.md](docs/brainstorms/2026-02-26-status-page-performance-granularity-brainstorm.md)
  Key decisions carried forward: (1) backend hourly aggregation; (2) chunks-of-24 row
  grouping. **Deviation**: incident detection moved from client-side to a dedicated backend
  endpoint to correctly handle multiple outages within the same hour.

### Internal References
- History endpoints: [backend/app/api/status.py](backend/app/api/status.py), [backend/app/api/public.py](backend/app/api/public.py)
- Slot type: [frontend/src/types/status.ts](frontend/src/types/status.ts)
- Bar components: [frontend/src/components/status/UptimeBar.tsx](frontend/src/components/status/UptimeBar.tsx), [frontend/src/components/status/UptimeBars.tsx](frontend/src/components/status/UptimeBars.tsx)
- Backend tests: [backend/tests/test_status_api.py](backend/tests/test_status_api.py), [backend/tests/test_public_api.py](backend/tests/test_public_api.py)

### Institutional Learnings
- PostgreSQL lock contention in tests → `NullPool` + `session.remove()` before teardown
  (see [docs/solutions/test-failures/pytest-hang-postgres-connection-leak.md](docs/solutions/test-failures/pytest-hang-postgres-connection-leak.md))
