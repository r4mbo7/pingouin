---
title: "Pingouin v1.0 — Public Status Page, Data Retention, Production Docker, and Open Source Docs"
type: feat
status: completed
date: 2026-02-26
origin: docs/brainstorms/2026-02-26-v1-release-brainstorm.md
---

# Pingouin v1.0 Release

## Overview

Ship Pingouin v1.0 as a coherent, usable open-source uptime monitor. Four components form this milestone: a public (unauthenticated) status page, automatic probe data retention, a production-ready Docker setup, and clean open-source documentation. All four ship together.

**Origin brainstorm:** [docs/brainstorms/2026-02-26-v1-release-brainstorm.md](../brainstorms/2026-02-26-v1-release-brainstorm.md)

---

## Problem Statement / Motivation

The app works but is not production-ready or open-source presentable:

1. **No public status page** — every route requires login. An uptime monitor's core value proposition is a shareable URL that shows system health without authentication.
2. **`probe_results` grows forever** — at 1 probe/min/app, the table is unbounded. 3 days of history is all we need.
3. **Frontend runs Vite dev server in "production"** — the frontend Dockerfile runs `npm run dev`, which is unsuitable for production and exposes dev tooling.
4. **README has GitLab boilerplate** — lines 101–190 are unmodified template content. No LICENSE file exists.

---

## Proposed Solution

### Component 1 — Public Status Page

**Backend: new unauthenticated blueprint**

New file: `backend/app/api/public.py`

```python
# backend/app/api/public.py
from flask import Blueprint, jsonify
from app.models.app import App
from app.models.probe_result import ProbeResult
from datetime import datetime, timedelta, timezone

public_bp = Blueprint("public", __name__)


@public_bp.get("/status")
def get_public_status():
    """Unauthenticated endpoint — returns active apps' current status and summary.
    URL fields are stripped to avoid exposing internal URLs.
    """
    apps = App.query.filter_by(is_active=True).order_by(App.name.asc()).all()
    # Use timezone-aware datetime — ProbeResult.probed_at is DateTime(timezone=True)
    # Using datetime.utcnow() (naive) against a timezone-aware column raises a
    # PostgreSQL error: "cannot compare timestamp without time zone to timestamp with time zone"
    now = datetime.now(timezone.utc)
    window_start = now - timedelta(hours=24)

    app_list = []
    total = up = down = unknown = 0

    for app in apps:
        latest = (
            ProbeResult.query
            .filter_by(app_id=app.id)
            .order_by(ProbeResult.probed_at.desc())
            .first()
        )

        total_24h = ProbeResult.query.filter(
            ProbeResult.app_id == app.id,
            ProbeResult.probed_at >= window_start,
        ).count()

        success_24h = ProbeResult.query.filter(
            ProbeResult.app_id == app.id,
            ProbeResult.probed_at >= window_start,
            ProbeResult.is_success.is_(True),   # consistent with existing status.py style
        ).count()

        if latest is None:
            current_status = "unknown"
            unknown += 1
        elif latest.is_success:
            current_status = "up"
            up += 1
        else:
            current_status = "down"
            down += 1

        uptime_pct = (success_24h / total_24h * 100) if total_24h > 0 else None

        app_list.append({
            "id": str(app.id),
            "name": app.name,
            # url intentionally omitted — do not expose internal URLs
            "current_status": current_status,
            "uptime_24h_pct": round(uptime_pct, 2) if uptime_pct is not None else None,
            "last_probed_at": latest.probed_at.isoformat() + "Z" if latest else None,
        })
        total += 1

    overall_uptime = None
    if total > 0:
        overall_uptime = round((up / total) * 100, 2)

    return jsonify({
        "apps": app_list,
        "summary": {
            "total_apps": total,
            "apps_up": up,
            "apps_down": down,
            "apps_unknown": unknown,
            "overall_uptime_pct": overall_uptime,
        }
    })
```

