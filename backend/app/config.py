import os
from datetime import timedelta

from sqlalchemy.pool import NullPool


class Config:
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    JWT_SECRET_KEY = os.environ.get("JWT_SECRET_KEY", "dev-secret-change-me")
    JWT_ACCESS_TOKEN_EXPIRES = timedelta(hours=24)
    AUTH_USERNAME = os.environ.get("AUTH_USERNAME", "admin")
    AUTH_PASSWORD = os.environ.get("AUTH_PASSWORD", "admin")
    MAIL_SERVER = os.environ.get("MAIL_SERVER", "localhost")
    MAIL_PORT = int(os.environ.get("MAIL_PORT", 1025))
    MAIL_USE_TLS = os.environ.get("MAIL_USE_TLS", "false").lower() == "true"
    MAIL_USE_SSL = False
    MAIL_USERNAME = os.environ.get("MAIL_USERNAME") or None
    MAIL_PASSWORD = os.environ.get("MAIL_PASSWORD") or None
    MAIL_DEFAULT_SENDER = os.environ.get("MAIL_DEFAULT_SENDER", "pingouin@localhost")
    RECAP_EMAIL_TO = os.environ.get("RECAP_EMAIL_TO", "admin@localhost")
    RECAP_HOUR = int(os.environ.get("RECAP_HOUR", 8))
    RECAP_MINUTE = int(os.environ.get("RECAP_MINUTE", 0))


class DevelopmentConfig(Config):
    DEBUG = True
    SQLALCHEMY_DATABASE_URI = os.environ.get(
        "DATABASE_URL", "postgresql://pingouin:pingouin_dev@localhost:5432/pingouin"
    )


class TestingConfig(Config):
    TESTING = True
    SQLALCHEMY_DATABASE_URI = os.environ.get(
        "TEST_DATABASE_URL",
        "postgresql://pingouin:pingouin_dev@localhost:5432/pingouin_test",
    )
    SQLALCHEMY_ENGINE_OPTIONS = {"poolclass": NullPool}
    JWT_SECRET_KEY = "test-secret-key"
    AUTH_USERNAME = "admin"
    AUTH_PASSWORD = "testpassword"
    MAIL_SUPPRESS_SEND = True


class ProductionConfig(Config):
    DEBUG = False

    @classmethod
    def init_app(cls, app):
        url = os.environ.get("DATABASE_URL")
        if not url:
            raise RuntimeError("DATABASE_URL environment variable is required in production")
        app.config["SQLALCHEMY_DATABASE_URI"] = url


config_by_name = {
    "development": DevelopmentConfig,
    "testing": TestingConfig,
    "production": ProductionConfig,
}
