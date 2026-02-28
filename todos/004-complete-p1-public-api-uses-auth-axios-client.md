---
status: pending
priority: p1
issue_id: "004"
tags: [code-review, security, frontend, typescript]
dependencies: []
---

# Public API Functions Use Authenticated `apiClient` with 401→/login Interceptor

## Problem Statement

`fetchPublicStatus` and `fetchPublicHistory` in `frontend/src/api/status.ts` use the shared `apiClient` instance. This client has:
1. A **request interceptor** that attaches `Authorization: Bearer <token>` from localStorage to every request
2. A **response interceptor** that calls `window.location.href = '/login'` on any 401 response

The public endpoints are intentionally unauthenticated, but if the backend returns a 401 for any reason (misconfiguration, future regression, proxy error), a public visitor will be silently redirected to `/login` — a completely confusing experience for someone who has never logged in. Additionally, logged-in admins will have their JWT unnecessarily attached to every public poll.

## Findings

- `frontend/src/api/status.ts` lines 21-31: `fetchPublicStatus` and `fetchPublicHistory` import and use `apiClient`
- `frontend/src/api/client.ts` lines 8-14: request interceptor attaches `Bearer` token
- `frontend/src/api/client.ts` lines 16-25: response interceptor redirects to `/login` on 401
- `frontend/src/hooks/usePublicStatus.ts`: hooks call the above fetch functions
- All confirmed by TypeScript reviewer (P1), architecture-strategist (P1), agent-native reviewer

## Proposed Solutions

### Option A — Create a separate `publicClient` (Recommended)
Create `frontend/src/api/publicClient.ts`:
```typescript
import axios from 'axios'

const publicClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL ?? '/api/v1',
  headers: { 'Content-Type': 'application/json' },
})

export default publicClient
```
Update `fetchPublicStatus` and `fetchPublicHistory` to import `publicClient` instead of `apiClient`.
- **Pros:** Clean separation, no auth coupling, correct behaviour for unauthenticated visitors
- **Cons:** New file (minimal)
- **Effort:** Small
- **Risk:** None

### Option B — Handle 401 differently in apiClient interceptor
Make the 401 redirect conditional (only redirect if on an authenticated route).
- **Pros:** No new file
- **Cons:** Couples route awareness into the API layer — messy
- **Effort:** Small
- **Risk:** Medium (could break existing auth redirect)

## Recommended Action

Option A — cleanest separation of concerns.

## Technical Details

**Affected files:**
- `frontend/src/api/status.ts` lines 21-31 (change import)
- `frontend/src/api/publicClient.ts` (new file)

## Acceptance Criteria

- [ ] `fetchPublicStatus` and `fetchPublicHistory` use a plain axios instance
- [ ] Public page does not redirect to `/login` on network error
- [ ] Logged-in admin visiting `/public` does not send JWT to public endpoint
- [ ] Existing authenticated fetch functions still use `apiClient` unchanged

## Work Log

- 2026-02-26: Identified by kieran-typescript-reviewer (P1) and architecture-strategist (P1) during v1 release review
