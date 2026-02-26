---
status: pending
priority: p2
issue_id: "008"
tags: [code-review, security, backend]
dependencies: []
---

# CORS Wildcard Applied to All `/api/*` Including Authenticated Endpoints

## Problem Statement

`CORS(app, resources={r'/api/*': {'origins': '*'}})` applies a wildcard origin to every API route, including `POST /auth/login`, `POST /admin/*`, and all authenticated CRUD endpoints. A wildcard origin (`*`) prevents the browser from sending cookies, but it allows any website to read API responses and submit credentials cross-origin. The public status endpoints legitimately need `*` (they are public), but authenticated endpoints should be restricted to the deployment domain.

## Findings

- `backend/app/__init__.py` line 25: `CORS(app, resources={r'/api/*': {'origins': '*'}})`
- The login endpoint accepts cross-origin POSTs from any origin — an attacker-controlled page can attempt credential submission and read the JWT response
- **Agent:** security-sentinel (P2)

## Proposed Solution

Scope the wildcard only to the public blueprint:
```python
CORS(app, resources={
    r'/api/v1/public/*': {'origins': '*'},
    r'/api/v1/*': {'origins': os.environ.get('CORS_ALLOWED_ORIGIN', 'http://localhost:5173')},
})
```
Add `CORS_ALLOWED_ORIGIN` to `.env.example` and `docker-compose.prod.yml`.

## Technical Details

**Affected files:**
- `backend/app/__init__.py` line 25
- `.env.example`
- `docker-compose.prod.yml`

## Acceptance Criteria

- [ ] Public endpoints (`/api/v1/public/*`) allow `*` origins
- [ ] Authenticated endpoints restrict to deployment domain
- [ ] `CORS_ALLOWED_ORIGIN` documented in `.env.example`

## Work Log

- 2026-02-26: Identified by security-sentinel (P2) during v1 release review
