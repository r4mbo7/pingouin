---
status: pending
priority: p3
issue_id: "019"
tags: [code-review, performance, frontend, typescript]
dependencies: ["006"]
---

# Frontend N+1: Each `PublicAppCard` Fires Its Own History Request

## Problem Statement

Each `PublicAppCard` independently calls `usePublicHistory(app.id, hours)` on mount. With N apps, this fires N parallel history requests simultaneously, every 60 seconds. When the `hours` toggle changes, all N cards simultaneously invalidate and re-fetch. At default settings, a visitor with 10 monitored apps generates 10 history requests every 60 seconds in addition to the status poll every 30 seconds.

## Findings

- `frontend/src/pages/PublicPage.tsx` line 20: each card has its own `usePublicHistory` hook
- `frontend/src/hooks/usePublicStatus.ts` lines 12-19: `refetchInterval: 60_000`
- **Agent:** performance-oracle (P1)

## Note

This is P3 because for typical self-hosted installs (few apps, few visitors) this is not noticeable. Becomes significant at 20+ apps or high traffic.

## Proposed Solution

Add a bulk history endpoint `GET /api/v1/public/status/history?hours=24` returning all apps' history in one response. Update `PublicPage` to use a single query. This requires backend changes (related to 006).

Alternatively, implement lazy loading (fetch history only on card click/expand).

## Technical Details

**Affected files:**
- `frontend/src/pages/PublicPage.tsx`
- `frontend/src/hooks/usePublicStatus.ts`
- `backend/app/api/public.py` (new bulk endpoint)

## Acceptance Criteria

- [ ] Switching `hours` triggers 1 request (not N) — OR
- [ ] History is fetched lazily per card on demand

## Work Log

- 2026-02-26: Identified by performance-oracle (P1) during v1 release review
