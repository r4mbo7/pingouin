# Pingouin — Claude Code Guide

## Stack

- **Backend**: Python/Flask, Flask-SQLAlchemy, Flask-Migrate, Flask-JWT-Extended, Flask-Mail, Flask-CORS, APScheduler
- **Frontend**: React 19, TypeScript, Material UI v5, TanStack Query v5, react-hook-form, Vite, axios, dayjs
- **Database**: PostgreSQL 16
- **Tests**: pytest + pytest-flask + responses (backend) · Vitest + RTL + MSW + Playwright (frontend)
- **Dev environment**: Docker Compose (db + mailhog + backend + frontend)

## Key Files

| Purpose | Path |
|---|---|
| App factory | `backend/app/__init__.py` |
| DB models | `backend/app/models/app.py`, `backend/app/models/probe_result.py` |
| Scheduler / prober | `backend/app/scheduler/jobs.py` |
| Status API (generate_series) | `backend/app/api/status.py` |
| Public API (unauthenticated) | `backend/app/api/public.py` |
| Frontend API client (auth) | `frontend/src/api/client.ts` |
| Frontend public client | `frontend/src/api/publicClient.ts` |
| UptimeBars component | `frontend/src/components/status/UptimeBars.tsx` |

## Running Tests

Backend tests run **locally** against a dedicated test database — not inside Docker:

```bash
# Activate the backend virtualenv, then:
cd backend && python -m pytest
```

Frontend unit tests:
```bash
cd frontend && npm test
```

E2E tests (requires full stack running via `make up`):
```bash
cd frontend && npm run test:e2e
```

**Do not run backend tests via `docker compose exec`** — the production image only installs `requirements.txt` and does not include pytest or test dependencies.

## Development Commands

```bash
make up          # start full stack
make down        # stop full stack
make build       # rebuild images
make logs        # tail all logs
make migrate     # apply pending DB migrations
make migration MSG="describe change"  # create a new migration
make shell-db    # psql into the dev database
```

## First-Time Setup

```bash
cp .env.example .env
# Edit .env — set JWT_SECRET_KEY, AUTH_USERNAME, AUTH_PASSWORD at minimum
make init        # build images, init migrations, apply schema
```

## Auth Model

- Single-user: credentials come from `AUTH_USERNAME` + `AUTH_PASSWORD` env vars
- JWT stored in `localStorage` under key `pingouin_token`
- 401 responses trigger an auto-redirect to `/login` in `client.ts`
- **Public endpoints** (status page) use `publicClient.ts` — no auth headers, no redirect on 401

## API Structure

All routes are under `/api/v1/`. Two clients on the frontend:

- `client.ts` — authenticated requests (dashboard, admin)
- `publicClient.ts` — unauthenticated requests (public status page)

New public endpoints belong in `backend/app/api/public.py` and must be registered without JWT protection.

## Database Conventions

- Migrations live in `backend/migrations/` — always generate via `make migration`, never hand-write them
- `ProbeResult` rows are pruned by the retention job; `PROBE_RESULT_RETENTION_DAYS` must cover the longest history window displayed (default 8 days)
- Test fixtures use `NullPool` + explicit `session.remove()` before teardown to prevent PostgreSQL lock contention (see `backend/tests/conftest.py` and `backend/app/config.py`)

## Testing Conventions

- Every new API endpoint needs a test in `backend/tests/test_<module>_api.py`
- Use the `client` and `auth_headers` fixtures from `conftest.py` — don't create new app instances in tests
- The `clean_db` fixture (autouse) handles teardown; tests should not manually clean up data
- Mock external HTTP calls with the `responses` library — never make real network calls in tests

## Environment Variables

Key vars from `.env.example`:

| Variable | Purpose |
|---|---|
| `JWT_SECRET_KEY` | Must be changed in production |
| `AUTH_USERNAME` / `AUTH_PASSWORD` | Dashboard login credentials |
| `RECAP_EMAIL_TO` | Daily recap email recipient |
| `RECAP_HOUR` / `RECAP_MINUTE` | Schedule for daily recap (24h) |
| `PROBE_RESULT_RETENTION_DAYS` | Days of probe history to keep |
| `VITE_API_BASE_URL` | Backend URL seen by the frontend build |
