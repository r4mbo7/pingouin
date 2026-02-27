---
status: complete
priority: p2
issue_id: "023"
tags: [code-review, frontend, typescript, ux]
dependencies: []
---

# Ongoing Incidents Render a Misleading End Time

## Problem Statement

`UptimeBars.tsx` renders incident alerts with both `started_at` and `ended_at` for all incidents, including ongoing ones. For an ongoing incident, `ended_at` is the timestamp of the last recorded failure probe — it is not a resolution time. Displaying it in the format "Ongoing outage: Feb 27, 10:00 – 14:30" implies the outage ended at 14:30, which is factually wrong and confusing to users.

Additionally, a cross-day outage (e.g., start: Feb 26 23:45, end: Feb 27 01:10) shows "Outage: Feb 26, 23:45 – 01:10" where the end time has no date context, making it ambiguous which day 01:10 refers to.

## Findings

- `frontend/src/components/status/UptimeBars.tsx` lines 53–58: `ended_at` rendered unconditionally
- For ongoing incidents, `ended_at` == last failure probe timestamp from `MAX(probed_at)` in the incidents SQL
- `Incident` type at `frontend/src/types/status.ts` declares `ended_at: string` (non-nullable), but semantically it is undefined for ongoing incidents
- Test `test_incidents_ongoing` confirms backend sets `ongoing: true` when the last probe is a failure
- **Agent:** kieran-typescript-reviewer (HIGH)

## Proposed Solution

**Option A — Conditionally render `ended_at` and fix cross-day format (recommended)**

```tsx
{incidents.map((inc, i) => {
  const startDay = dayjs(inc.started_at)
  const endDay = inc.ended_at ? dayjs(inc.ended_at) : null
  const endFormat = endDay && !endDay.isSame(startDay, 'day') ? 'MMM D, HH:mm' : 'HH:mm'

  return (
    <Alert key={i} severity={inc.ongoing ? 'error' : 'warning'} sx={{ py: 0 }}>
      {inc.ongoing ? 'Ongoing outage' : 'Outage'}:{' '}
      {startDay.format('MMM D, HH:mm')}
      {!inc.ongoing && endDay && (
        <>{' \u2013 '}{endDay.format(endFormat)}</>
      )}
    </Alert>
  )
})}
```

- Pros: Accurate; handles cross-day; doesn't require backend change
- Cons: None
- Effort: Small
- Risk: Low

**Option B — Change `Incident.ended_at` to `string | null` and update backend**

Make `ended_at` null for ongoing incidents in the API response, update the TypeScript type to `string | null`, and use a discriminated union:

```typescript
export type Incident =
  | { started_at: string; ended_at: string; ongoing: false }
  | { started_at: string; ended_at: null; ongoing: true }
```

- Pros: Type-safe; backend accurately models the situation
- Cons: Breaking API change; requires updating backend serialisation and tests
- Effort: Medium
- Risk: Low but broader change

**Recommended:** Option A immediately; consider Option B as a follow-up for type accuracy.

## Technical Details

**Affected files:**
- `frontend/src/components/status/UptimeBars.tsx` lines 53–58
- `frontend/src/types/status.ts` line 13 (optional: change to `string | null`)

## Acceptance Criteria

- [ ] Ongoing incidents do not show an end time
- [ ] Resolved cross-day incidents show the date in the end time when it differs from start date
- [ ] Unit test added for ongoing incident display (no end time rendered)
- [ ] Unit test added or updated for cross-day outage display

## Work Log

- 2026-02-27: Identified by kieran-typescript-reviewer during commit 236529b review
