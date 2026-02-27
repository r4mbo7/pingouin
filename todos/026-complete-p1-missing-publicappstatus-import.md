---
status: complete
priority: p1
issue_id: "026"
tags: [code-review, typescript, compile-error]
dependencies: []
---

# Missing `PublicAppStatus` import in `status.ts` — Compile Error

## Problem Statement

`fetchPublicAppSummary` in `frontend/src/api/status.ts` declares its return type as `Promise<PublicAppStatus>`, but `PublicAppStatus` is never imported in that file. This is a compile error that TypeScript would surface immediately. The type is defined in `frontend/src/types/status.ts` and is already imported in `PublicPage.tsx`, but not in `status.ts`.

## Findings

- `frontend/src/api/status.ts` line 3: import list does not include `PublicAppStatus`
- `frontend/src/api/status.ts` line 48: `Promise<PublicAppStatus>` references the unimported type
- `frontend/src/types/status.ts` line 49: `PublicAppStatus` is defined here

**Agents:** kieran-typescript-reviewer (CRITICAL), architecture-strategist (MEDIUM)

## Proposed Solutions

### Option A — Add import (Recommended)
```typescript
// frontend/src/api/status.ts line 3
import type { AppHistory, AppIncidents, AppStatusSummary, PublicAppStatus, PublicStatusResponse, StatusSummary } from '../types/status'
```
- **Effort:** Small (1 line)
- **Risk:** Zero

## Recommended Action

Option A. One-line fix.

## Technical Details

**Affected files:**
- `frontend/src/api/status.ts` line 3

## Acceptance Criteria

- [ ] `PublicAppStatus` added to the import in `status.ts`
- [ ] `tsc --noEmit` passes with no type errors

## Work Log

- 2026-02-27: Identified by kieran-typescript-reviewer and architecture-strategist agents during per-app status page review
