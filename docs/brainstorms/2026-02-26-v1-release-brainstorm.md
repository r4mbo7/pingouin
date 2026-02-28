# Pingouin v1.0 Release — Brainstorm

**Date:** 2026-02-26
**Status:** Reviewed and refined

---

## Context

Pingouin is a self-hosted uptime monitoring app (like status.io) built as a learning project for React, Python, and agentic development. The goal of v1.0 is to make it:

1. **Open source** — clean, presentable, easy for others to self-host
2. **Production-ready for personal use** — all core gaps resolved

The app already has: HTTP probing, a logged-in dashboard, 24h uptime bar visualization, JWT auth, daily email recap.

---

## What We're Building (v1.0 Scope)

A tight, cohesive milestone with four components that ship together:

### 1. Public Status Page
A shareable, unauthenticated page anyone can view — the hallmark of an uptime monitor.

**Backend:**
- New unauthenticated blueprint: `GET /api/v1/public/status`
- Returns current status + 24h uptime for **active apps only** (`is_active = True`)
- Strips app URLs from the response — returns name + status data only (no internal URLs exposed)
- Separate endpoint from the auth-gated `/api/v1/status/` (clean separation of concerns)
- No new data model — reuses `ProbeResult` queries

**Frontend:**
- New unprotected route `/public` in the React SPA (not wrapped in `ProtectedRoute`)
- Reuses existing components: `UptimeBars`, `StatusBadge`, `UptimeBar`
- Time window: 24h/48h toggle (consistent with the private status page)
- Shows: overall system status banner (all up / some down / all down) + per-app uptime bars
- Empty state: "No services are being monitored yet" (friendly copy for external visitors)
- No login link, no nav drawer — minimal, clean public view
- Page `<title>`: "Pingouin Status" (not "Vite App")
- The overall banner reuses `/api/v1/status/summary` (second API call) OR the public endpoint includes summary data — TBD during implementation (prefer single call for simplicity)

**nginx SPA routing:**
- nginx must be configured with `try_files $uri /index.html` to serve React's `index.html` for `/public`
- Without this, direct navigation to `/public` on the production server returns 404 before React loads
- This is a production-only failure mode — must be explicit in the nginx config

### 2. Automatic Data Retention
Prevent unbounded `probe_results` table growth.

- New APScheduler job: runs daily at 3am (server local time, consistent with existing recap job behavior)
- Deletes `probe_results` older than **3 days**
- Env var: `PROBE_RESULT_RETENTION_DAYS=3` (configurable)
- Single SQL DELETE with a timestamp WHERE clause — no ORM complexity
- Add `PROBE_RESULT_RETENTION_DAYS` to `.env.example`
- **Known issue:** gunicorn runs with `-w 2` (2 workers), so APScheduler starts in each worker process — jobs run twice per interval. This pre-exists v1.0; the new retention job inherits the same behavior. Mitigation: document as known, ensure `max_instances=1` on all jobs to prevent overlapping runs.

### 3. Production-Ready Docker Setup
Right now the frontend Dockerfile runs `npm run dev` — unsuitable for production.

**Frontend Dockerfile (multi-stage):**
- Stage 1: `node` image → `npm run build` (produces `/dist`)
- Stage 2: `nginx:alpine` → copy `/dist`, serve static files
- nginx also reverse-proxies `/api` requests to the Flask backend container
- `try_files $uri /index.html` in nginx config (required for SPA routing)
- Backend container is referenced by service name in docker-compose networking (e.g., `proxy_pass http://backend:5000`)

**`VITE_API_BASE_URL` — critical build-time concern:**
- Vite bakes `VITE_*` env vars into the static bundle at **build time**, not runtime
- In dev: passed as container env var (works because `npm run dev` reads it at runtime)
- In prod: must be passed as a **Docker build arg** (`ARG VITE_API_BASE_URL`) in the Dockerfile and `--build-arg` in compose
- Without this, the prod build will use `undefined` for the API base URL — a common footgun
- For self-hosters: if nginx proxies `/api` on the same origin, `VITE_API_BASE_URL` can be `/api/v1` (relative), eliminating the cross-origin problem entirely — **this is the recommended approach**

