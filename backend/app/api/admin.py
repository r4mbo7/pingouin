from flask import Blueprint, jsonify
from flask_jwt_extended import jwt_required

admin_bp = Blueprint("admin", __name__)


@admin_bp.post("/probe-now")
@jwt_required()
def probe_now():
    from app.services.prober import probe_all_apps

    count = probe_all_apps()
    return jsonify({"message": f"Probe triggered for {count} apps"}), 200


@admin_bp.post("/email-recap-now")
@jwt_required()
def email_recap_now():
    from app.services.mailer import send_daily_recap

    send_daily_recap()
    return jsonify({"message": "Email recap sent"}), 200
