---
status: pending
priority: p3
issue_id: "034"
tags: [code-review, typescript, simplicity]
dependencies: []
---

# `options` Object Bag Should Be a Plain `enabled` Boolean

## Problem Statement

`usePublicHistory` and `usePublicIncidents` accept an `options?: { enabled?: boolean }` bag, but there is exactly one caller that passes it (`PublicAppPage`) with exactly one key. A plain optional boolean parameter is simpler, follows TanStack Query's own internal naming, and removes the `options?.enabled ?? true` optional-chaining read.

## Findings

- `frontend/src/hooks/usePublicStatus.ts` lines 12, 21: `options?: { enabled?: boolean }`
- `frontend/src/pages/PublicAppPage.tsx` lines 23-24: `{ enabled: summaryOk }`

**Agents:** code-simplicity-reviewer

## Proposed Solutions

### Option A — Flatten to plain boolean (Recommended)
```typescript
export function usePublicHistory(appId: string, hours = 24, enabled = true) {
  return useQuery({
    ...
    enabled: !!appId && enabled,
  })
}
// called as:
usePublicHistory(appId, hours, summaryOk)
```
- **Effort:** Small
- **Risk:** Zero (same logic, cleaner API)

## Recommended Action

Option A, as part of fixing todo 030 (waterfall removal). If the `enabled` param is removed entirely per todo 030, this todo is superseded.

## Technical Details

**Affected files:**
- `frontend/src/hooks/usePublicStatus.ts` lines 12-27
- `frontend/src/pages/PublicAppPage.tsx` lines 23-24

## Acceptance Criteria

- [ ] `usePublicHistory` and `usePublicIncidents` accept `enabled?: boolean` not `options?: { enabled?: boolean }`
- [ ] All callers updated
- [ ] TypeScript compiles clean

## Work Log

- 2026-02-27: Identified by code-simplicity-reviewer during per-app status page review
