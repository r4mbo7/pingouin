import os

from flask import Flask
from flask_cors import CORS

from .config import config_by_name
from .extensions import apscheduler, db, jwt, mail, migrate


def create_app(config_name: str | None = None) -> Flask:
    if config_name is None:
        config_name = os.environ.get("FLASK_ENV", "development")
        if config_name == "production":
            pass
        elif config_name not in config_by_name:
            config_name = "development"

    app = Flask(__name__)
    config_obj = config_by_name[config_name]
    app.config.from_object(config_obj)

    if hasattr(config_obj, "init_app"):
        config_obj.init_app(app)

    CORS(app, resources={r"/api/*": {"origins": "*"}})

    db.init_app(app)
    migrate.init_app(app, db)
    jwt.init_app(app)
    mail.init_app(app)

    # Import models so Flask-Migrate/Alembic sees them
    from .models import App, ProbeResult  # noqa: F401

    from .api import register_blueprints

    register_blueprints(app)

    @app.get("/up")
    def health():
        return "", 200

    from .cli import register_cli

    register_cli(app)

    if not app.config.get("TESTING"):
        from .scheduler.jobs import start_scheduler

        start_scheduler(app, apscheduler)

    return app
