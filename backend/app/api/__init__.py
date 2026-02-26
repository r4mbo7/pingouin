from flask import Flask


def register_blueprints(app: Flask):
    from .auth import auth_bp
    from .apps import apps_bp
    from .status import status_bp
    from .admin import admin_bp
    from .public import public_bp

    app.register_blueprint(auth_bp, url_prefix="/api/v1/auth")
    app.register_blueprint(apps_bp, url_prefix="/api/v1/apps")
    app.register_blueprint(status_bp, url_prefix="/api/v1/status")
    app.register_blueprint(admin_bp, url_prefix="/api/v1/admin")
    app.register_blueprint(public_bp, url_prefix="/api/v1/public")
