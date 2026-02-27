---
status: complete
priority: p1
issue_id: "027"
tags: [code-review, typescript, type-safety]
dependencies: []
---

# `appId!` Non-Null Assertion Should Be Replaced With Explicit Guard

## Problem Statement

`PublicAppPage` calls `useParams<{ appId: string }>()` and then immediately uses `appId!` (non-null assertion) on three hook calls. In React Router v6, `useParams` returns `{ appId: string | undefined }` — the type parameter you provide is widened to include `undefined`. The `!` suppresses a real TypeScript warning and silently passes `undefined` (coerced to the string `"undefined"`) to the API if the component is ever rendered outside its route. An early-return guard is the correct pattern.

## Findings

- `frontend/src/pages/PublicAppPage.tsx` lines 19-24: `appId` is `string | undefined`, `appId!` used 3 times
- `frontend/src/hooks/usePublicStatus.ts` lines 12, 21, 30: hook params typed as `appId: string` but receive `string | undefined` at call sites

**Agents:** kieran-typescript-reviewer (HIGH)

## Proposed Solutions

### Option A — Early-return guard (Recommended)
```typescript
const { appId } = useParams<{ appId: string }>()

if (!appId) return null  // Cannot happen given route definition, but makes type narrowing explicit

const { data: appData, ... } = usePublicAppSummary(appId)  // no ! needed
const { data: history, ... } = usePublicHistory(appId, hours, { enabled: summaryOk })
const { data: incidents } = usePublicIncidents(appId, hours, { enabled: summaryOk })
```
- **Pros:** Types align correctly; `enabled: !!appId` guards in hooks become redundant
- **Effort:** Small
- **Risk:** Zero

## Recommended Action

Option A. Add `if (!appId) return null` after line 19, remove the three `!` assertions.

## Technical Details

**Affected files:**
- `frontend/src/pages/PublicAppPage.tsx` lines 19-24

## Acceptance Criteria

- [ ] No `appId!` non-null assertions in `PublicAppPage.tsx`
- [ ] `tsc --noEmit` passes
- [ ] Early-return guard present after `useParams`

## Work Log

- 2026-02-27: Identified by kieran-typescript-reviewer during per-app status page review
