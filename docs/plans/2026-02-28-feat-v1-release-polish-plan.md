---
title: "feat: v1 release polish — branding, navigation, docs"
type: feat
status: active
date: 2026-02-28
origin: docs/brainstorms/2026-02-28-v1-release-polish-brainstorm.md
---

# feat: v1 Release Polish — Branding, Navigation & Documentation

## Overview

All core v1.0 features are shipped. This plan covers the six polish tasks needed before tagging `v1.0.0` and making the project public. Each task is small and independent — they can be implemented in any order.

## Problem Statement / Motivation

The app currently ships with:
- Vite's default favicon (`vite.svg`) and `<title>frontend</title>`
- No custom branding — the icon is a generic `MonitorHeartIcon`
- No navigation between the public status page and the admin dashboard
- No footer on the public page to credit/link the project
- A README with stale content (MUI v5 → actually v7, wrong test commands) and no screenshots
- No `CONTRIBUTING.md` for open-source contributors

These gaps make the first impression poor for self-hosters and visitors to shared status pages.

---

## Implementation Tasks

### Task 1 — HTML Title, `package.json` Name & Version Bump

**Files:**
- [`frontend/index.html`](frontend/index.html) line 5 (favicon href) + line 7 (title)
- [`frontend/package.json`](frontend/package.json) lines 2–3

**Changes:**

```html
<!-- frontend/index.html -->
<!-- line 5: change href -->
<link rel="icon" type="image/svg+xml" href="/pingouin.svg" />
<!-- line 7: change title -->
<title>Pingouin</title>
```

```json
// frontend/package.json
{
  "name": "pingouin",
  "version": "1.0.0",
  ...
}
```

**Note:** The `document.title` is already set correctly on public pages (`'Pingouin Status'`). The authenticated pages (Dashboard, Status, Login) don't set it — after this change they'll show "Pingouin" from the HTML, which is correct.

---

### Task 2 — Bidirectional Navigation (Brainstorm: both directions, public→dashboard only when authenticated)

**2a. Dashboard sidebar → Public page**

File: [`frontend/src/components/layout/AppShell.tsx`](frontend/src/components/layout/AppShell.tsx)

Add a third nav item to the `navItems` array (lines 18–21):

```ts
// frontend/src/components/layout/AppShell.tsx
const navItems = [
  { label: 'Dashboard',   icon: <DashboardIcon />, path: '/dashboard' },
  { label: 'Status',      icon: <MonitorIcon />,   path: '/status' },
  { label: 'Public page', icon: <PublicIcon />,    path: '/public' },
]
```

Import `PublicIcon` from `@mui/icons-material`. The `selected` highlight already uses `location.pathname === item.path` — this will NOT highlight on the public page since that's an unprotected route rendered outside `AppShell`, which is correct.

**2b. Public page → Dashboard (authenticated only)**

Files:
- [`frontend/src/pages/PublicPage.tsx`](frontend/src/pages/PublicPage.tsx)
- [`frontend/src/pages/PublicAppPage.tsx`](frontend/src/pages/PublicAppPage.tsx)

Pattern: check `localStorage.getItem('pingouin_token')` at component render. If truthy, render a small "Dashboard →" button/link in the top-right of the page header. Use `RouterLink` (already imported for per-app links) targeting `/dashboard`.

```tsx
// PublicPage.tsx — inside the component, before the return
const isAuthenticated = Boolean(localStorage.getItem('pingouin_token'));

// In JSX — add to the header row alongside the "Pingouin Status" heading:
{isAuthenticated && (
  <Button
    component={RouterLink}
    to="/dashboard"
    size="small"
    variant="outlined"
    endIcon={<DashboardIcon />}
    sx={{ ml: 'auto' }}
  >
    Dashboard
  </Button>
)}
```

**Edge case:** If the token is expired but still present in localStorage, the user will see the button and be redirected to `/dashboard`, where the `ProtectedRoute` + 401 interceptor will handle the redirect to `/login`. No special handling needed on the public page.

---

### Task 3 — Footer with Repository Link

**No footer component currently exists.** Create a simple inline footer on the public pages.

Files to modify:
- [`frontend/src/pages/PublicPage.tsx`](frontend/src/pages/PublicPage.tsx)
- [`frontend/src/pages/PublicAppPage.tsx`](frontend/src/pages/PublicAppPage.tsx)

Add at the bottom of each page's `Container`, after existing content:

```tsx
// PublicPage.tsx + PublicAppPage.tsx — bottom of Container
<Box
  component="footer"
  sx={{
    mt: 6,
    py: 2,
    textAlign: 'center',
    borderTop: '1px solid',
    borderColor: 'divider',
  }}
>
  <Typography variant="caption" color="text.secondary">
    Powered by{' '}
    <Link
      href="https://gitlab.com/cdlr75/pingouin"
      target="_blank"
      rel="noopener noreferrer"
      underline="hover"
    >
      Pingouin
    </Link>
  </Typography>
</Box>
```

The footer is intentionally minimal — `caption` size, `text.secondary` color, thin top border. Not distracting.

**Consider creating a shared `PublicFooter` component** if both pages share the same footer markup — avoids duplication. File: `frontend/src/components/status/PublicFooter.tsx`.

---

### Task 4 — Custom Penguin Logo & Favicon (Brainstorm: psychedelic, colorful, PING energy)

This is the most design-intensive task.

**Deliverables:**

1. **`frontend/public/pingouin.svg`** — The favicon SVG. Must be recognizable at 16×16px. Simplified design (monochrome or minimal color) at small sizes; the favicon is the tiny version.

2. **`frontend/src/assets/pingouin-logo.svg`** — The full in-app logo SVG. Psychedelic penguin with vibrant gradients. Used in NavBar and LoginPage. Can be more expressive than the favicon.

3. **Replace `MonitorHeartIcon` in NavBar:**

   ```tsx
   // frontend/src/components/layout/NavBar.tsx
   // Replace MonitorHeartIcon import + usage with:
   import PingouinLogo from '../../../assets/pingouin-logo.svg?react'; // Vite SVGR import
   // or use <img src={pingouinLogo} /> if not using SVGR

   // In JSX: replace <MonitorHeartIcon sx={{ mr: 1 }} /> with the logo
   <Box component="img" src={pingouinLogo} alt="Pingouin" sx={{ height: 28, mr: 1 }} />
   ```

4. **Replace `MonitorHeartIcon` in LoginPage:**

   ```tsx
   // frontend/src/pages/LoginPage.tsx
   // Replace large MonitorHeartIcon with the logo image
   <Box
     component="img"
     src={pingouinLogo}
     alt="Pingouin"
     sx={{ width: 64, height: 64, mb: 1 }}
   />
   ```

**SVG import approach:** Vite supports SVG as React components via `vite-plugin-svgr` (check if already installed in `frontend/package.json`). If not installed, use `<img src={...} />` instead — simpler, zero config.

**Favicon note:** Modern browsers support SVG favicons. The `<link rel="icon" type="image/svg+xml" href="/pingouin.svg" />` in `index.html` covers all modern browsers. No ICO fallback needed for a self-hosted personal tool.

**Design direction (see brainstorm):** Psychedelic penguin with strong "PING" energy — vibrant gradients, multi-color fills. "Pingouin" = French for penguin, so the identity is direct. The favicon should be simplified — recognizable silhouette at 16px.

---

### Task 5 — README Improvements

**File:** [`README.md`](README.md)

**5a. Fix stale content (high priority — these are actively misleading):**

| Location | Current (wrong) | Should be |
|---|---|---|
| README.md:133 | "Material UI v5" | "Material UI v7" |
| README.md:100 | `docker compose exec backend python -m pytest` | `source /path/to/.virtualenvs/pingouin/bin/activate && cd backend && python -m pytest` or reference to `make test-backend` |

**5b. Add storage requirements section:**

Add a new section before or after "Environment Variables":

```markdown
## Storage Requirements

Pingouin is lightweight. Each probe result row is approximately 100 bytes.

| Apps monitored | Retention period | Approximate DB size |
|---|---|---|
| 1 app | 8 days (default) | ~1.1 MB |
| 5 apps | 8 days (default) | ~5.5 MB |
| 10 apps | 8 days (default) | ~11 MB |
| 10 apps | 30 days | ~41 MB |

**Formula:** `N apps × 1 probe/min × 60 × 24 × retention_days × 100 bytes`

Adjust `PROBE_RESULT_RETENTION_DAYS` in `.env` to control retention.
```

**5c. Add screenshots:**

Screenshots directory: `docs/screenshots/` (create if missing).

Three screenshots needed (take with app running via `make up`):
1. `docs/screenshots/public-status-page.png` — `/public` with some apps showing
2. `docs/screenshots/dashboard.png` — `/dashboard` with apps listed
3. `docs/screenshots/per-app-status.png` — `/public/status/:appId` with uptime bars

