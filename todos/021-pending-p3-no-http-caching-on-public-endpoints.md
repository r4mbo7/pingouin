---
status: pending
priority: p3
issue_id: "021"
tags: [code-review, performance, api, python]
dependencies: []
---

# No HTTP Caching Headers on Public Endpoints

## Problem Statement

Neither public endpoint sets `Cache-Control`, `ETag`, or `Last-Modified`. Since the endpoints are unauthenticated, a reverse proxy or CDN could cache responses for 20-25 seconds — absorbing all poll traffic from multiple concurrent visitors for free. Without headers, every request passes through to Flask. With 10 concurrent visitors polling every 30 seconds, that is 20 backend requests/minute for data that changes at most once per minute.

## Findings

- `backend/app/api/public.py` lines 13, 83: no cache headers set
- `usePublicStatus` polls every 30s — 10 concurrent users = 20 backend requests/minute for status alone
- **Agent:** performance-oracle (P2)

## Proposed Solution

```python
from flask import make_response

# In get_public_status():
response = make_response(jsonify({...}))
response.headers["Cache-Control"] = "public, max-age=20, stale-while-revalidate=10"
return response

# In get_public_history():
response = make_response(jsonify({...}), 200)
response.headers["Cache-Control"] = "public, max-age=55, stale-while-revalidate=10"
return response
```

## Technical Details

**Affected files:** `backend/app/api/public.py`

## Acceptance Criteria

- [ ] `Cache-Control: public, max-age=20` on `/public/status`
- [ ] `Cache-Control: public, max-age=55` on `/public/status/<id>/history`
- [ ] Reverse proxy (nginx/Varnish/Cloudflare) can cache these responses

## Work Log

- 2026-02-26: Identified by performance-oracle (P2) during v1 release review