Register in `backend/app/api/__init__.py` inside the existing `register_blueprints(app)` function:

```python
# backend/app/api/__init__.py — add inside register_blueprints(app):
from .public import public_bp
app.register_blueprint(public_bp, url_prefix="/api/v1/public")
```

> **Note:** The registration must go inside the `register_blueprints(app: Flask)` function, not at module level. Module-level code would fail with `NameError` since `app` is a function parameter, not a global.

> **Auth note:** JWT is applied per-route via `@jwt_required()` decorator — simply omitting it makes the route public. No blueprint-level or global auth middleware exists (see `backend/app/api/auth.py:7`). CORS already covers `/api/*` with `origins: "*"` (`backend/app/__init__.py:25`), so no CORS changes are needed.

---

**Frontend: new public page**

New file: `frontend/src/pages/PublicPage.tsx`

- **Standalone layout** — renders its own minimal wrapper (centered container, page title), NOT inside `AppShell` (which contains the authenticated nav drawer). Using `AppShell` would not redirect unauthenticated users since `ProtectedRoute` is applied per route, but it would show a broken nav UI. `PublicPage` should be self-contained.
- Reuses `UptimeBars`, `StatusBadge` components (already generic, no auth assumptions)
- Shows: system status banner (all up / some down / all down) using data from `summary` field in the public endpoint response + per-app list with uptime bars
- 24h/48h toggle — same as private `StatusPage` for consistent UX; toggle controls `hours` param passed to `usePublicHistory`
- Empty state copy: "No services are being monitored yet." (friendly for external visitors)
- Sets `document.title = "Pingouin Status"` via `useEffect`

New hook: `frontend/src/hooks/usePublicStatus.ts`

- Exports two hooks: `usePublicStatus()` (calls `GET /api/v1/public/status`) and `usePublicHistory(appId, hours)` (calls `GET /api/v1/public/status/<id>/history?hours=<hours>`)
- Both use the existing `apiClient`
- The existing client's request interceptor attaches `Authorization: Bearer <token>` only when a token exists in localStorage — harmless for the public endpoint (server ignores it)
- The 401 response interceptor only redirects on a `401` response — the public endpoint never returns 401, so no redirect occurs
- **Toggle wiring:** `PublicPage` holds a `hours` state variable (24 or 48, default 24). The 24h/48h toggle updates `hours`. Each app row renders an `UptimeBars` component driven by `usePublicHistory(app.id, hours)` — same pattern as the private `StatusPage`.

Add route in `frontend/src/router.tsx`:

```tsx
// Add alongside the /login route (no ProtectedRoute):
{
  path: '/public',
  element: <PublicPage />,
},
```

New API function: `frontend/src/api/status.ts` — add `getPublicStatus()` that calls the new endpoint.

**History endpoint for the public page:** The per-app 24h/48h uptime bar toggle requires `GET /api/v1/status/<id>/history`. Two options:
- **Option A (recommended):** Add a matching unauthenticated `GET /api/v1/public/status/<id>/history` endpoint that mirrors the private history endpoint (same `generate_series` query) but requires no JWT.
- **Option B:** Expose the history through the existing private endpoint — not viable, since the public page has no token.

**Go with Option A.** Add `get_public_history(app_id)` to `backend/app/api/public.py` following the same pattern as `backend/app/api/status.py:107-167`.

---

### Component 2 — Automatic Data Retention

**New service:** `backend/app/services/retention.py`

```python
# backend/app/services/retention.py
import os
from datetime import datetime, timedelta, timezone
from app.models.probe_result import ProbeResult
from app.extensions import db


def delete_old_probe_results():
    days = int(os.environ.get("PROBE_RESULT_RETENTION_DAYS", 3))
    # Use timezone-aware datetime to match DateTime(timezone=True) column
    cutoff = datetime.now(timezone.utc) - timedelta(days=days)
    # Bulk DELETE bypasses ORM session entirely — safe since ProbeResult has no
    # dependent child models. The App.probe_results cascade="all, delete-orphan"
    # applies to ORM-level deletions of App rows, not to direct ProbeResult bulk deletes.
    deleted = ProbeResult.query.filter(ProbeResult.probed_at < cutoff).delete()
    db.session.commit()
    return deleted  # useful for logging; idempotent: re-running returns 0
```

