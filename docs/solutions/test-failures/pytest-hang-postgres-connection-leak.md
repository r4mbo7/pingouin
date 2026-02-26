---
title: "Fix pytest hang caused by leaked PostgreSQL connections"
problem_type: "test-failures"
tags:
  - postgresql
  - sqlalchemy
  - connection-pooling
  - lock-contention
  - pytest
  - flask-sqlalchemy
  - nullpool
components:
  - backend/tests/conftest.py
  - backend/app/config.py
severity: critical
date: 2026-02-26
commit: 2cadd11
---

# pytest hang caused by leaked PostgreSQL connections

## Symptoms

- `pytest` hangs indefinitely — tests run fine individually but the suite never finishes
- Hang occurs during the teardown/cleanup phase (after tests complete)
- Process must be killed with `Ctrl+C` or `kill -9`
- PostgreSQL shows `AccessShareLock` entries from idle test sessions
- Hang is consistent when tests create DB records, especially in `probe_results`

## Root Cause

Three compounding problems:

1. **Unclosed transactions**: The Flask app context is session-scoped (created once per test session), but `teardown_appcontext` was never explicitly fired. SQLAlchemy sessions from test requests stayed open with pending transactions after each test.

2. **Lock accumulation**: These idle-in-transaction sessions held `AccessShareLock` on tables they had read (particularly `probe_results`). PostgreSQL's lock queue meant any subsequent `DROP TABLE` request had to wait behind these idle locks.

3. **Connection pool retention**: SQLAlchemy's default `QueuePool` returned connections to a reusable pool rather than closing them. This allowed idle connections with open transactions to accumulate across tests.

The result: `clean_db`'s DELETE and DROP operations queued behind earlier sessions' locks, and PostgreSQL waited indefinitely for those locks to be released — which they never were.

## Diagnosis

```bash
# Check for locks in test database
psql -U pingouin -d pingouin_test -c \
  "SELECT pid, state, query FROM pg_stat_activity WHERE state = 'idle in transaction';"

# Check for blocked operations
psql -U pingouin -d pingouin_test -c \
  "SELECT * FROM pg_locks WHERE NOT granted;"
```

If you see multiple `idle in transaction` sessions during a hanging test run, this is the issue.

## Solution

Two-part fix applied in commit `2cadd11`:

### Part 1: Use NullPool in TestingConfig

**File**: `backend/app/config.py`

```python
# Before
class TestingConfig(Config):
    TESTING = True
    SQLALCHEMY_DATABASE_URI = os.environ.get("TEST_DATABASE_URL", ...)
    JWT_SECRET_KEY = "test-secret-key"

# After
from sqlalchemy.pool import NullPool

class TestingConfig(Config):
    TESTING = True
    SQLALCHEMY_DATABASE_URI = os.environ.get("TEST_DATABASE_URL", ...)
    SQLALCHEMY_ENGINE_OPTIONS = {"poolclass": NullPool}  # close connections immediately
    JWT_SECRET_KEY = "test-secret-key"
```

`NullPool` closes connections immediately on release instead of returning them to a pool. This prevents idle connections from accumulating with open transactions.

### Part 2: Explicit session cleanup in `clean_db`

**File**: `backend/tests/conftest.py`

```python
# Before
@pytest.fixture(scope="function", autouse=True)
def clean_db(app):
    yield
    with app.app_context():
        for table in reversed(_db.metadata.sorted_tables):
            _db.session.execute(table.delete())
        _db.session.commit()

# After
@pytest.fixture(scope="function", autouse=True)
def clean_db(app):
    yield
    # Remove the session from the test (closes its connection via NullPool).
    # Without this, the session's open transaction holds an AccessShareLock that
    # blocks subsequent DELETE/DROP TABLE operations via PostgreSQL's lock queue.
    _db.session.remove()
    for table in reversed(_db.metadata.sorted_tables):
        _db.session.execute(table.delete())
    _db.session.commit()
    _db.session.remove()
```

Key changes:
- Removed the `with app.app_context()` wrapper — unnecessary since the app context is already active
- Added `_db.session.remove()` **before** DELETE operations to close the test's open transaction and release its locks
- Added `_db.session.remove()` **after** the commit to clean up the cleanup session itself

### Why This Works

`session.remove()` does three things atomically:
1. Commits or rolls back any pending transactions in the session
2. Closes the underlying database connection
3. Releases all PostgreSQL locks that transaction held

The sequence `remove() → DELETE → commit() → remove()` ensures no idle transactions survive to block the next test's setup or the current test's teardown.

## Prevention

### Always use NullPool for testing
```python
# In any Flask-SQLAlchemy TestingConfig
from sqlalchemy.pool import NullPool

class TestingConfig(Config):
    SQLALCHEMY_ENGINE_OPTIONS = {"poolclass": NullPool}
```

### Always clean up sessions in teardown fixtures
```python
@pytest.fixture(scope="function", autouse=True)
def clean_db(app):
    yield
    try:
        _db.session.remove()  # release locks before cleanup
        for table in reversed(_db.metadata.sorted_tables):
            _db.session.execute(table.delete())
        _db.session.commit()
    finally:
        _db.session.remove()  # always clean up
```

Using `try/finally` ensures cleanup runs even if an exception occurs during teardown.

### Respect table cleanup order
Always delete in `reversed(_db.metadata.sorted_tables)` order — this respects foreign key constraints (children before parents), avoiding FK violation errors during cleanup.

### Watch for these related pitfalls

- **Missing cascade config**: Without `cascade="all, delete-orphan"` on relationships, deleting a parent may fail because children still reference it
- **Multiple session objects**: Don't create separate session instances — use the shared `db.session` managed by Flask-SQLAlchemy
- **Context manager without explicit cleanup**: Exiting `with app.app_context()` doesn't guarantee the session is closed; call `session.remove()` explicitly

## Test to Verify the Fix

```python
def test_testing_config_uses_nullpool():
    """Verify TestingConfig uses NullPool to prevent connection accumulation."""
    from app.config import TestingConfig
    from sqlalchemy.pool import NullPool

    assert "poolclass" in TestingConfig.SQLALCHEMY_ENGINE_OPTIONS
    assert TestingConfig.SQLALCHEMY_ENGINE_OPTIONS["poolclass"] is NullPool
```

## See Also

- Backend testing docs in [README.md](../../README.md) (lines 93–116)
- Test fixtures: [backend/tests/conftest.py](../../backend/tests/conftest.py)
- Test config: [backend/app/config.py](../../backend/app/config.py)
- SQLAlchemy NullPool docs: https://docs.sqlalchemy.org/en/14/core/pooling.html#sqlalchemy.pool.NullPool
- PostgreSQL lock types: https://www.postgresql.org/docs/current/explicit-locking.html
