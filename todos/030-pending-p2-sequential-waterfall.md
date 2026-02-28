---
status: pending
priority: p2
issue_id: "030"
tags: [code-review, performance, frontend, tanstack-query]
dependencies: []
---

# History and Incidents Requests Artificially Blocked on Summary — Unnecessary Waterfall

## Problem Statement

In `PublicAppPage`, history and incidents queries are gated with `{ enabled: summaryOk }`, meaning they cannot fire until the summary request completes and React re-renders. This adds a minimum of one full request round-trip (~300–600ms on mobile) before uptime bars can start loading. The guard was intended to prevent 404 fan-out for invalid app IDs, but the history and incidents endpoints already return 404 for inactive/unknown apps server-side — the client-side gate provides no additional benefit.

## Findings

- `frontend/src/pages/PublicAppPage.tsx` lines 23-24: `enabled: summaryOk` on history and incidents
- `backend/app/api/public.py` lines 170-172, 232-235: both history and incidents endpoints already do `if not app or not app.is_active: return 404`
- Performance agent estimated 300-600ms of artificial serialization on first load and on every hours toggle

**Agents:** performance-oracle (HIGH)

## Proposed Solutions

### Option A — Remove `enabled: summaryOk`, use `enabled: !!appId` (Recommended)
```typescript
const { data: history, ... } = usePublicHistory(appId!, hours)  // or { enabled: !!appId }
const { data: incidents } = usePublicIncidents(appId!, hours)   // same
```
All three requests fire in parallel on mount. The `summaryError` branch already prevents `UptimeBars` from rendering, so there is no visual race condition. A 404 from history/incidents is silently swallowed (they render nothing).
- **Pros:** Eliminates artificial serialization; all data loads in parallel
- **Effort:** Small
- **Risk:** Low — backend already guards 404

### Option B — Keep the waterfall but accept the UX tradeoff
No change. History loads slightly slower but the page structure is simpler to reason about.

## Recommended Action

Option A.

## Technical Details

**Affected files:**
- `frontend/src/pages/PublicAppPage.tsx` lines 23-24

## Acceptance Criteria

- [ ] `usePublicHistory` and `usePublicIncidents` no longer gated on `summaryOk`
- [ ] All three requests fire in parallel on page load
- [ ] Error state still shows correctly when summary returns 404
- [ ] UptimeBars only renders when both summary and history data are present

## Work Log

- 2026-02-27: Identified by performance-oracle during per-app status page review
