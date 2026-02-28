---
title: "feat: Per-app public status page"
type: feat
status: completed
date: 2026-02-27
---

# feat: Per-app public status page

## Overview

Add a dedicated public page at `/status/<app_id>` that shows uptime bars, incidents, and current status scoped to a single monitored application. Entry points are added to both the authenticated Apps page (`/apps`) and the public status page (`/public`). The page requires no authentication and mirrors the display of the main public status page but for one app only.

## Problem Statement / Motivation

Users currently can only view all monitors at once on the public `/public` page. There is no way to share or bookmark a direct link to a single application's health history. Ops teams and external stakeholders often need a focused view for a single service. The backend already exposes per-app history and incidents endpoints — only a new frontend page, one additional backend summary endpoint, and navigation links are missing.

## Proposed Solution

1. **New backend endpoint** `GET /api/v1/public/status/<uuid:app_id>` — returns single-app current status (mirrors one row from the existing list endpoint, omitting `url`).
2. **New frontend page** `frontend/src/pages/PublicAppPage.tsx` — a public page that uses `useParams` to get the app ID, fetches summary + history + incidents, and renders the existing `UptimeBars` component.
3. **New route** `/status/:appId` registered in `router.tsx` without `ProtectedRoute`.
4. **Navigation links** from `PublicPage` (app card) and `AppTable` (apps row) to the new page.
5. **New data-fetching hook** `usePublicAppSummary(appId)` wrapping the new endpoint.

## Technical Considerations

### Architecture

- The per-app page is **always public** — it always uses `publicClient.ts`, never exposes the monitored URL (omitted from public API intentionally), and never wraps in `AppShell`.
- A "← All services" back-link pointing to `/public` is included so direct URL visitors have a navigation path.
- The page uses TanStack Query with `enabled: !!appData` to gate history and incidents queries on a successful summary response, avoiding triple 404 fan-out.
- The new backend endpoint follows the exact pattern of `get_public_history` in `public.py` — the same `is_active` check and 404 for unknown/inactive apps.

### Decided edge cases (from SpecFlow analysis)

| Case | Behaviour |
|---|---|
| Invalid or unknown `app_id` | Styled "Monitor not found" message + link to `/public`. No redirect. |
| Inactive app | Same as not found (public API already returns 404 for inactive apps on all per-app endpoints). |
| Malformed UUID | Flask routing rejects it with 404; frontend handles identically to "not found". |
| App with no probe history | `UptimeBars` renders empty/grey bars (component already handles empty slot arrays). |

### URL routing

New route is `/status/:appId` (not `/public/status/:appId`) to produce clean shareable URLs. It must be added before the wildcard catch-all in `router.tsx`:

```tsx
{ path: '/status/:appId', element: <PublicAppPage /> },  // no ProtectedRoute
{ path: '*',              element: <Navigate to="/dashboard" replace /> },
```

Note: existing `/status` route (authenticated, exact) is unaffected — React Router distinguishes `/status` from `/status/:appId`.

### Hours toggle

Same 24h / 48h toggle as `PublicPage`, defaulting to 24h. The selected value is **not** persisted to the URL query string in this iteration (simplicity for v1, can be revisited).

### Auto-refresh

New summary endpoint polled every 30 s (matching the list endpoint). History and incidents retain their 60 s interval.

### `document.title`

- While loading: `'Pingouin Status'`
- After data loads: `'<App Name> — Pingouin Status'`
- On 404 / error: `'Monitor Not Found — Pingouin Status'`

## Acceptance Criteria

### Backend

- [x] `GET /api/v1/public/status/<uuid:app_id>` returns `{id, name, current_status, uptime_24h_pct, last_probed_at}` with HTTP 200 for a known active app
- [x] Returns 404 `{"error": "App not found"}` for an unknown UUID or an inactive app
- [x] No `url` field is present in the response
- [x] Endpoint requires no authentication (no `@jwt_required`)
- [x] Tests in `backend/tests/test_public_api.py` cover: happy path, unknown UUID, inactive app

### Frontend — Routing

- [x] Route `/status/:appId` is present in `router.tsx` without `ProtectedRoute`
- [x] Navigating directly to `/status/<valid-uuid>` renders `PublicAppPage` (no redirect to login)
- [x] Navigating to `/status/<unknown-uuid>` renders "Monitor not found" — does not redirect

### Frontend — `PublicAppPage`

- [x] Shows app name as a heading
- [x] Shows current status badge (up/down)
- [x] Shows uptime percentage for the selected hours window
- [x] Shows `UptimeBars` with history slots for the selected window
- [x] Shows incidents list via existing `UptimeBars` incident alert rendering
- [x] Includes a "← All services" link to `/public`
- [x] Includes 24h / 48h hours toggle; default is 24h
- [x] Sets `document.title` correctly on load, after data load, and on error
- [x] Loading state is shown while API calls are in flight
- [x] Error / 404 state shows styled "Monitor not found" message
- [x] History and incidents queries are only enabled after summary query succeeds
- [x] Summary query refetches every 30 s; history and incidents every 60 s

### Frontend — Entry points