**New scheduler job** — add to `backend/app/scheduler/jobs.py`:

```python
def retention_job(app):
    from app.services.retention import delete_old_probe_results
    with app.app_context():
        delete_old_probe_results()
```

Register in `start_scheduler()` alongside existing jobs:

```python
scheduler.add_job(
    func=retention_job,
    args=[flask_app],
    trigger=CronTrigger(hour=3, minute=0),   # 3am server local time
    id="data_retention",
    replace_existing=True,
    max_instances=1,                          # prevent overlap in multi-worker gunicorn
)
```

Add to `.env.example`:
```
PROBE_RESULT_RETENTION_DAYS=3
```

> **gunicorn multi-worker note:** gunicorn runs with `-w 2` (`backend/Dockerfile:8`). APScheduler starts in each worker process, so jobs run twice per trigger. This is a pre-existing issue affecting all three jobs. `max_instances=1` prevents overlapping runs of a single instance but does not prevent both workers from firing. This is an accepted known issue for a single-user personal app. Document in README if relevant.

---

### Component 3 — Production Docker Setup

**New file: `frontend/Dockerfile.prod`** (multi-stage)

```dockerfile
# Stage 1: Build the React app
FROM node:20-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
# Use relative /api/v1 so the image is portable (nginx proxies /api/ to backend)
ARG VITE_API_BASE_URL=/api/v1
ENV VITE_API_BASE_URL=$VITE_API_BASE_URL
RUN npm run build

# Stage 2: Serve with nginx
FROM nginx:alpine
COPY --from=builder /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
```

