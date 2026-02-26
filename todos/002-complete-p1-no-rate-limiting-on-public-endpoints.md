---
status: pending
priority: p1
issue_id: "002"
tags: [code-review, security, performance, nginx]
dependencies: []
---

# No Rate Limiting on Unauthenticated Public Endpoints

## Problem Statement

`GET /api/v1/public/status` executes 3N+1 SQL queries per request (3 queries per app). `GET /api/v1/public/status/<id>/history` runs a `generate_series` producing up to 10,080 rows. Both are fully unauthenticated. A single misbehaving client can saturate the PostgreSQL connection pool or generate sustained CPU load. Combined with the frontend polling every 30 seconds and N concurrent visitors each spawning N+1 history requests, this is a DoS amplification vector.

## Findings

- `backend/app/api/public.py` line 13, 83: No rate limiting decorator or middleware
- `frontend/nginx.conf`: No `limit_req_zone` or `limit_req` directive
- `usePublicStatus` polls every 30s; `usePublicHistory` every 60s per card
- `backend/app/__init__.py` line 25: `origins: "*"` — reachable from any origin
- Flask has no global rate limiter configured

**Agents:** security-sentinel (P1), architecture-strategist (P2), performance-oracle (P1)

## Proposed Solutions

### Option A — nginx rate limiting (Recommended for v1)
Add to `nginx.conf` before the `server` block:
```nginx
limit_req_zone $binary_remote_addr zone=public_api:10m rate=10r/s;
```
And inside the `/api/` location:
```nginx
limit_req zone=public_api burst=20 nodelay;
limit_req_status 429;
```
- **Pros:** Infrastructure-layer, no Flask dependency, effective
- **Cons:** Only protects when running through nginx (not Flask dev server)
- **Effort:** Small
- **Risk:** Low

### Option B — flask-limiter
Add `flask-limiter` package and decorate both public endpoints.
- **Pros:** Works in all environments including dev
- **Cons:** Adds dependency, requires Redis or in-memory store configuration
- **Effort:** Medium
- **Risk:** Low

### Option C — Combine A + B
Both nginx and flask-limiter, providing defense in depth.
- **Effort:** Medium
- **Risk:** Low

## Recommended Action

Option A for v1 — minimal change, no new dependency, sufficient for a self-hosted tool.

## Technical Details

**Affected files:**
- `frontend/nginx.conf`

## Acceptance Criteria

- [ ] nginx rate limits `/api/v1/public/` to reasonable requests/second per IP
- [ ] Returns 429 on rate limit exceeded
- [ ] README documents the rate limiting behaviour

## Work Log

- 2026-02-26: Identified by security-sentinel (P1) and architecture-strategist (P2) during v1 release review