Add to README after the one-liner description:

```markdown
## Screenshots

| Public Status Page | Admin Dashboard |
|---|---|
| ![Public status page](docs/screenshots/public-status-page.png) | ![Dashboard](docs/screenshots/dashboard.png) |

![Per-app status page](docs/screenshots/per-app-status.png)
```

---

### Task 6 — CONTRIBUTING.md

**New file:** [`CONTRIBUTING.md`](CONTRIBUTING.md) at the repository root.

**Content structure:**

```markdown
# Contributing to Pingouin

Thanks for your interest! Pingouin is a self-hosted uptime monitor. Contributions welcome.

## Reporting Bugs

Open a GitHub issue with:
- **Environment:** OS, Docker version, browser
- **Steps to reproduce**
- **Expected behavior** vs **actual behavior**
- Error logs (from `make logs`) if relevant

## Requesting Features

Open a GitHub issue with:
- What problem you're solving
- Your proposed solution (or leave it open for discussion)

## Development Setup

**Prerequisites:** Docker + Docker Compose

```bash
git clone https://github.com/YOUR_USERNAME/pingouin.git
cd pingouin
cp .env.example .env
# Edit .env — set JWT_SECRET_KEY, AUTH_USERNAME, AUTH_PASSWORD
make up           # Start full stack (backend + frontend + db + mailhog)
# App runs at http://localhost:5173
```

## Running Tests

**Backend** (requires Python virtualenv — see README):
```bash
source /path/to/.virtualenvs/pingouin/bin/activate
cd backend && python -m pytest
```

**Frontend unit tests:**
```bash
cd frontend && npm test
```

**E2E tests** (requires full stack running via `make up`):
```bash
cd frontend && npm run test:e2e
```

## Submitting Pull Requests

1. Fork the repository and create a branch: `git checkout -b feat/your-feature`
2. Keep PRs focused — one feature or fix per PR
3. Include tests for new behavior
4. Reference any related issues: `Closes #123`
5. Open a PR against `main`

## Code Style

