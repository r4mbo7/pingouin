import hmac

from flask import Blueprint, current_app, jsonify, request
from flask_jwt_extended import create_access_token

auth_bp = Blueprint("auth", __name__)


@auth_bp.post("/login")
def login():
    data = request.get_json(silent=True) or {}
    username = data.get("username", "").strip()
    password = data.get("password", "")

    if not username or not password:
        return jsonify({"error": "username and password are required"}), 400

    valid = hmac.compare_digest(username, current_app.config["AUTH_USERNAME"]) and \
            hmac.compare_digest(password, current_app.config["AUTH_PASSWORD"])
    if not valid:
        return jsonify({"error": "Invalid credentials"}), 401

    access_token = create_access_token(identity=username)
    return jsonify({"access_token": access_token, "token_type": "bearer"}), 200
