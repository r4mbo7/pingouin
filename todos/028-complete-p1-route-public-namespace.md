---
status: complete
priority: p1
issue_id: "028"
tags: [code-review, routing, architecture, ux]
dependencies: []
---

# Route `/status/:appId` Mixes Public and Protected Namespaces — Should Be `/public/status/:appId`

## Problem Statement

The new per-app public status page is registered at `/status/:appId`, but the existing authenticated all-apps status page lives at `/status`. This splits the `/status` namespace between a public (unauthenticated) parameterised route and a protected (JWT-guarded) exact route. The public all-apps page lives at `/public` — the per-app page should be co-located at `/public/status/:appId` to keep all unauthenticated routes under `/public/` and all authenticated routes under `/status/`, `/dashboard/`, and `/apps/`.

## Findings

- `frontend/src/router.tsx` lines 19-22: `{ path: '/status/:appId', element: <PublicAppPage /> }` — no `ProtectedRoute`
- `frontend/src/router.tsx` lines 40-46: `{ path: '/status', element: <ProtectedRoute>...</ProtectedRoute> }` — JWT-guarded
- A user navigating to `/status` is redirected to login, but `/status/<uuid>` gives a public page with no auth — confusing namespace
- `frontend/src/pages/PublicPage.tsx` line 31: link generates `/status/${app.id}` — should generate `/public/status/${app.id}`
- `frontend/src/components/apps/AppTable.tsx` line 66: `to={\`/status/${app.id}\`` — same issue

**Agents:** architecture-strategist (HIGH), kieran-typescript-reviewer (MEDIUM), code-simplicity-reviewer (MEDIUM)

## Proposed Solutions

### Option A — Move to `/public/status/:appId` (Recommended)

```typescript
// router.tsx
{ path: '/public/status/:appId', element: <PublicAppPage /> }

// PublicPage.tsx
<Link component={RouterLink} to={`/public/status/${app.id}`} ...>

// AppTable.tsx
<IconButton component={RouterLink} to={`/public/status/${app.id}`} ...>

// PublicAppPage.tsx back-link (already correct — points to /public)
```
- **Pros:** All public routes under `/public/`; clear namespace separation; easier auth audit
- **Cons:** Minor: shared links using the old `/status/<id>` URL will 404
- **Effort:** Small (4 files, trivial string change)
- **Risk:** Low

### Option B — Keep `/status/:appId`, add redirect from `/public/status/:appId`

Add a redirect route so both paths work. More complex, not recommended.

## Recommended Action

Option A.

## Technical Details

**Affected files:**
- `frontend/src/router.tsx` line 20
- `frontend/src/pages/PublicPage.tsx` line 31
- `frontend/src/components/apps/AppTable.tsx` line 66
- `frontend/src/pages/PublicAppPage.tsx` — back-link remains `/public` (no change)

## Acceptance Criteria

- [ ] Route is `{ path: '/public/status/:appId', element: <PublicAppPage /> }`
- [ ] `PublicPage.tsx` app name link points to `/public/status/${app.id}`
- [ ] `AppTable.tsx` view-status button points to `/public/status/${app.id}`
- [ ] Back-link in `PublicAppPage` still points to `/public`
- [ ] No `/status/:appId` route remains in `router.tsx`

## Work Log

- 2026-02-27: Identified by architecture-strategist, kieran-typescript-reviewer, code-simplicity-reviewer during per-app status page review
