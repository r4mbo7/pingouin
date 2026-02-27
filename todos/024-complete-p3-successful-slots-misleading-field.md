---
status: complete
priority: p3
issue_id: "024"
tags: [code-review, api, python, typescript, quality]
dependencies: []
---

# `successful_slots` Field Holds a Probe Count, Not a Slot Count

## Problem Statement

The history endpoint response includes `"successful_slots": success_probes` where `success_probes = sum(s["success_count"] for s in slots)`. This is a count of individual successful probe executions across all time slots, not a count of time slots where all probes succeeded. The name implies the latter, which is semantically wrong.

The field is currently unused by any frontend component (`StatusPage.tsx`, `PublicPage.tsx`, `UptimeBars.tsx` all ignore it), so the mismatch has no immediate visible effect — but any future consumer reading the field will form the wrong mental model.

## Findings

- `backend/app/api/public.py` line 159: `"successful_slots": success_probes`
- `backend/app/api/status.py` line 167: same
- `frontend/src/types/status.ts` line 39: `successful_slots: number` — never read by any component
- **Agents:** architecture-strategist, code-simplicity-reviewer, agent-native-reviewer

## Proposed Solution

**Option A — Remove the field entirely (recommended)**

The field is dead payload. `total_slots` is always `len(slots)` which the caller already knows. Remove both `total_slots` and `successful_slots` from the response and from the `AppHistory` TypeScript type.

- Pros: Simplest; removes YAGNI fields
- Cons: Breaking change for any external consumer (unlikely given self-hosted nature)
- Effort: Trivial
- Risk: Low

**Option B — Rename to `total_successful_probes`**

Keep the field but rename to reflect its actual content.

- Pros: Accurate semantics
- Cons: Keeps a field that nothing reads
- Effort: Trivial
- Risk: Low

**Recommended:** Option A (remove). If aggregate probe count is needed in the future, re-add with a correct name.

## Technical Details

**Affected files:**
- `backend/app/api/public.py` line 159
- `backend/app/api/status.py` line 167
- `frontend/src/types/status.ts` line 39 (`successful_slots: number`)

## Acceptance Criteria

- [ ] `successful_slots` removed from history response (or renamed with correct semantics)
- [ ] `AppHistory` TypeScript type updated accordingly
- [ ] All existing tests pass

## Work Log

- 2026-02-27: Identified by architecture-strategist, code-simplicity-reviewer, agent-native-reviewer during commit 236529b review
