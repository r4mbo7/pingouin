---
status: complete
priority: p2
issue_id: "015"
tags: [code-review, frontend, typescript, ux]
dependencies: []
---

# `PublicAppCard` Shows Blank When History Fetch Fails (No Error State)

## Problem Statement

When `usePublicHistory` fails (network error, backend 500), `isLoading` is false and `history` is undefined. The card renders the name, status badge, and a divider — then nothing below it. A public visitor sees an empty rectangle with no explanation. Unlike the admin dashboard where a retry button exists, public visitors have no recovery path.

## Findings

- `frontend/src/pages/PublicPage.tsx` line 20: `const { data: history, isLoading } = usePublicHistory(...)` — `isError` not destructured
- Lines 41-45: `{isLoading ? <LoadingSpinner /> : history ? <UptimeBars ... /> : null}` — `null` when error
- **Agent:** kieran-typescript-reviewer (P2)

## Proposed Solution

```tsx
function PublicAppCard({ app, hours }: { app: PublicAppStatus; hours: number }) {
  const { data: history, isLoading, isError } = usePublicHistory(app.id, hours)

  return (
    <Card sx={{ mb: 3 }}>
      <CardContent>
        {/* ... header ... */}
        <Divider sx={{ my: 1.5 }} />
        {isLoading && <LoadingSpinner />}
        {isError && (
          <Typography variant="body2" color="text.secondary">
            Could not load history.
          </Typography>
        )}
        {!isLoading && !isError && history && <UptimeBars slots={history.slots} />}
      </CardContent>
    </Card>
  )
}
```

## Technical Details

**Affected files:** `frontend/src/pages/PublicPage.tsx` lines 19-48

## Acceptance Criteria

- [ ] When history fetch fails, card shows "Could not load history." message
- [ ] Loading spinner shown during fetch
- [ ] UptimeBars shown on success
- [ ] All three states (loading, error, success) are visually distinct

## Work Log

- 2026-02-26: Identified by kieran-typescript-reviewer (P2) during v1 release review
