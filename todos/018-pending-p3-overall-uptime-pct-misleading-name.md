---
status: pending
priority: p3
issue_id: "018"
tags: [code-review, quality, api, python]
dependencies: []
---

# `overall_uptime_pct` is Misleadingly Named — Measures Apps Up, Not Probe Uptime

## Problem Statement

`overall_uptime_pct` calculates `(apps_up / total_apps) * 100` — the percentage of apps that are currently up. This is not "uptime" (a time-based metric), it is "breadth availability". A consumer reading this field will expect it to represent aggregate probe success rate over a time window, not an instantaneous ratio of up apps.

## Findings

- `backend/app/api/public.py` lines 67-69: `overall_uptime = round((up / total) * 100, 2)`
- The summary already includes `apps_up`, `apps_down`, `apps_unknown`, `total_apps` — consumers can derive this
- **Agent:** code-simplicity-reviewer (P2/P3)

## Proposed Solution

Either:
- **Option A** — Rename to `pct_apps_up` (honest about what it measures)
- **Option B** — Remove the field entirely (raw counts already in response; simplest)

## Technical Details

**Affected files:** `backend/app/api/public.py` lines 67-79, `frontend/src/types/status.ts`

## Acceptance Criteria

- [ ] Field is either renamed or removed
- [ ] Frontend `PublicStatusResponse` type updated accordingly
- [ ] If renamed, README/docs updated

## Work Log

- 2026-02-26: Identified by code-simplicity-reviewer during v1 release review