**Docker compose strategy:**
- Keep `docker-compose.yml` for development (Vite dev server, source mounts, MailHog)
- Add `docker-compose.prod.yml` for production (multi-stage nginx build, no MailHog, no volumes)
- Production requires real SMTP config (`MAIL_SERVER`, `MAIL_PORT`, `MAIL_USE_TLS`, `MAIL_USERNAME`, `MAIL_PASSWORD`) — document in README

### 4. Open Source Documentation
- **LICENSE:** MIT
- **README.md:** Full rewrite — remove all GitLab boilerplate. Structure:
  1. What it is (2 sentences) + screenshot of the public status page
  2. Features list
  3. Quick start: `git clone` → `cp .env.example .env` → edit vars → `docker compose up` → **run migrations** (`make migrate` or `flask db upgrade`)
  4. Environment variable reference table (all vars, with defaults)
  5. Screenshot of the admin dashboard
- **.env.example:** Add `PROBE_RESULT_RETENTION_DAYS=3` and any missing vars

---

## Why This Approach

**Milestone (not sequential):** All four components are relatively independent but released together for a satisfying "v1.0 shipped" moment.

**Public page first in practice:** README screenshots depend on the public page existing — natural starting point.

**YAGNI applied:**
- No Kamal deployment config (added separately when server is ready)
- No real-time down/recovery alerts (daily recap is sufficient for personal use)
- No new probe types (HTTP GET covers all monitored services)
- No CONTRIBUTING.md (personal project)
- No per-app probe interval (global 60s is fine)

---

## Key Decisions

| Decision | Choice | Rationale |
|---|---|---|
| Public page URL | `/public` | Short, clear, distinct from admin `/status` |
| Public API endpoint | `/api/v1/public/status` | Namespaced separately from auth-gated routes |
| Inactive apps on public page | Hidden | Only active apps are relevant to visitors |
| App URLs on public page | Stripped | Internal URLs should not be exposed to the world |
| Public page time window | 24h/48h toggle | Consistent with private status page |
| Empty state copy | "No services are being monitored yet" | Friendlier than a blank page for external visitors |
| Data retention | 3 days, configurable via env var | Minimal disk usage; older history not needed |
| APScheduler multi-worker | Known issue, `max_instances=1` mitigation | Pre-existing, not introduced by v1.0 |
| Frontend production serving | nginx multi-stage Docker | Industry standard; removes dev tooling from prod |
| `VITE_API_BASE_URL` in prod | Relative path `/api/v1` (via nginx proxy) | Eliminates build arg complexity + cross-origin issues |
| Docker strategy | Dev compose + prod compose override | Cleaner than a single complex file with profiles |
| License | MIT | Standard for self-hosted tools of this type |

---

## Open Questions

None — all key decisions resolved.

---

## Resolved Questions

- **Kamal deployment?** → Skipped for v1.0; added separately when server is ready
- **Real-time alerts?** → Daily recap is sufficient for now
- **Probe types?** → HTTP GET covers all use cases
- **Data retention period?** → 3 days, configurable via `PROBE_RESULT_RETENTION_DAYS`
- **CONTRIBUTING.md?** → Not needed for a personal learning project
- **Public page: must-have?** → Yes
- **Inactive apps on public page?** → Hidden (active only)
- **App URLs exposed on public page?** → No — stripped from response
- **Public page time window?** → 24h/48h toggle (same as private page)
- **`VITE_API_BASE_URL` in prod?** → Use relative `/api/v1` via nginx reverse proxy (no build arg needed)
- **nginx SPA routing?** → `try_files $uri /index.html` required; production-only failure mode if missing

---

## Implementation Order (Suggested)

1. **Public status page** — backend endpoint → frontend route (unblocks README screenshots)
2. **Data retention job** — small, self-contained APScheduler addition
3. **Production Docker** — frontend Dockerfile multi-stage (nginx) + `docker-compose.prod.yml`
4. **Documentation** — README rewrite + LICENSE + `.env.example` update + screenshots
