---
status: complete
priority: p2
issue_id: "016"
tags: [code-review, frontend, typescript, ux]
dependencies: []
---

# `SystemStatusBanner` Shows "All Systems Operational" When Some Services Are Unknown

## Problem Statement

`SystemStatusBanner` only shows a warning when ALL apps are unknown (`appsUnknown === total`). When some apps are `up` and some are `unknown`, the component falls through to the success banner: "All systems operational." — which is factually wrong. A partial unknown state (e.g., monitoring not yet run for a newly added app) should show a warning, not success.

## Findings

- `frontend/src/pages/PublicPage.tsx` lines 51-73: `SystemStatusBanner` component
- Condition `if (appsUnknown === total)` catches full-unknown; partial-unknown (1+ unknown, rest up) shows green "All systems operational"
- **Agent:** kieran-typescript-reviewer (P2)

## Proposed Solution

Add a partial-unknown case:
```tsx
function SystemStatusBanner({ appsDown, appsUnknown, total }: {...}) {
  if (total === 0) return null
  if (appsDown > 0) {
    return <Alert severity="error">...</Alert>
  }
  if (appsUnknown === total) {
    return <Alert severity="warning">All services have an unknown status — monitoring may not have run yet.</Alert>
  }
  if (appsUnknown > 0) {
    return (
      <Alert severity="warning" sx={{ mb: 3 }}>
        {appsUnknown} service{appsUnknown > 1 ? 's have' : ' has'} an unknown status.
      </Alert>
    )
  }
  return <Alert severity="success">All systems operational.</Alert>
}
```

## Technical Details

**Affected files:** `frontend/src/pages/PublicPage.tsx` lines 51-73

## Acceptance Criteria

- [ ] When `appsDown > 0`: error banner
- [ ] When `appsUnknown === total`: warning "all unknown"
- [ ] When `appsUnknown > 0 && appsUnknown < total`: warning "N services have unknown status"
- [ ] When all up: success "All systems operational"

## Work Log

- 2026-02-26: Identified by kieran-typescript-reviewer (P2) during v1 release review
