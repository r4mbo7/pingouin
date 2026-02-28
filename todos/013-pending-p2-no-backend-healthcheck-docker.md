---
status: pending
priority: p2
issue_id: "013"
tags: [code-review, docker, operations]
dependencies: []
---

# No Backend Healthcheck in `docker-compose.prod.yml`

## Problem Statement

The `db` service has a healthcheck and the `backend` depends on it via `condition: service_healthy`. But the `backend` service itself has no healthcheck, and `frontend` depends on `backend` without a condition. nginx will begin proxying requests to a backend that may not yet be ready (migrations running, gunicorn not bound), returning 502 errors. Additionally, a silently broken backend won't be detected by Docker's health system.

## Findings

- `docker-compose.prod.yml` lines 20-27: `backend` service has no `healthcheck` block
- `docker-compose.prod.yml` line 54: `depends_on: - backend` (no `condition: service_healthy`)
- **Agents:** security-sentinel (P3), architecture-strategist (P2)

## Proposed Solution

Add to the `backend` service in `docker-compose.prod.yml`:
```yaml
healthcheck:
  test: ["CMD-SHELL", "wget -qO- http://localhost:5000/api/v1/public/status || exit 1"]
  interval: 15s
  timeout: 5s
  retries: 5
  start_period: 30s
```

Update `frontend` depends_on:
```yaml
depends_on:
  backend:
    condition: service_healthy
```

The public status endpoint is ideal for health probing — unauthenticated, exercises the full Flask+DB stack.

## Technical Details

**Affected files:** `docker-compose.prod.yml`

## Acceptance Criteria

- [ ] Backend service has a working healthcheck
- [ ] Frontend waits for backend to be healthy before starting
- [ ] `docker compose ps` shows backend as `healthy` before nginx receives traffic

## Work Log

- 2026-02-26: Identified by architecture-strategist (P2) and security-sentinel (P3) during v1 release review
