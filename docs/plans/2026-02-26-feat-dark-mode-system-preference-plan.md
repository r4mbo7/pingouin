---
title: "feat: Add dark mode with system preference default"
type: feat
status: completed
date: 2026-02-26
---

# ✨ feat: Add Dark Mode with System Preference Default

Add dark mode support to the Pingouin dashboard. The active color scheme defaults to the user's OS/browser preference (`prefers-color-scheme`) and can be toggled manually; the choice persists across sessions via `localStorage`. Applies globally to all pages (dashboard, login, and public status page).

## Problem Statement / Motivation

The UI is hardcoded to a light theme (`palette: { mode: 'light' }` in `theme.ts`). Users who work in dark environments or have set a system-wide dark preference are stuck with a bright interface. Adding dark mode respects the user's OS setting out-of-the-box and gives them explicit control when they want to override it.

## Proposed Solution

Use the **MUI v7 native dark mode API** — `colorSchemes` in `createTheme` combined with `cssVariables: true` and `defaultMode="system"` on `ThemeProvider`. This approach:

- Replaces the static `palette: { mode: 'light' }` with a `colorSchemes` object defining both light and dark palettes.
- Delegates system-preference detection and localStorage persistence entirely to MUI (key: `mui-mode`). No manual `useMediaQuery`, `localStorage.setItem`, or `ColorModeContext` required.
- Exposes `useColorScheme()` hook (built into MUI v7) for reading and setting the mode anywhere in the component tree.

A new `DarkModeToggle` component using `useColorScheme()` is added to the NavBar.

> **Note on actual MUI version:** The project's `package.json` specifies `@mui/material@^7.3.8`. The CLAUDE.md states "v5" — this is outdated. Implementation must target the v7 API.

## Technical Considerations

### Architecture

No new context providers or state management libraries are needed. The theme becomes dynamic at the `ThemeProvider` boundary in `main.tsx`:

```
main.tsx
└─ ThemeProvider (theme={appTheme}, defaultMode="system")   ← add defaultMode
   └─ CssBaseline
   └─ RouterProvider
      └─ NavBar (contains DarkModeToggle)
         └─ useColorScheme() → { mode, setMode }            ← built-in MUI hook
```

### Files to Change

| File | Change |
|---|---|
| `frontend/src/theme.ts` | Replace `palette: { mode: 'light' }` with `colorSchemes: { light, dark }` + `cssVariables: true` |
| `frontend/src/main.tsx` | Add `defaultMode="system"` prop to `<ThemeProvider>` |
| `frontend/src/components/layout/NavBar.tsx` | Add `<DarkModeToggle />` to Toolbar |
| `frontend/src/components/layout/AppShell.tsx:89` | Replace `bgcolor: 'grey.50'` → `bgcolor: 'background.default'` |
| `frontend/src/pages/LoginPage.tsx:42` | Replace `bgcolor="grey.100"` → `bgcolor="background.default"` |
| `frontend/src/components/status/UptimeBar.tsx:10-13` | Replace hardcoded `#e0e0e0` with theme-aware value; keep `#4caf50`/`#f44336` or use theme tokens |

### New File

| File | Purpose |
|---|---|
| `frontend/src/components/layout/DarkModeToggle.tsx` | IconButton using `useColorScheme()`, cycles: system → light → dark |

### Key Implementation Details

**`theme.ts`** — switch to `colorSchemes`:

```ts
// frontend/src/theme.ts
import { createTheme } from '@mui/material/styles'

const theme = createTheme({
  colorSchemes: {
    light: {
      palette: {
        primary: { main: '#1976d2' },
        secondary: { main: '#0288d1' },
        success: { main: '#4caf50' },
        error: { main: '#f44336' },
      },
    },
    dark: {
      palette: {
        primary: { main: '#1976d2' },
        secondary: { main: '#0288d1' },
        success: { main: '#4caf50' },
        error: { main: '#f44336' },
      },
    },
  },
  cssVariables: true,
  typography: {
    fontFamily: '"Inter", "Roboto", "Helvetica", "Arial", sans-serif',
  },
})

export default theme
```

**`main.tsx`** — add `defaultMode`:

```tsx
<ThemeProvider theme={theme} defaultMode="system">
  <CssBaseline />
  <RouterProvider router={router} />
</ThemeProvider>
```

**`DarkModeToggle.tsx`** — self-contained, reads and sets mode:

```tsx
// frontend/src/components/layout/DarkModeToggle.tsx
import { useColorScheme } from '@mui/material/styles'
import IconButton from '@mui/material/IconButton'
import Tooltip from '@mui/material/Tooltip'
import LightModeIcon from '@mui/icons-material/LightMode'
import DarkModeIcon from '@mui/icons-material/DarkMode'
import SettingsBrightnessIcon from '@mui/icons-material/SettingsBrightness'

export default function DarkModeToggle() {
  const { mode, setMode } = useColorScheme()

  // Guard against undefined during initial hydration
  if (!mode) return null

  const next = mode === 'dark' ? 'light' : mode === 'light' ? 'system' : 'dark'
  const label = `Switch to ${next} mode`

  const Icon =
    mode === 'dark' ? DarkModeIcon :
    mode === 'light' ? LightModeIcon :
    SettingsBrightnessIcon

  return (
    <Tooltip title={label}>
      <IconButton color="inherit" onClick={() => setMode(next)} aria-label={label}>
        <Icon />
      </IconButton>
    </Tooltip>
  )
}
```

