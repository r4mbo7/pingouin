---
status: complete
priority: p2
issue_id: "011"
tags: [code-review, quality, python, sqlalchemy]
dependencies: []
---

# `App.query.get()` Deprecated — Will Break on SQLAlchemy 2.x

## Problem Statement

`App.query.get(app_id)` is the legacy SQLAlchemy 1.x identity-map lookup, deprecated in 1.4 and removed in 2.0. The new public endpoint introduces this pattern again. When Flask-SQLAlchemy upgrades to a 3.x release wrapping SQLAlchemy 2.x, all history endpoints will break silently at runtime.

## Findings

- `backend/app/api/public.py` line 86: `app = App.query.get(app_id)` (new code)
- `backend/app/api/status.py` line 110: same pattern (pre-existing)
- `backend/app/api/apps.py` lines 62, 72, 100: same pattern (pre-existing)
- **Agents:** kieran-python-reviewer (P1), performance-oracle (P2), architecture-strategist (P3)

## Proposed Solution

Replace all occurrences:
```python
# Before:
app = App.query.get(app_id)

# After (SQLAlchemy 2.x compatible):
app = db.session.get(App, app_id)
```

This is backward-compatible with SQLAlchemy 1.4 and is the correct API for 2.x.

## Technical Details

**Affected files:**
- `backend/app/api/public.py` line 86
- `backend/app/api/status.py` line 110
- `backend/app/api/apps.py` lines 62, 72, 100

## Acceptance Criteria

- [ ] No `App.query.get()` calls remain in the codebase
- [ ] All existing tests pass
- [ ] `db.session.get(App, app_id)` used consistently

## Work Log

- 2026-02-26: Identified by kieran-python-reviewer (P1) during v1 release review
