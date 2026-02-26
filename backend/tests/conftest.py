import pytest

from app import create_app
from app.extensions import db as _db


@pytest.fixture(scope="session")
def app():
    flask_app = create_app("testing")
    with flask_app.app_context():
        _db.create_all()
        yield flask_app
        _db.drop_all()


@pytest.fixture(scope="function")
def client(app):
    return app.test_client()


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


@pytest.fixture(scope="function")
def auth_headers(client):
    response = client.post(
        "/api/v1/auth/login",
        json={"username": "admin", "password": "testpassword"},
    )
    token = response.get_json()["access_token"]
    return {"Authorization": f"Bearer {token}"}