- **Python:** Black + isort + flake8 — configured in `backend/pyproject.toml`, installed via `requirements-dev.txt`. Run: `cd backend && black . && isort . && flake8`
- **TypeScript:** ESLint — run: `cd frontend && npm run lint`
```

---

## SpecFlow Findings (Key Gaps Addressed)

The following gaps were identified during flow analysis and are resolved here:

| Gap | Decision |
|---|---|
| Expired token UX on public page | Accept: token presence check only (matches `ProtectedRoute` pattern). User sees button → clicks → `ProtectedRoute` admits them → first API call triggers 401 → redirect to `/login`. Documented as known behavior. |
| Cross-tab logout not reflected | Accept: one-time `localStorage` read at render, same as `ProtectedRoute`. Risk is cosmetic — stale button leads to login, not a security issue. |
| Dashboard button placement | Top-right of the page header area, consistent across `/public` and `/public/status/:appId` |
| "Public page" sidebar opens in | Same tab (consistent with existing sidebar behavior) |
| Footer layout strategy | Document flow (not sticky). Footer placed at bottom of `Container` after all content. |
| Shared footer component | Extract `frontend/src/components/status/PublicFooter.tsx` — reused in both public pages |
| Shared Dashboard button | Extract `frontend/src/components/status/PublicDashboardLink.tsx` — reused in both public pages |
| "Public page" sidebar icon | `PublicIcon` from `@mui/icons-material`, third position (below Status) |
| Backend test command in README | Fix `docker compose exec backend python -m pytest` → document local venv approach, consistent with CLAUDE.md |
| E2E test updates | Existing `public.spec.ts` tests may need updating — assert Dashboard link absent for unauthenticated visitors |

---

## Acceptance Criteria

### Task 1 — Title & Version
- [ ] Browser tab shows "Pingouin" (not "frontend") when navigating to the dashboard
- [ ] Browser tab shows "Pingouin Status" on the public page (already set via `document.title`)
- [ ] `frontend/package.json` has `"name": "pingouin"` and `"version": "1.0.0"`
- [ ] Favicon is no longer the Vite logo (change observable in browser tab)

### Task 2 — Navigation
- [ ] Authenticated sidebar shows three items: Dashboard, Status, Public page
- [ ] Clicking "Public page" in the sidebar navigates to `/public`
- [ ] On `/public`, a "Dashboard →" button is visible when logged in
- [ ] On `/public`, no dashboard button is visible when not logged in (token absent from localStorage)
- [ ] Same behavior on `/public/status/:appId`
- [ ] Expired token: button visible, click navigates to `/dashboard`, then redirects to `/login` — acceptable behavior

### Task 3 — Footer
- [ ] Public status page (`/public`) shows "Powered by Pingouin" footer with working link
- [ ] Per-app status page (`/public/status/:appId`) shows the same footer
- [ ] Footer link opens the GitHub repo in a new tab (`target="_blank"`)
- [ ] Footer is not distracting — caption size, secondary color

### Task 4 — Logo & Favicon
- [ ] Favicon displays custom penguin icon in the browser tab
- [ ] NavBar shows the penguin logo instead of `MonitorHeartIcon`
- [ ] LoginPage shows the penguin logo instead of `MonitorHeartIcon`
- [ ] Logo renders correctly in both light and dark mode
- [ ] No broken image (verify SVG file is in `frontend/public/` and `src/assets/`)

### Task 5 — README
- [ ] README mentions MUI v7 (not v5)
- [ ] README test commands are accurate (no `docker compose exec` for pytest)
- [ ] Storage requirements section is present with the formula and table
- [ ] Three screenshots are included and display correctly in GitHub markdown preview

### Task 6 — CONTRIBUTING.md
- [ ] `CONTRIBUTING.md` exists at repository root
- [ ] Bug report, feature request, dev setup, tests, PR workflow, and code style sections are present
- [ ] Dev setup commands match the actual workflow (Docker, `make up`)
- [ ] Test commands match CLAUDE.md conventions

---

## System-Wide Impact

- **No backend changes** — all work is frontend or documentation
- **No new routes** — the "Public page" link in the sidebar uses the existing `/public` route
- **No new API calls** — the auth check on the public page reads `localStorage` directly, no network request
- **SVG favicon:** Modern browser support is excellent; no ICO fallback needed for a self-hosted tool
- **`package.json` name change** (`"frontend"` → `"pingouin"`): harmless for a non-published package; doesn't affect `node_modules` or imports

---

## Dependencies & Risks

| Risk | Likelihood | Mitigation |
|---|---|---|
| SVG logo looks bad at 16px (favicon) | Medium | Use simplified/monochrome favicon variant |
| `vite-plugin-svgr` not installed | Medium | Check `frontend/package.json` devDeps; fallback to `<img src>` |
| README screenshots go stale | Low | Acceptable — screenshots at time of release capture the v1 state |
| CONTRIBUTING.md setup instructions drift from reality | Low | Keep setup steps minimal (reference `make up`), review on next major change |

---

## Implementation Order (Recommended)

1. **Task 1** — Title + version bump (5 min, zero risk, immediate visual payoff)
2. **Task 2** — Navigation links (30 min, small UI, no design work)
3. **Task 3** — Footer (20 min, new component, copy the repo URL in)
4. **Task 6** — CONTRIBUTING.md (30 min, pure writing)
5. **Task 4** — Logo & favicon (most effort — design the SVG, then integrate)
6. **Task 5** — README (last — screenshots require the polished app to be running)

---

## Sources & References

### Origin

- **Brainstorm document:** [docs/brainstorms/2026-02-28-v1-release-polish-brainstorm.md](docs/brainstorms/2026-02-28-v1-release-polish-brainstorm.md)
  Key decisions carried forward:
  - Logo: psychedelic penguin with PING energy, simplified at 16px
  - Public page → dashboard link: only when authenticated (token in localStorage)
  - "Public page" named exactly that in the navbar (not "Status page", not "View public")
  - Footer on public page with repo link

### Internal References

- NavBar branding: [`frontend/src/components/layout/NavBar.tsx:28`](frontend/src/components/layout/NavBar.tsx)
- Sidebar nav items: [`frontend/src/components/layout/AppShell.tsx:18`](frontend/src/components/layout/AppShell.tsx)
- Auth check pattern: [`frontend/src/components/layout/ProtectedRoute.tsx`](frontend/src/components/layout/ProtectedRoute.tsx)
- Public page layout: [`frontend/src/pages/PublicPage.tsx:93`](frontend/src/pages/PublicPage.tsx)
- Per-app public page: [`frontend/src/pages/PublicAppPage.tsx`](frontend/src/pages/PublicAppPage.tsx)
- Favicon location: [`frontend/public/vite.svg`](frontend/public/vite.svg) (to be replaced)
- HTML title: [`frontend/index.html:7`](frontend/index.html)
- Package version: [`frontend/package.json:3`](frontend/package.json)
