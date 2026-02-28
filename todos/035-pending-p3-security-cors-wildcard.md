---
status: pending
priority: p3
issue_id: "035"
tags: [code-review, security, cors]
dependencies: []
---

# CORS Wildcard `origins: "*"` Covers Authenticated Endpoints

## Problem Statement

`CORS(app, resources={r"/api/*": {"origins": "*"}})` applies a blanket wildcard to all API routes including the JWT-protected `/api/v1/apps/`, `/api/v1/status/`, and `/api/v1/admin/` endpoints. The risk is low in the current single-user JWT architecture (Bearer tokens prevent credential-forwarding CSRF), but would become significant if auth is ever extended to cookies or multi-user. The public endpoints (`/api/v1/public/`) legitimately need `origins: "*"`.

## Findings

- `backend/app/__init__.py` line 25: `CORS(app, resources={r"/api/*": {"origins": "*"}})`
- Authenticated routes: `/api/v1/apps/`, `/api/v1/status/`, `/api/v1/admin/`, `/api/v1/auth/`
- Public routes: `/api/v1/public/` — wildcard is correct here

**Agents:** security-sentinel (MEDIUM)

## Proposed Solutions

### Option A — Scope by route prefix (Recommended)
```python
CORS(app, resources={
    r"/api/v1/public/*": {"origins": "*"},
    r"/api/v1/*": {"origins": os.environ.get("ALLOWED_ORIGIN", "http://localhost:5173")},
})
```
- **Effort:** Small
- **Risk:** Low (requires adding `ALLOWED_ORIGIN` to `.env.example`)

### Option B — Document risk, defer to post-v1
Add a comment explaining why wildcard is acceptable for v1 single-user deployment.

## Recommended Action

Option B for v1 (document), Option A as a near-term follow-up.

## Technical Details

**Affected files:**
- `backend/app/__init__.py` line 25
- `.env.example` — add `ALLOWED_ORIGIN`

## Acceptance Criteria

- [ ] Either CORS is scoped per route prefix, or a code comment explains the wildcard is acceptable for single-user JWT auth only

## Work Log

- 2026-02-27: Identified by security-sentinel during per-app status page review
