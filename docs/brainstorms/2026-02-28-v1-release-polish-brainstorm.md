# Pingouin v1.0 Release — Polish & Final Touches

**Date:** 2026-02-28
**Status:** Draft

---

## Context

All core v1.0 features are implemented and working (public status page, data retention, production Docker, MIT license). This document covers the remaining polish tasks required before tagging `v1.0.0` and publishing the project publicly.

---

## What We're Building

Five focused polish items that make the app feel finished and self-hostable by others.

---

### 1. Custom Penguin Logo & Favicon

Replace the current Vite default favicon (`vite.svg`) and generic HTML title with proper branding.

**Scope:**
- Design a simple penguin SVG icon (the name "Pingouin" is French for penguin)
- Use it as the app favicon (`/public/favicon.svg` or `favicon.ico`)
- Replace `MonitorHeartIcon` in the navbar/login with the custom SVG logo
- Fix `index.html` title: `<title>frontend</title>` → `<title>Pingouin</title>`
- Ensure login page also sets `document.title` (currently not set)

**Design direction:** A psychedelic, colorful penguin with strong "PING" energy — vibrant gradients or multi-color fills. Should still be recognizable at 16×16px as a favicon (simplified version acceptable at small sizes). The full logo can be more expressive. Works in both light and dark mode.

---

### 2. Bidirectional Navigation Between Public Page & Dashboard

**Dashboard → Public Page:**
- Add a "View status page" link in the authenticated navbar or sidebar
- Links to `/public` — lets the logged-in owner quickly preview what visitors see

**Public Page → Dashboard (authenticated only):**
- If a JWT token exists in `localStorage` under `pingouin_token`, show a small "Dashboard" link (e.g., top-right corner or footer)
- Not visible to unauthenticated visitors — purely a convenience for the owner
- Does NOT implement a login flow from the public page (not needed — owner is already logged in)

**Also:** Add a "Public page" link in the authenticated navbar (alongside existing nav items). This is distinct from the existing "Status" item (which is the private history view). The "Public page" link opens `/public` and lets the logged-in owner quickly see what visitors see.

---

### 3. Footer with Repository Link

Add a footer to the public status page (and optionally the dashboard) with:
- A link to the GitHub repository (e.g., "Powered by Pingouin" or "Built with Pingouin — view source")
- Subtle styling — not intrusive, but visible
- Helps spread awareness of the project when others see shared status pages

The footer belongs on the **public status page** first (most visible to non-owners). Dashboard footer is optional.

---

### 4. README Improvements

**Screenshots (3 total):**
1. Public status page (`/public`) — the main shareable page
2. Dashboard — app management view
3. Per-app status page (`/public/status/:id`) — the per-app uptime bar detail

Screenshots should be taken of the production-like UI (dark mode optional) and stored in `docs/screenshots/` or directly in `README.md` via inline images.

**Storage requirements table:**
Add a section explaining disk usage so self-hosters can plan. Formula:
- ~1 `probe_result` row per app per minute
- Each row ≈ ~100 bytes (id, app_id, status, response_time, timestamp)
- Per app, per day: 60 × 24 × 100 bytes ≈ **~140 KB/app/day**
- With default 8-day retention: ~1.1 MB/app total
- 10 apps with 8-day retention: ~11 MB total

This demonstrates the app is extremely lightweight on storage.

---

### 5. CONTRIBUTING.md

A full contributor guide covering:
- **Issue etiquette:** How to report bugs (expected vs actual behavior, steps to reproduce), how to request features
- **Dev setup:** `git clone` → `cp .env.example .env` → `make up` — the development environment is already Docker-based so setup is minimal
- **Running tests:** Backend (`python -m pytest`) and frontend (Vitest + Playwright)
- **PR workflow:** Fork → branch → PR — keep PRs focused, reference issues
- **Code style:** Python (black + isort via pre-commit or `make lint`), TypeScript (ESLint)

Keep it concise — a self-hosted personal tool won't attract dozens of contributors, so the guide should be welcoming but not bureaucratic.

---

### 6. HTML Title & Version Bump (Tiny, High Impact)

Two one-line fixes:
- `frontend/index.html`: change `<title>frontend</title>` to `<title>Pingouin</title>`
- `frontend/package.json`: change `"version": "0.0.0"` to `"version": "1.0.0"`
- Tag the git repo: `git tag v1.0.0` after merging to main

---

### 6. Public Status Page URL in Dashboard

Logged-in users need to know what URL to share. Add a copyable link to the public status page in the dashboard — either:
- A small info banner at the top of the dashboard
- A "Share" or "Public URL" chip/button in the header

This is the most common confusion for self-hosters: "where is my public status page?"

---

## Why This Approach

All items are purely presentational or navigational — no new data models, no API changes, no new infrastructure. They collectively make the project feel finished and shareable:

- **Logo:** Distinguishes the app visually from generic Vite projects
- **Navigation:** Eliminates the awkward context-switch between public and admin views
- **README:** Makes the project usable by others without guessing
- **Versioning:** Communicates "this is a real release" to users and GitHub

YAGNI applied:
- No custom 404 page (catch-all to dashboard is acceptable for personal use)
- No i18n (English only)
- No changelog (too early)

---

## Key Decisions

| Decision | Choice | Rationale |
|---|---|---|
| Logo style | Psychedelic / colorful penguin with PING energy | Fun, memorable, matches app personality |
| Logo at small sizes | Simplified monochrome fallback at 16px | Colorful details don't survive favicon size |
| Logo replacement | Replaces both favicon AND in-app icon | Consistent branding throughout |
| Dashboard "Public page" nav | Link in navbar, named "Public page" | Distinct from existing "Status" item |
| Public page → dashboard link | Only when authenticated | Avoids confusing public visitors with admin UI |
| Auth check for public page link | `localStorage.getItem('pingouin_token')` | Simple; consistent with existing auth pattern |
| Footer placement | Public status page (primary), dashboard optional | Most visible to non-owners on public page |
| Footer content | "Powered by Pingouin" + repo link | Subtle promotion for the open-source project |
| Screenshot storage | `docs/screenshots/` | Keeps repo root clean |
| Storage docs format | Table with formula | Self-hosters can calculate for their N apps |
| Version bump | 1.0.0 | Communicates production-ready milestone |

---

## Open Questions

None — all key decisions resolved.

---

## Resolved Questions

- **Logo style?** → Psychedelic, colorful penguin with PING energy; simplified at favicon size
- **Public URL in dashboard?** → "Public page" link in the navbar (not a banner)
- **Footer for repo link?** → Yes, on the public status page at minimum

---

## Implementation Order

1. Fix HTML title + version bump (5 min, zero risk)
2. Navigation: "Public page" link in dashboard navbar + authenticated link on public page
3. Footer with repo link on public status page
4. Logo & favicon (most design effort)
5. README screenshots + storage table (requires running app for screenshots)
