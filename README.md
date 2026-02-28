# Pingouin

Self-hosted uptime monitor. Probes your services every minute, shows a public status page with 24h/48h uptime history, and sends daily email recaps.

## Screenshots

| Public Status Page | Admin Dashboard |
|---|---|
| ![Public status page](docs/screenshots/public-status-page.png) | ![Dashboard](docs/screenshots/dashboard.png) |
| ![Per-app status page](docs/screenshots/per-app-status.png) | ![Dashboard light](docs/screenshots/dashboard-light.png) |

## Features

- Public status page — shareable, no login required (`/public`)
- Per-minute HTTP probes with 24h/48h uptime bar charts
- Daily email recap via any SMTP server
- Automatic data retention (configurable, default 8 days)
- Single-user auth (username + password via env vars)
- Self-hosted with Docker

## Quick Start (development)

```bash
git clone <repo>
cd pingouin
cp .env.example .env
# Edit .env — set AUTH_PASSWORD, JWT_SECRET_KEY, RECAP_EMAIL_TO at minimum

docker compose up -d
docker compose exec backend flask --app app db upgrade   # Run migrations!
docker compose exec backend flask --app app seed create  # Optional: load demo data

# App:     http://localhost:5173
# Mailhog: http://localhost:8025
# Status:  http://localhost:5173/public
```

Default credentials: `admin` / `admin` — change `AUTH_USERNAME`/`AUTH_PASSWORD` in `.env`.

## Production Deployment

Uses a separate compose file with nginx serving the built frontend and proxying `/api/` to the backend.

> **⚠️ TLS required**: The stack serves HTTP on port 80. You **must** put a TLS-terminating reverse proxy in front before exposing Pingouin to the internet — without it, login credentials and session tokens travel in plaintext. Common options:
> - **Caddy** (recommended — automatic HTTPS): `reverse_proxy localhost:80`
> - **Cloudflare Tunnel** — zero-config, no open ports required
> - **Nginx** + Certbot, **Traefik** + Let's Encrypt, or any other TLS proxy

> **SMTP**: MailHog is dev-only. In production configure `MAIL_SERVER`, `MAIL_PORT`, `MAIL_USE_TLS`, `MAIL_USERNAME`, and `MAIL_PASSWORD` to point to a real SMTP server (e.g., Mailgun, SMTP2GO, or Gmail SMTP).

```bash
cp .env.example .env
# Edit .env — set AUTH_PASSWORD, JWT_SECRET_KEY, SMTP settings, etc.

docker compose -f docker-compose.prod.yml up -d
docker compose -f docker-compose.prod.yml exec backend flask --app app db upgrade   # Run migrations!

# Pingouin is now on http://your-server:80 — put your TLS proxy in front of it
```

## Environment Variables

| Variable | Default | Description |
|---|---|---|
| `AUTH_USERNAME` | `admin` | Login username |
| `AUTH_PASSWORD` | `admin` | Login password — **change this!** |
| `JWT_SECRET_KEY` | dev default | JWT signing secret — **change this!** |
| `DATABASE_URL` | — | PostgreSQL connection string |
| `POSTGRES_PASSWORD` | — | Postgres password (used by compose) |
| `MAIL_SERVER` | `mailhog` | SMTP host |
| `MAIL_PORT` | `1025` | SMTP port |
| `MAIL_USE_TLS` | `false` | Enable STARTTLS |
| `MAIL_USERNAME` | — | SMTP username (if required) |
| `MAIL_PASSWORD` | — | SMTP password (if required) |
| `MAIL_DEFAULT_SENDER` | `pingouin@localhost` | From address for emails |
| `RECAP_EMAIL_TO` | `admin@localhost` | Daily recap recipient |
| `RECAP_HOUR` | `8` | Hour (server local time) to send recap |
| `RECAP_MINUTE` | `0` | Minute to send recap |
| `PROBE_RESULT_RETENTION_DAYS` | `8` | Days of probe history to retain (must cover your longest history window) |

## Development

### Backend

```bash
cd backend
python -m venv .venv && source .venv/bin/activate
pip install -r requirements-dev.txt

export DATABASE_URL=postgresql://pingouin:pingouin_dev@localhost:5432/pingouin
flask --app app db upgrade
flask --app app run --reload
```

### Frontend

```bash
cd frontend && npm install && npm run dev
```

## Testing

### Backend (pytest)

```bash
# Requires running DB (via docker compose up -d db) and a local virtualenv
cd backend
pip install -r requirements-dev.txt
python -m pytest

# Or use the Makefile shortcut:
make test-backend
```

### Frontend unit tests (Vitest)

```bash
cd frontend && npm test
```

### E2E tests (Playwright)

```bash
docker compose up -d
docker compose exec backend flask --app app db upgrade
cd frontend
npx playwright install chromium
npm run test:e2e
```

## Makefile

```
make up               # Start docker compose
make down             # Stop
make migrate          # Run DB migrations
make test-backend     # pytest
make test-frontend    # vitest
make test-e2e         # Playwright
make shell-backend    # bash into backend
make shell-db         # psql into database
```

## Storage Requirements

Pingouin is lightweight. Each probe result row is approximately 100 bytes.

| Apps monitored | Retention period | Approximate DB size |
|---|---|---|
| 1 app | 8 days (default) | ~1.1 MB |
| 5 apps | 8 days (default) | ~5.5 MB |
| 10 apps | 8 days (default) | ~11 MB |
| 10 apps | 30 days | ~41 MB |

**Formula:** `N apps x 1 probe/min x 60 x 24 x retention_days x 100 bytes`

Adjust `PROBE_RESULT_RETENTION_DAYS` in `.env` to control retention.

## Stack

- **Frontend**: React 19 + TypeScript, Material UI v7, TanStack Query v5, Vite
- **Backend**: Python/Flask, Flask-SQLAlchemy, Flask-Migrate, APScheduler
- **Database**: PostgreSQL 16
- **Email testing (dev)**: Mailhog

## License

MIT — see [LICENSE](LICENSE)