> **Critical:** `VITE_API_BASE_URL` is baked into the static bundle at build time by Vite (it's an `import.meta.env.VITE_*` variable). Using a relative path `/api/v1` (nginx proxies `/api/` to the backend) eliminates the need to know the server hostname at build time — the image is portable. See brainstorm decision table.

**New file: `frontend/nginx.conf`**

```nginx
server {
    listen 80;
    root /usr/share/nginx/html;
    index index.html;

    # SPA routing — CRITICAL: without this, direct navigation to /public returns 404
    location / {
        try_files $uri $uri/ /index.html;
    }

    # Proxy API requests to Flask backend (referenced by Docker service name)
    location /api/ {
        proxy_pass http://backend:5000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    }
}
```

**New file: `docker-compose.prod.yml`**

```yaml
# Production overrides — use with: docker compose -f docker-compose.prod.yml up -d
# Copy .env.example to .env and fill in all values before running.
services:
  db:
    image: postgres:16-alpine
    restart: always
    environment:
      POSTGRES_DB: pingouin
      POSTGRES_USER: pingouin
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD}
    volumes:
      - pgdata:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U pingouin"]
      interval: 10s
      timeout: 5s
      retries: 5

  backend:
    build:
      context: ./backend
      dockerfile: Dockerfile
    restart: always
    depends_on:
      db:
        condition: service_healthy
    environment:
      FLASK_ENV: production
      DATABASE_URL: postgresql://pingouin:${POSTGRES_PASSWORD}@db:5432/pingouin
      JWT_SECRET_KEY: ${JWT_SECRET_KEY}
      AUTH_USERNAME: ${AUTH_USERNAME}
      AUTH_PASSWORD: ${AUTH_PASSWORD}
      MAIL_SERVER: ${MAIL_SERVER}
      MAIL_PORT: ${MAIL_PORT:-587}
      MAIL_USE_TLS: ${MAIL_USE_TLS:-true}
      MAIL_USERNAME: ${MAIL_USERNAME:-}
      MAIL_PASSWORD: ${MAIL_PASSWORD:-}
      MAIL_DEFAULT_SENDER: ${MAIL_DEFAULT_SENDER}
      RECAP_EMAIL_TO: ${RECAP_EMAIL_TO}
      RECAP_HOUR: ${RECAP_HOUR:-8}
      RECAP_MINUTE: ${RECAP_MINUTE:-0}
      PROBE_RESULT_RETENTION_DAYS: ${PROBE_RESULT_RETENTION_DAYS:-3}

  frontend:
    build:
      context: ./frontend
      dockerfile: Dockerfile.prod
      args:
        VITE_API_BASE_URL: /api/v1   # relative path — nginx proxies /api/ to backend
    restart: always
    depends_on:
      - backend
    ports:
      - "80:80"

volumes:
  pgdata:
```

> **MailHog note:** MailHog is a dev-only service and is intentionally absent from `docker-compose.prod.yml`. In production, `MAIL_SERVER`, `MAIL_PORT`, `MAIL_USE_TLS`, `MAIL_USERNAME`, and `MAIL_PASSWORD` must point to a real SMTP server (e.g., Mailgun, SMTP2GO, Gmail SMTP). Document this clearly in the README.

---

### Component 4 — Open Source Documentation

**`README.md`:** Delete lines 101–190 (GitLab boilerplate starting at "Getting started (original)"). Rewrite/expand lines 1–99 to include:
- What it is (2 sentences) + screenshot of the public status page
- Features list (monitoring, public status page, daily email recap, self-hosted)
- **Quick start** (the critical migration step is missing from current README):
  ```bash
  git clone <repo>
  cd pingouin
  cp .env.example .env
  # Edit .env with your values
  docker compose up -d
  docker compose exec backend flask db upgrade   # Run migrations!
  ```
- Environment variable reference table (add `PROBE_RESULT_RETENTION_DAYS`)
- Production deployment section (standalone — do NOT combine with `docker-compose.yml`):
  ```bash
  docker compose -f docker-compose.prod.yml up -d
  docker compose -f docker-compose.prod.yml exec backend flask db upgrade   # Run migrations!
  ```
- Note about real SMTP requirement in production (MailHog is dev-only)
- Screenshot of the admin dashboard

**New file: `LICENSE`** — MIT License dated 2026.

**`.env.example`:** Add:
```
PROBE_RESULT_RETENTION_DAYS=3
```

---

## Technical Considerations

- **JWT is per-route**: the new public blueprint has zero interaction with JWT machinery — simply omit `@jwt_required()`. Clean and safe.
- **CORS**: already configured with `origins: "*"` for `/api/*` — public routes are covered automatically.
- **`VITE_API_BASE_URL` at build time**: this is the key Docker footgun. Using `/api/v1` (relative, nginx-proxied) eliminates build arg complexity and makes the image portable.
- **`try_files $uri /index.html`** in nginx is mandatory for SPA routing. Without it, direct navigation to `/public` returns 404 before React loads. This is a production-only failure mode invisible in dev.
- **Data retention and the UptimeBars component**: with 3-day retention, requesting `?hours=168` (7 days) on the history endpoint returns sparse/empty slots for hours 73–168. The existing `UptimeBars` component renders null slots as grey — this is correct behavior. The public page should default to 24h or 48h views to avoid visually confusing sparse bars.

## System-Wide Impact

- **Interaction graph**: Adding the public blueprint is purely additive. It reads from `App` and `ProbeResult` (read-only) and has no side effects. No callbacks, no observers, no middleware affected.
- **Retention job cascade**: `ProbeResult.query.filter(...).delete()` is a bulk SQL DELETE that bypasses the ORM session entirely. The `App` model does have `cascade="all, delete-orphan"` on the `probe_results` relationship — but that cascade applies only to ORM-level deletions of `App` rows, not to direct `ProbeResult` bulk deletes. The bulk DELETE is safe and correct for a retention job (no child models depend on `ProbeResult`).
- **APScheduler multi-worker**: all three jobs (probe, recap, retention) run in both gunicorn workers. The probe job running twice means each app is probed twice per minute. `max_instances=1` prevents a single worker's job from overlapping with itself but does not prevent the second worker from starting its own instance. This is a pre-existing limitation, not introduced by v1.0.
- **API surface parity**: the public history endpoint (`/api/v1/public/status/<id>/history`) mirrors the private endpoint. Any future change to the history query logic must be applied to both endpoints.

## Acceptance Criteria

### Functional

- [x] `GET /api/v1/public/status` returns HTTP 200 with no `Authorization` header required
- [x] Public endpoint returns only `is_active = True` apps
- [x] Public endpoint response does not include `url` field on any app object
- [x] Public endpoint includes `summary` object with aggregate counts
- [x] `GET /api/v1/public/status/<id>/history` returns history for a given app without auth
- [x] `/public` route in the React app loads without redirecting to `/login` (even when not logged in)
- [x] Public page shows a system status banner reflecting overall health
- [x] Public page shows per-app uptime bars with 24h/48h toggle
- [x] Public page renders "No services are being monitored yet." when no active apps exist
- [x] Browser tab shows "Pingouin Status" (not "Vite App") on the public page
- [x] Data retention job deletes `probe_results` older than `PROBE_RESULT_RETENTION_DAYS` days
- [x] `PROBE_RESULT_RETENTION_DAYS` env var controls retention period (default: 3)
- [x] `docker compose -f docker-compose.prod.yml up -d` starts all services successfully
- [x] Frontend served by nginx in production (not Vite dev server)
- [x] Direct navigation to `/public` on production nginx returns the React app (not 404)
- [x] `/api/` requests are reverse-proxied from nginx to the Flask backend
- [x] `LICENSE` file exists with MIT license
- [x] README contains accurate quick start, env var table, and production deployment section
- [x] `.env.example` includes `PROBE_RESULT_RETENTION_DAYS`

### Non-Functional

- [x] No existing authenticated routes are affected (regression: all private routes still require JWT)
- [x] The existing test suite passes without modification (`cd backend && pytest`, `cd frontend && npm test`)
- [x] `docker compose up` (dev) still works as before

### Quality Gates

- [x] Backend tests for `GET /api/v1/public/status` (success, empty state, inactive apps filtered)
- [x] Backend tests for `GET /api/v1/public/status/<id>/history`
- [x] Backend test for `delete_old_probe_results()` service function — including idempotency (running twice returns 0 deleted on the second run)
- [x] Backend test: `GET /api/v1/public/status/<id>/history` returns 404 for an inactive app's ID
- [x] Frontend: basic test that `/public` route renders without redirect

---

## Implementation Phases

### Phase 1 — Public Status Page (backend → frontend)

**Files to create/modify:**

| Action | File |
|---|---|
| Create | `backend/app/api/public.py` |
| Modify | `backend/app/api/__init__.py` (register blueprint) |
| Create | `frontend/src/pages/PublicPage.tsx` |
| Modify | `frontend/src/router.tsx` (add `/public` route) |
| Create | `frontend/src/hooks/usePublicStatus.ts` |
| Modify | `frontend/src/api/status.ts` (add `getPublicStatus()`, `getPublicHistory()`) |

Implementation order: backend endpoint first → verify with curl → then build frontend page.

### Phase 2 — Data Retention

**Files to create/modify:**

| Action | File |
|---|---|
| Create | `backend/app/services/retention.py` |
| Modify | `backend/app/scheduler/jobs.py` (add `retention_job` + scheduler registration) |
| Modify | `.env.example` (add `PROBE_RESULT_RETENTION_DAYS=3`) |

### Phase 3 — Production Docker

**Files to create:**

| Action | File |
|---|---|
| Create | `frontend/Dockerfile.prod` |
| Create | `frontend/nginx.conf` |
| Create | `docker-compose.prod.yml` |

Verify: `docker compose -f docker-compose.prod.yml build && docker compose -f docker-compose.prod.yml up -d`

### Phase 4 — Documentation

**Files to create/modify:**

| Action | File |
|---|---|
| Modify | `README.md` (delete boilerplate lines 101–190, expand content, add screenshots) |
| Create | `LICENSE` (MIT) |
| Modify | `.env.example` (already updated in Phase 2) |

Screenshots: take after Phase 1 is complete so the public page can be included.

---

## Alternative Approaches Considered

(see brainstorm: docs/brainstorms/2026-02-26-v1-release-brainstorm.md)

- **Server-rendered public page** (Flask Jinja2 template instead of React route) — rejected: adds a second rendering approach, inconsistent with the existing SPA architecture, and the user is learning React.
- **Public route in existing `status_bp`** — rejected: would require conditional auth (`@jwt_required(optional=True)`) on existing routes, increasing complexity and risk of accidentally exposing private routes.
- **`VITE_API_BASE_URL` as Docker build arg with hostname** — rejected: makes the Docker image non-portable. Relative `/api/v1` with nginx proxy is simpler and more correct.
- **Kamal deployment** — deferred: not needed for v1.0, added later when server is ready.
- **Real-time down/recovery alerts** — deferred: daily recap is sufficient for personal use.

---

## Dependencies & Risks

| Risk | Mitigation |
|---|---|
| nginx `try_files` misconfiguration causes `/public` to 404 in production | Explicit acceptance criterion + test by navigating directly to `/public` after `docker compose -f docker-compose.prod.yml up` |
| `VITE_API_BASE_URL` baked as `undefined` in prod build | Use relative `/api/v1` — no build arg needed |
| APScheduler retention job running twice (2 gunicorn workers) | `max_instances=1`, idempotent DELETE query, documented as known issue |
| History endpoint missing from public API, breaking the 24h/48h toggle | Acceptance criteria explicitly require `GET /api/v1/public/status/<id>/history` |
| README screenshots taken before public page is ready | Implement phases in order: public page (Phase 1) → Docker (Phase 3) → docs (Phase 4) |
| `proxy_pass http://backend:5000;` with trailing slash strips `/api/` prefix | nginx config uses no trailing slash on `proxy_pass` — do not add one. Add comment in `nginx.conf` to warn. |
| Phase 3 Docker build fails if Phase 1 frontend code doesn't compile | Phase 1 must be complete and `npm run build` must pass before executing Phase 3 |
| Low `PROBE_RESULT_RETENTION_DAYS` (e.g., 1 day) makes the private 48h history toggle show mostly grey bars | Low severity for personal use; future follow-up: clamp private history toggle to retention window |

---

## Sources & References

### Origin

- **Brainstorm document:** [docs/brainstorms/2026-02-26-v1-release-brainstorm.md](../brainstorms/2026-02-26-v1-release-brainstorm.md)
  Key decisions carried forward: (1) active apps only, URLs stripped on public endpoint; (2) relative `VITE_API_BASE_URL=/api/v1` via nginx; (3) 3-day data retention, configurable via env var

### Internal References

- Blueprint registration pattern: [backend/app/api/__init__.py](../../backend/app/api/__init__.py)
- Status API (private, reference implementation): [backend/app/api/status.py](../../backend/app/api/status.py)
- APScheduler job pattern: [backend/app/scheduler/jobs.py](../../backend/app/scheduler/jobs.py)
- React router with ProtectedRoute: [frontend/src/router.tsx](../../frontend/src/router.tsx)
- Axios client with auth interceptor: [frontend/src/api/client.ts](../../frontend/src/api/client.ts)
- UptimeBars (reusable): [frontend/src/components/status/UptimeBars.tsx](../../frontend/src/components/status/UptimeBars.tsx)
- `.env.example`: [.env.example](../../.env.example)
- README (current): [README.md](../../README.md) — delete lines 101–190