### Hardcoded Color Audit

Before closing this feature, run a full grep for hardcoded colors to catch anything beyond the three known locations:

```bash
grep -rn "grey\.\|#[0-9a-fA-F]\{3,6\}" frontend/src/
```

Known locations requiring fixes:

- `AppShell.tsx:89` — `bgcolor: 'grey.50'` → `bgcolor: 'background.default'`
- `LoginPage.tsx:42` — `bgcolor="grey.100"` → `bgcolor="background.default"`
- `UptimeBar.tsx:11` — `#e0e0e0` (no-data grey) → use `theme.palette.action.disabledBackground` or equivalent token so it adapts to dark background. The `#4caf50` / `#f44336` values match `success.main` / `error.main` and are legible on both backgrounds; leave or replace with theme tokens.

### FOUC Consideration

For this CSR Vite SPA, the theme flash on first load (light flashing before dark is applied from localStorage) is acceptable for v1. MUI's CSS variables approach reduces (but does not eliminate) the flash because CSS variables are applied synchronously via a `data-color-scheme` attribute on `<html>`. No inline `<script>` in `index.html` is required unless this becomes a reported UX issue.

### Persistence

MUI v7 handles persistence automatically in `localStorage` under the key `mui-mode`. Values are `'light'`, `'dark'`, or `'system'`. No manual `localStorage` code is needed. If `localStorage` is unavailable (e.g., privacy mode that throws `SecurityError`), MUI's built-in storage layer silently falls back to the system preference.

## System-Wide Impact

- **Scope**: The `ThemeProvider` in `main.tsx` wraps the entire app including the public status page (`/status/:slug`). Dark mode applies globally — no routing-specific logic needed.
- **MUI components**: All MUI components (`Card`, `AppBar`, `Drawer`, `Chip`, `Typography`, etc.) adapt automatically via the theme — no changes required.
- **Non-MUI colors**: Only the three hardcoded locations listed above need updating. The `index.css` Vite scaffold CSS has a `prefers-color-scheme` media query but MUI's `CssBaseline` dominates — leave `index.css` untouched.
- **State lifecycle**: No server state involved. No risk of orphaned data. Theme mode is purely client-side, session-persistent.
- **API surface parity**: No backend changes. No API endpoints affected.

## Acceptance Criteria

- [x] First visit with no stored preference: theme matches OS color scheme (light or dark)
- [x] Toggle button visible in NavBar on all authenticated pages; cycles through system → light → dark → system (icon reflects current active mode: `SettingsBrightness` / `LightMode` / `DarkMode`)
- [x] Toggle button has an accessible `aria-label` that describes the action (e.g., "Switch to light mode")
- [x] Preference persists after page refresh and new tab
- [x] `AppShell` content area does not use hardcoded `grey.50` background in dark mode
- [x] Login page does not use hardcoded `grey.100` background in dark mode
- [x] Uptime bars' "no data" color is legible in both light and dark themes
- [x] All existing Vitest unit tests pass with no regression
- [x] Dark mode applies to the public status page (`/status/:slug`)

## Dependencies & Risks

- **`@mui/icons-material`** must include `LightModeIcon`, `DarkModeIcon`, `SettingsBrightnessIcon` — these exist in MUI v7 icons. Verify the icons package version matches `@mui/material@^7.3.8`.
- **Risk: `colorSchemes` + `palette` conflict** — if any existing code passes a top-level `palette` key alongside `colorSchemes` in `createTheme`, `palette` takes precedence and dark mode breaks. Ensure `theme.ts` uses only `colorSchemes` after the migration.
- **Risk: `useColorScheme()` called outside `ThemeProvider`** — will throw. All existing consumers of the theme are already inside `ThemeProvider`, so this is low risk.

## Sources & References

- [MUI v7 Dark Mode Guide](https://mui.com/material-ui/customization/dark-mode/)
- [MUI v7 `colorSchemes` + `cssVariables` API](https://mui.com/material-ui/customization/css-theme-variables/configuration/)
- [MUI v7 `useColorScheme` hook](https://mui.com/material-ui/customization/dark-mode/#toggling-color-mode)
- Existing theme: [frontend/src/theme.ts](frontend/src/theme.ts)
- Entry point: [frontend/src/main.tsx](frontend/src/main.tsx)
- NavBar component: [frontend/src/components/layout/NavBar.tsx](frontend/src/components/layout/NavBar.tsx)
- AppShell (hardcoded bgcolor): [frontend/src/components/layout/AppShell.tsx](frontend/src/components/layout/AppShell.tsx)
- UptimeBar (hardcoded hex): [frontend/src/components/status/UptimeBar.tsx](frontend/src/components/status/UptimeBar.tsx)
- Login page (hardcoded bgcolor): [frontend/src/pages/LoginPage.tsx](frontend/src/pages/LoginPage.tsx)