- [x] App name in `PublicAppCard` on `/public` is a `RouterLink` to `/status/<app.id>`
- [x] A row in `AppTable` (on `/apps`) links to `/status/<app.id>` — either via the name cell or a dedicated "View status" icon button alongside Edit/Delete

## Files to Create / Modify

| Action | File |
|---|---|
| **Create** | `frontend/src/pages/PublicAppPage.tsx` |
| **Modify** | `frontend/src/router.tsx` — add `/status/:appId` route |
| **Modify** | `frontend/src/api/status.ts` — add `fetchPublicAppSummary(appId)` |
| **Modify** | `frontend/src/hooks/usePublicStatus.ts` — add `usePublicAppSummary(appId)` hook |
| **Modify** | `frontend/src/pages/PublicPage.tsx` — wrap app card name in `RouterLink` |
| **Modify** | `frontend/src/components/apps/AppTable.tsx` — add link to per-app status page |
| **Modify** | `backend/app/api/public.py` — add `GET /status/<uuid:app_id>` endpoint |
| **Modify** | `backend/tests/test_public_api.py` — add tests for new endpoint |

## Key Code Patterns to Follow

**New backend endpoint** (mirrors `get_public_history` at `public.py:102`):

```python
# backend/app/api/public.py
@public_bp.get("/status/<uuid:app_id>")
def get_public_app_status(app_id):
    app = App.query.filter_by(id=app_id, is_active=True).first()
    if not app:
        return {"error": "App not found"}, 404
    # ... same DISTINCT ON + COUNT FILTER logic as get_public_status, scoped to app_id
    return {"id": str(app.id), "name": app.name, "current_status": ..., "uptime_24h_pct": ..., "last_probed_at": ...}
```

**New hook** (mirrors `usePublicHistory` at `usePublicStatus.ts:12`):

```typescript
// frontend/src/hooks/usePublicStatus.ts
export function usePublicAppSummary(appId: string) {
  return useQuery({
    queryKey: ['public', appId, 'summary'],
    queryFn: () => fetchPublicAppSummary(appId),
    enabled: !!appId,
    refetchInterval: 30_000,
  })
}
```

**New page structure**:

```typescript
// frontend/src/pages/PublicAppPage.tsx
export default function PublicAppPage() {
  const { appId } = useParams<{ appId: string }>()
  const [hours, setHours] = useState(24)

  const summary = usePublicAppSummary(appId!)
  const history = usePublicHistory(appId!, hours, { enabled: summary.isSuccess })
  const incidents = usePublicIncidents(appId!, hours, { enabled: summary.isSuccess })

  // set document.title, render status badge, UptimeBars, hours toggle, back link
}
```

**Entry point in `PublicPage.tsx`** (wrap existing Typography):

```tsx
// Within PublicAppCard, wrap app name
<Link component={RouterLink} to={`/status/${app.id}`} underline="hover" color="inherit">
  {app.name}
</Link>
```

**Entry point in `AppTable.tsx`** — add icon button (following existing Edit/Delete pattern):

```tsx
// In the actions cell of each row
<Tooltip title="View status page">
  <IconButton component={RouterLink} to={`/status/${app.id}`} size="small">
    <OpenInNewIcon fontSize="small" />
  </IconButton>
</Tooltip>
```

## Dependencies & Risks

| Item | Note |
|---|---|
| `react-router-dom` `useParams` | Already used, no new dep needed |
| New public API endpoint | Simple read-only query, low risk; follows existing pattern exactly |
| `UptimeBars` reuse | Component already accepts `slots` + `incidents` as props — no changes needed |
| Route order sensitivity | New route must be placed before the `*` wildcard catch-all |
| `usePublicHistory` / `usePublicIncidents` `enabled` option | Both hooks need to accept an `enabled` override option (currently they don't — a small change is needed to pass `{ enabled: !!appId }` through, or wrap with a conditional query) |

## Out of Scope (v1)

- Hours value persisted in URL query string (`/status/<id>?hours=48`)
- 7-day history toggle (backend supports up to 168 h, but not exposed in UI yet)
- Clickable links from the authenticated `/status` (all-apps) page
- Showing monitored URL on the per-app page for authenticated users
- "Monitoring paused" distinction vs "not found" for inactive apps
- Animation / flash on status change between refetches

## Sources & References

### Internal References

- Public API endpoints: [backend/app/api/public.py](backend/app/api/public.py)
- Status API endpoints: [backend/app/api/status.py](backend/app/api/status.py)
- UptimeBars component: [frontend/src/components/status/UptimeBars.tsx](frontend/src/components/status/UptimeBars.tsx)
- Public page: [frontend/src/pages/PublicPage.tsx](frontend/src/pages/PublicPage.tsx)
- Apps table: [frontend/src/components/apps/AppTable.tsx](frontend/src/components/apps/AppTable.tsx)
- Public status hooks: [frontend/src/hooks/usePublicStatus.ts](frontend/src/hooks/usePublicStatus.ts)
- Public API functions: [frontend/src/api/status.ts](frontend/src/api/status.ts)
- Router: [frontend/src/router.tsx](frontend/src/router.tsx)
- Public API tests: [backend/tests/test_public_api.py](backend/tests/test_public_api.py)
