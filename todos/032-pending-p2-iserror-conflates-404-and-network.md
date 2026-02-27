---
status: pending
priority: p2
issue_id: "032"
tags: [code-review, typescript, ux, error-handling]
dependencies: []
---

# `isError` Conflates 404 With Network/Server Errors — Wrong Message Shown

## Problem Statement

In `PublicAppPage`, `summaryError` (TanStack Query's `isError`) is true for **any** query failure: 404, 500, network timeout, CORS error. The rendered message — "Monitor not found. It may have been removed or is no longer active." — is only accurate for a 404 response. A network failure or server error would show the same misleading message, leaving the user unable to distinguish "this app doesn't exist" from "the server is down".

## Findings

- `frontend/src/pages/PublicAppPage.tsx` lines 49-57: `summaryError && <Alert>Monitor not found...`
- `frontend/src/pages/PublicAppPage.tsx` line 30: `document.title = 'Monitor Not Found...'` set for any error
- `frontend/src/hooks/usePublicStatus.ts` line 31: `usePublicAppSummary` uses `publicClient` (axios); errors are `AxiosError` with `.response?.status`

**Agents:** kieran-typescript-reviewer (LOW)

## Proposed Solutions

### Option A — Differentiate 404 from other errors (Recommended)
```typescript
import type { AxiosError } from 'axios'

const summaryAxiosError = summaryError as AxiosError | null
const is404 = summaryAxiosError?.response?.status === 404

// In render:
{summaryError && (
  <Alert severity="error" sx={{ mt: 2 }}>
    {is404
      ? 'Monitor not found. It may have been removed or is no longer active.'
      : 'Failed to load monitor status. Please try again.'}
    {' '}<Link component={RouterLink} to="/public" underline="hover">View all services</Link>.
  </Alert>
)}
```
- **Effort:** Small
- **Risk:** Zero

### Option B — Generic message for all errors
Change the message to "Could not load monitor status" — accurate for all error types, loses specificity for 404s.

## Recommended Action

Option A — the existing split between 404 and other errors is worth surfacing to users.

## Technical Details

**Affected files:**
- `frontend/src/pages/PublicAppPage.tsx` lines 26-57

## Acceptance Criteria

- [ ] 404 response shows "Monitor not found" message
- [ ] Non-404 errors show "Failed to load" or equivalent generic message
- [ ] `document.title` also reflects the distinction

## Work Log

- 2026-02-27: Identified by kieran-typescript-reviewer during per-app status page review
