---
status: pending
priority: p1
issue_id: "001"
tags: [code-review, security, docker, nginx]
dependencies: []
---

# No TLS/HTTPS in Production nginx — Credentials Sent in Plaintext

## Problem Statement

The production nginx config listens exclusively on port 80 (HTTP). Every request — including the admin login POST that transmits `AUTH_PASSWORD`, the JWT Bearer token on every authenticated API call, and SMTP credentials — is transmitted in plaintext. A network-adjacent attacker can harvest admin credentials and session tokens via passive capture.

## Findings

- `frontend/nginx.conf`: `listen 80;` only, no HTTPS server block, no HTTP→HTTPS redirect
- `docker-compose.prod.yml`: maps only `"80:80"`, no port 443
- `backend/app/api/auth.py`: login credentials sent in request body (plaintext over HTTP)
- No HSTS header configured anywhere

**Agents:** security-sentinel (P1), architecture-strategist

## Proposed Solutions

### Option A — TLS termination in nginx (Recommended)
Add a second server block on port 443 with `ssl_certificate` / `ssl_certificate_key` directives. Add HTTP→HTTPS redirect on port 80. Add HSTS header.
- **Pros:** Self-contained, no external dependency
- **Cons:** Requires user to obtain/manage a certificate (Let's Encrypt via certbot)
- **Effort:** Medium
- **Risk:** Low

### Option B — Document reverse-proxy delegation (Current implicit behaviour)
Add a prominent README section stating "You must terminate TLS at your reverse proxy (Caddy, Traefik, Cloudflare Tunnel) before exposing this to the internet." Add nginx comments to that effect.
- **Pros:** Zero code change; appropriate for self-hosted tools where users often have their own reverse proxy
- **Cons:** Easy for users to miss; credentials still plaintext if they forget
- **Effort:** Small
- **Risk:** Medium (relies on user doing the right thing)

### Option C — Ship with Caddy instead of nginx
Replace nginx with a Caddy image that auto-provisions Let's Encrypt certs.
- **Pros:** Zero-config HTTPS for most users
- **Cons:** Larger change, Caddy unfamiliar to some ops teams
- **Effort:** Large
- **Risk:** Medium

## Recommended Action

Option B for v1 (document clearly), with a note that Option A is available for advanced deployments. Add a `⚠️ TLS Warning` section to README.

## Technical Details

**Affected files:**
- `frontend/nginx.conf`
- `docker-compose.prod.yml`
- `README.md`

## Acceptance Criteria

- [ ] README prominently documents TLS requirement (or provides nginx TLS example)
- [ ] `nginx.conf` has a comment explaining TLS is delegated to reverse proxy
- [ ] OR: nginx serves on 443 with cert mounts documented in .env.example

## Work Log

- 2026-02-26: Identified by security-sentinel and architecture-strategist agents during v1 release review
