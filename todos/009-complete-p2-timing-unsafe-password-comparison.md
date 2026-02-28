---
status: complete
priority: p2
issue_id: "009"
tags: [code-review, security, auth, backend]
dependencies: []
---

# Timing-Unsafe Password Comparison in Auth Endpoint

## Problem Statement

The login endpoint compares the submitted password using Python's `!=` operator (direct string equality). This is not constant-time and is vulnerable to timing side-channel attacks (CWE-208). An attacker with precise response-time measurements can determine the correct password character by character. The fix is a one-line change using `hmac.compare_digest()` from the standard library.

## Findings

- `backend/app/api/auth.py` lines 16-20: `password != current_app.config['AUTH_PASSWORD']` (or equivalent `==`)
- `hmac.compare_digest` is the standard Python remedy — no new dependencies
- **Agent:** security-sentinel (P2)

## Proposed Solution

```python
import hmac

# Replace:
if password != current_app.config['AUTH_PASSWORD']:
    return jsonify({"error": "Invalid credentials"}), 401

# With:
if not hmac.compare_digest(password, current_app.config['AUTH_PASSWORD']):
    return jsonify({"error": "Invalid credentials"}), 401
```

Same fix for `username` comparison if present.

## Technical Details

**Affected files:** `backend/app/api/auth.py`

## Acceptance Criteria

- [ ] Password comparison uses `hmac.compare_digest()`
- [ ] Username comparison uses `hmac.compare_digest()` if applicable
- [ ] Existing auth tests still pass

## Work Log

- 2026-02-26: Identified by security-sentinel (P2) during v1 release review
