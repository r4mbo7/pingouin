---
title: Merge Apps page into Dashboard
type: refactor
status: completed
date: 2026-02-27
---

# Merge Apps page into Dashboard

The `/apps` route duplicates navigation and forces users to switch pages to manage apps. Consolidating CRUD management into the Dashboard gives a single view of monitoring status **and** lets users add, edit, or delete apps without context-switching.

## Problem Statement / Motivation

The Apps page and Dashboard page both show the same list of apps, just in different forms. Users must navigate between pages to do related work (e.g. check status, then go add an app). The Apps page adds sidebar complexity for minimal gain — a simple uptime monitor doesn't need a separate admin page.

## Proposed Solution

- Delete `AppsPage` and `AppTable` — they are replaced by an enhanced `DashboardPage`
- Add inline **Edit** / **Delete** `IconButton` actions to each per-app card on the Dashboard (transplanted directly from `AppTable`)
- Add a global **Add App** button to the Dashboard page header (same as in `AppsPage`)
- Wire `AppFormDialog` and `DeleteConfirmDialog` into `DashboardPage` (moved from `AppsPage`, no changes to the dialogs themselves)
- Remove the `/apps` route and sidebar nav item
- Redirect `/apps` → `/dashboard` for any bookmarked links
- Update Playwright E2E tests that cover the removed route

## Technical Considerations

### Type divergence — `AppStatusSummary` vs `App`

`DashboardPage` maps over `AppStatusSummary[]` (from `useStatus()`), but `AppFormDialog` and `DeleteConfirmDialog` type their `app` prop as `App`.
Both share `id`, `name`, `url`, `is_active` — all that the dialogs actually use. Two clean options:

- **Option A (recommended):** Widen dialog prop types to `Pick<App, 'id' | 'name' | 'url' | 'is_active'>` — more accurate, no extra fetch
- **Option B:** Call `useApps()` alongside `useStatus()` in `DashboardPage` and look up the `App` by id when opening a dialog

Option A avoids a second network request and keeps the page at one data source for the list.

### Inline card action layout

Current card right-side `Box` (DashboardPage:87–94) holds uptime percentage + `StatusBadge`. Append the `IconButton` group after `StatusBadge`, keeping the same `display="flex" alignItems="center" gap={2}` wrapper. Pattern transplanted verbatim from `AppTable.tsx:65–79`:

```tsx
<Tooltip title="Edit">
  <IconButton size="small" aria-label="Edit" onClick={() => setEditApp(app)}>
    <EditIcon fontSize="small" />
  </IconButton>
</Tooltip>
<Tooltip title="Delete">
  <IconButton size="small" aria-label="Delete" color="error" onClick={() => setDeleteApp(app)}>
    <DeleteIcon fontSize="small" />
  </IconButton>
</Tooltip>
```

### Empty state

Dashboard currently links to `/apps` in its empty state (`DashboardPage:71`). Replace the `RouterLink` with a button that opens `AppFormDialog` directly.

### Cache invalidation

No change needed. `useCreateApp`, `useUpdateApp`, `useDeleteApp` already invalidate `APPS_QUERY_KEY`. The status list (`useStatus`) has its own `STATUS_QUERY_KEY` and auto-refetches every 30s — the mutation hooks also invalidate it, so the card list stays fresh after CRUD operations without additional wiring.

## System-Wide Impact

- **Interaction graph**: CRUD mutations → invalidate both `APPS_QUERY_KEY` and `STATUS_QUERY_KEY` → `DashboardPage` re-renders with fresh data. No additional side effects.
- **Error propagation**: `AppFormDialog` handles its own mutation errors inline. No change.
- **State lifecycle risks**: None — all state (`formOpen`, `editApp`, `deleteApp`) is local to `DashboardPage` and reset when dialogs close.
- **API surface parity**: No backend changes. All existing endpoints remain.
- **Integration test scenarios**: Playwright `apps.spec.ts` covers the critical user flow; must be rewritten for card-based selectors on `/dashboard`.

## Acceptance Criteria

- [x] `/dashboard` shows per-app cards with **Edit** and **Delete** `IconButton` actions inline
- [x] **Add App** button in Dashboard header opens `AppFormDialog` in create mode
- [x] Editing an app pre-populates the form with current name/URL/active state
- [x] Deleting an app shows confirmation dialog; on confirm the card disappears
- [x] Dashboard card list refreshes immediately after any CRUD operation
- [x] `/apps` route redirects to `/dashboard` (no 404)
- [x] **Apps** item removed from sidebar
- [x] `AppsPage.tsx` and `AppTable.tsx` are deleted from the codebase
- [x] Playwright E2E: `apps.spec.ts` navigates to `/dashboard` and uses card-based locators
- [x] Playwright E2E: `status.spec.ts` no longer tests `/apps` sidebar link
- [x] No TypeScript errors (`tsc --noEmit`)

## Change Inventory

| File | Action | Notes |
|---|---|---|
| `frontend/src/pages/AppsPage.tsx` | **Delete** | Replaced entirely by enhanced `DashboardPage` |
| `frontend/src/components/apps/AppTable.tsx` | **Delete** | Only used by `AppsPage`; action buttons transplanted to cards |
| `frontend/src/pages/DashboardPage.tsx` | **Rewrite** | Add CRUD state + handlers + dialogs + inline actions; fix empty state |
| `frontend/src/components/layout/AppShell.tsx` | **Modify** | Remove `Apps` nav item and `AppsIcon` import (line 21) |
| `frontend/src/router.tsx` | **Modify** | Remove `/apps` route + `AppsPage` import; add redirect `/apps` → `/dashboard` |
| `frontend/src/components/apps/AppFormDialog.tsx` | **No change** | Self-contained; import destination shifts |
| `frontend/src/components/apps/DeleteConfirmDialog.tsx` | **No change** | Same |
| `frontend/src/hooks/useApps.ts` | **No change** | All exports still needed |
| `frontend/src/hooks/useStatus.ts` | **No change** | Already consumed by Dashboard |
| `frontend/e2e/apps.spec.ts` | **Rewrite** | `/apps` → `/dashboard`; row selectors → card selectors |
| `frontend/e2e/status.spec.ts` | **Modify** | Remove sidebar `/apps` link navigation test (lines 38–46) |
| Backend (all) | **No change** | Pure frontend refactor |

## Dependencies & Risks

- **No new dependencies** — all required components, hooks, and dialogs already exist
- **Playwright selectors**: `apps.spec.ts` uses `getByRole('row')` and `getByText(/no apps configured/i)` from `AppTable` — both must be replaced with card-based selectors after the merge. Ensure `aria-label="Edit"` and `aria-label="Delete"` are preserved on the transplanted `IconButton` elements.
- **Type widening**: If `AppFormDialog` prop type is widened, check for any downstream TypeScript effects.

## Sources & References

### Internal References

- `DashboardPage` card structure: [frontend/src/pages/DashboardPage.tsx](frontend/src/pages/DashboardPage.tsx#L78-L97)
- Action buttons to transplant: [frontend/src/components/apps/AppTable.tsx](frontend/src/components/apps/AppTable.tsx#L65-L79)
- Nav items to modify: [frontend/src/components/layout/AppShell.tsx](frontend/src/components/layout/AppShell.tsx#L19-L23)
- Route to remove: [frontend/src/router.tsx](frontend/src/router.tsx#L32-L38)
- E2E test file to rewrite: [frontend/e2e/apps.spec.ts](frontend/e2e/apps.spec.ts)
- E2E test file to update: [frontend/e2e/status.spec.ts](frontend/e2e/status.spec.ts#L38-L46)
