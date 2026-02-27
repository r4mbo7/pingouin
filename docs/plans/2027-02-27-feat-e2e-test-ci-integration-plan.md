---
title: "E2E Test CI Integration — Playwright Tests in GitLab Pipeline"
type: feat
status: proposed
date: 2027-02-27
origin: "GitLab CI/CD requirement for end-to-end testing"
---

# E2E Test CI Integration

## Overview

Integrate Playwright end-to-end tests into the GitLab CI pipeline to ensure comprehensive testing of the full stack (frontend + backend + database) on every merge request and commit.

**Key objectives:**
1. Run e2e tests automatically in CI when frontend or backend code changes
2. Ensure database migrations are executed before tests run
3. Achieve service readiness within 30 seconds for efficient CI execution
4. Provide clear failure diagnostics with test artifacts

---

## Problem Statement / Motivation

Current testing limitations:

1. **No integration testing in CI** — only unit tests and build checks run automatically
2. **Manual e2e testing required** — developers must run `npm run test:e2e` locally
3. **Database migration gap** — migrations were not automatically executed in docker-compose
4. **No cross-service validation** — unit tests cannot catch integration issues between frontend and backend

**Impact:**
- Integration bugs slip through to production
- Manual testing slows down development
- Inconsistent test environments between local and CI

---

## Proposed Solution

### 1. Database Migration Fix (Prerequisite)

**Status:** ✅ Already implemented in `docker-compose.yml`

Updated backend service command to run migrations automatically:
```yaml
command: sh -c "flask db upgrade && flask --app app run --host=0.0.0.0 --reload"
```

**Benefits:**
- Ensures database schema is always up-to-date
- Prevents migration concurrency issues (single container in CI)
- Works consistently across local, CI, and production environments

### 2. GitLab CI Job Addition

Add `test:e2e` job to `.gitlab-ci.yml` with:

**Key features:**
- Runs in `test` stage (after unit tests, before secret detection)
- Uses Docker-in-Docker for service orchestration
- 30-second timeout for service readiness
- Automatic Playwright browser installation
- JUnit test result artifacts for debugging

**Service readiness strategy:**
```bash
# Wait for services with 30s timeout (6 × 5s checks)
for i in {1..6}; do
  if docker-compose ps | grep -E 'backend.*healthy|frontend.*healthy'; then
    echo "Services are ready!"
    break
  fi
  sleep 5
  echo "Waiting... ($((i*5))s/30s)"
done
```

### 3. Environment Configuration

**Service URLs:**
- `PLAYWRIGHT_BASE_URL: "http://frontend:5173"`
- `API_BASE_URL: "http://backend:5000/api/v1"`

**Test credentials:**
- `AUTH_USERNAME: "admin"`
- `AUTH_PASSWORD: "admin"`

---

## Implementation Plan

### Step 1: Verify Local Setup

```bash
# Test locally before CI integration
cd ..
docker-compose up -d
docker-compose ps  # Verify all services are healthy
cd frontend
npx playwright test  # Run e2e tests locally
```

### Step 2: Update GitLab CI Configuration

Add the `test:e2e` job to `../.gitlab-ci.yml` with:
- Docker-in-Docker service setup
- 30-second service readiness timeout
- Automatic cleanup with `docker-compose down -v`
- Test result artifacts collection

### Step 3: Test CI Integration

1. Push changes to feature branch
2. Monitor pipeline execution
3. Verify e2e tests run successfully
4. Check test artifacts on failure

### Step 4: Optimize (Optional)

- Add test retries for flaky tests
- Implement test parallelization
- Add performance metrics collection

---

## Expected Timeline

### Service Readiness (Target: <30s)

```
0-5s:   Docker containers start
5-10s:  PostgreSQL becomes healthy
10-15s: Backend runs migrations and starts
15-20s: Frontend starts and connects to backend
20-25s: Services reach healthy state
25-30s: Playwright tests begin
```

### CI Job Duration (Estimate: 5-8 minutes)

```
1-2min: Docker setup and dependencies installation
2-3min: Service startup and readiness
3-5min: Playwright test execution
5-6min: Cleanup and artifact upload
```

---

## Success Criteria

✅ e2e tests run automatically in CI when frontend/backend code changes
✅ All services reach healthy state within 30 seconds
✅ Database migrations execute successfully before tests
✅ Test failures provide clear diagnostics and logs
✅ CI pipeline completes within reasonable time (<10 minutes)

---

## Risks and Mitigations

| Risk | Mitigation |
|------|------------|
| Services not ready in 30s | Increase timeout, add detailed logging |
| Database migration failures | Add migration retry logic |
| Flaky e2e tests | Implement test retries, add screenshots on failure |
| Resource limits in CI | Monitor usage, optimize container resources |
| Playwright browser issues | Use `--with-deps` flag for proper installation |

---

## Rollback Plan

If issues arise:
1. Disable e2e job with `[skip ci]` in commit message
2. Revert docker-compose.yml changes if migrations cause issues
3. Run e2e tests manually until CI issues are resolved

---

## Next Steps

1. ✅ Document the plan (this file)
2. ⏳ Create feature branch: `git checkout -b feat/e2e-ci-integration`
3. ⏳ Implement CI job in `.gitlab-ci.yml`
4. ⏳ Test locally and in CI
5. ⏳ Merge to main branch

---

## References

- [Playwright GitLab CI Documentation](https://playwright.dev/docs/ci-intro#gitlab-ci)
- [GitLab Docker-in-Docker Guide](https://docs.gitlab.com/ee/ci/docker/using_docker_build.html)
- [Current docker-compose.yml](../../docker-compose.yml)
- [Current .gitlab-ci.yml](../../.gitlab-ci.yml)