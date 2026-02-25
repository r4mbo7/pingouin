from flask import Blueprint, jsonify, request
from flask_jwt_extended import jwt_required
from sqlalchemy import text

from app.extensions import db
from app.models.app import App
from app.models.probe_result import ProbeResult

status_bp = Blueprint("status", __name__)


@status_bp.get("/")
@jwt_required()
def get_status():
    apps = App.query.order_by(App.name.asc()).all()
    result = []
    for app in apps:
        last = (
            ProbeResult.query.filter_by(app_id=app.id)
            .order_by(ProbeResult.probed_at.desc())
            .first()
        )
        if last is None:
            current_status = "unknown"
        elif last.is_success:
            current_status = "up"
        else:
            current_status = "down"

        # Uptime % over last 24h
        total_24h = ProbeResult.query.filter(
            ProbeResult.app_id == app.id,
            ProbeResult.probed_at >= db.func.now() - text("interval '24 hours'"),
        ).count()
        success_24h = ProbeResult.query.filter(
            ProbeResult.app_id == app.id,
            ProbeResult.probed_at >= db.func.now() - text("interval '24 hours'"),
            ProbeResult.is_success.is_(True),
        ).count()
        uptime_24h_pct = round(success_24h / total_24h * 100, 2) if total_24h > 0 else None

        result.append(
            {
                "id": str(app.id),
                "name": app.name,
                "url": app.url,
                "is_active": app.is_active,
                "current_status": current_status,
                "uptime_24h_pct": uptime_24h_pct,
                "last_probed_at": last.probed_at.isoformat() if last else None,
                "last_status_code": last.status_code if last else None,
                "last_response_time_ms": last.response_time_ms if last else None,
            }
        )

    return jsonify({"apps": result}), 200


@status_bp.get("/summary")
@jwt_required()
def get_summary():
    apps = App.query.all()
    total = len(apps)
    up = 0
    down = 0
    unknown = 0
    uptime_pcts = []

    for app in apps:
        last = (
            ProbeResult.query.filter_by(app_id=app.id)
            .order_by(ProbeResult.probed_at.desc())
            .first()
        )
        if last is None:
            unknown += 1
        elif last.is_success:
            up += 1
        else:
            down += 1

        total_24h = ProbeResult.query.filter(
            ProbeResult.app_id == app.id,
            ProbeResult.probed_at >= db.func.now() - text("interval '24 hours'"),
        ).count()
        success_24h = ProbeResult.query.filter(
            ProbeResult.app_id == app.id,
            ProbeResult.probed_at >= db.func.now() - text("interval '24 hours'"),
            ProbeResult.is_success.is_(True),
        ).count()
        if total_24h > 0:
            uptime_pcts.append(success_24h / total_24h * 100)

    overall = round(sum(uptime_pcts) / len(uptime_pcts), 2) if uptime_pcts else None

    return jsonify(
        {
            "total_apps": total,
            "apps_up": up,
            "apps_down": down,
            "apps_unknown": unknown,
            "overall_uptime_pct": overall,
        }
    ), 200


@status_bp.get("/<uuid:app_id>/history")
@jwt_required()
def get_history(app_id):
    app = App.query.get(app_id)
    if not app:
        return jsonify({"error": "App not found"}), 404

    hours = request.args.get("hours", 48, type=int)
    hours = min(max(hours, 1), 168)  # clamp 1..168

    sql = text(
        """
        WITH slots AS (
            SELECT generate_series(
                date_trunc('minute', NOW() - CAST(:hours || ' hours' AS INTERVAL)),
                date_trunc('minute', NOW()),
                INTERVAL '1 minute'
            ) AS slot_start
        )
        SELECT
            s.slot_start,
            pr.is_success,
            pr.status_code,
            pr.response_time_ms
        FROM slots s
        LEFT JOIN probe_results pr
            ON pr.app_id = :app_id
            AND date_trunc('minute', pr.probed_at) = s.slot_start
        ORDER BY s.slot_start ASC
        """
    )

    rows = db.session.execute(sql, {"hours": hours, "app_id": str(app_id)}).fetchall()

    slots = [
        {
            "slot_start": row.slot_start.isoformat(),
            "is_success": row.is_success,
            "status_code": row.status_code,
            "response_time_ms": row.response_time_ms,
        }
        for row in rows
    ]

    total_slots = len(slots)
    successful_slots = sum(1 for s in slots if s["is_success"] is True)
    probed_slots = sum(1 for s in slots if s["is_success"] is not None)
    uptime_pct = (
        round(successful_slots / probed_slots * 100, 2) if probed_slots > 0 else None
    )

    return jsonify(
        {
            "app_id": str(app_id),
            "app_name": app.name,
            "slots": slots,
            "uptime_pct": uptime_pct,
            "total_slots": total_slots,
            "successful_slots": successful_slots,
        }
    ), 200
