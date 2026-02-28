---
status: pending
priority: p2
issue_id: "007"
tags: [code-review, security, nginx]
dependencies: []
---

# Missing HTTP Security Headers in nginx (XSS, Clickjacking, MIME)

## Problem Statement

The nginx config emits no security headers. The admin login page and public status page can be embedded in a malicious iframe (no `X-Frame-Options`), browsers may sniff MIME types (`X-Content-Type-Options` absent), and there is no `Content-Security-Policy` to restrict script sources.

## Findings

- `frontend/nginx.conf`: zero `add_header` directives for security
- Missing: `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, `Content-Security-Policy`
- **Agent:** security-sentinel (P2)

## Proposed Solution

Add to the `server` block in `nginx.conf`:
```nginx
add_header X-Content-Type-Options "nosniff" always;
add_header X-Frame-Options "SAMEORIGIN" always;
add_header Referrer-Policy "strict-origin-when-cross-origin" always;
add_header Permissions-Policy "geolocation=(), microphone=(), camera=()" always;
add_header Content-Security-Policy "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self';" always;
```

Note: MUI uses inline styles so `'unsafe-inline'` is needed for `style-src`. Tune CSP to match actual asset sources.

## Technical Details

**Affected files:** `frontend/nginx.conf`

## Acceptance Criteria

- [ ] `X-Frame-Options: SAMEORIGIN` present on all responses
- [ ] `X-Content-Type-Options: nosniff` present on all responses
- [ ] `Content-Security-Policy` present (even if permissive to start)
- [ ] Verified with `curl -I` or browser DevTools

## Work Log

- 2026-02-26: Identified by security-sentinel (P2) during v1 release review
