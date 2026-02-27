import os
import re

from flask import Blueprint, jsonify, request
from flask_jwt_extended import jwt_required

from app.extensions import db
from app.models.app import App

apps_bp = Blueprint("apps", __name__)

URL_PATTERN = re.compile(r"^https?://", re.IGNORECASE)


def _validate_app_data(data, require_all=True):
    errors = {}
    name = data.get("name", "").strip() if data.get("name") is not None else None
    url = data.get("url", "").strip() if data.get("url") is not None else None

    if require_all or name is not None:
        if not name:
            errors["name"] = "name is required"
        elif len(name) > 255:
            errors["name"] = "name must be 255 characters or fewer"

    if require_all or url is not None:
        if not url:
            errors["url"] = "url is required"
        elif not URL_PATTERN.match(url):
            errors["url"] = "url must start with http:// or https://"

    return errors


@apps_bp.get("/")
@jwt_required()
def list_apps():
    apps = App.query.order_by(App.created_at.asc()).all()
    return jsonify({"apps": [a.to_dict() for a in apps]}), 200


@apps_bp.post("/")
@jwt_required()
def create_app():
    data = request.get_json(silent=True) or {}
    errors = _validate_app_data(data, require_all=True)
    if errors:
        return jsonify({"error": list(errors.values())[0]}), 400

    name = data["name"].strip()
    url = data["url"].strip()

    if App.query.filter_by(name=name).first():
        return jsonify({"error": "An app with this name already exists"}), 409

    app = App(name=name, url=url)
    db.session.add(app)
    db.session.commit()
    return jsonify({"app": app.to_dict()}), 201


@apps_bp.get("/<uuid:app_id>")
@jwt_required()
def get_app(app_id):
    app = db.session.get(App, app_id)
    if not app:
        return jsonify({"error": "App not found"}), 404
    return jsonify({"app": app.to_dict()}), 200


@apps_bp.put("/<uuid:app_id>")
@jwt_required()
def update_app(app_id):
    app = db.session.get(App, app_id)
    if not app:
        return jsonify({"error": "App not found"}), 404

    data = request.get_json(silent=True) or {}
    errors = _validate_app_data(data, require_all=False)
    if errors:
        return jsonify({"error": list(errors.values())[0]}), 400

    if "name" in data:
        new_name = data["name"].strip()
        existing = App.query.filter_by(name=new_name).first()
        if existing and existing.id != app.id:
            return jsonify({"error": "An app with this name already exists"}), 409
        app.name = new_name

    if "url" in data:
        app.url = data["url"].strip()

    if "is_active" in data:
        app.is_active = bool(data["is_active"])

    db.session.commit()
    return jsonify({"app": app.to_dict()}), 200


@apps_bp.delete("/")
@jwt_required()
def delete_all_apps():
    if os.environ.get("FLASK_ENV") == "production":
        return jsonify({"error": "Not available in production"}), 403
    App.query.delete()
    db.session.commit()
    return "", 204


@apps_bp.delete("/<uuid:app_id>")
@jwt_required()
def delete_app(app_id):
    app = db.session.get(App, app_id)
    if not app:
        return jsonify({"error": "App not found"}), 404

    db.session.delete(app)
    db.session.commit()
    return "", 204
