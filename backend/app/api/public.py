from datetime import datetime, timedelta, timezone

from flask import Blueprint, jsonify, request
from sqlalchemy import text

from app.extensions import db
from app.models.app import App
from app.models.probe_result import ProbeResult

public_bp = Blueprint("public", __name__)


@public_bp.get("/status")
def get_public_status():
    """Unauthenticated endpoint — returns active apps' current status and summary.
    URL fields are stripped to avoid exposing internal URLs.
    """
    apps = App.query.filter_by(is_active=True).order_by(App.name.asc()).all()
    # Use timezone-aware datetime — ProbeResult.probed_at is DateTime(timezone=True)
    now = datetime.now(timezone.utc)
    window_start = now - timedelta(hours=24)

    app_list = []
    total = up = down = unknown = 0

    for app in apps:
        latest = (
            ProbeResult.query
            .filter_by(app_id=app.id)
            .order_by(ProbeResult.probed_at.desc())
            .first()
        )

        total_24h = ProbeResult.query.filter(
            ProbeResult.app_id == app.id,
            ProbeResult.probed_at >= window_start,
        ).count()

        success_24h = ProbeResult.query.filter(
            ProbeResult.app_id == app.id,
            ProbeResult.probed_at >= window_start,
            ProbeResult.is_success.is_(True),
        ).count()

        if latest is None:
            current_status = "unknown"
            unknown += 1
        elif latest.is_success:
            current_status = "up"
            up += 1
        else:
            current_status = "down"
            down += 1

        uptime_pct = (success_24h / total_24h * 100) if total_24h > 0 else None

        app_list.append({
            "id": str(app.id),
            "name": app.name,
            # url intentionally omitted — do not expose internal URLs
            "current_status": current_status,
            "uptime_24h_pct": round(uptime_pct, 2) if uptime_pct is not None else None,
            "last_probed_at": latest.probed_at.isoformat().replace("+00:00", "Z") if latest else None,
        })
        total += 1

    overall_uptime = None
    if total > 0:
        overall_uptime = round((up / total) * 100, 2)

    return jsonify({
        "apps": app_list,
        "summary": {
            "total_apps": total,
            "apps_up": up,
            "apps_down": down,
            "apps_unknown": unknown,
            "overall_uptime_pct": overall_uptime,
        }
    })


@public_bp.get("/status/<uuid:app_id>/history")
def get_public_history(app_id):
    """Unauthenticated history endpoint — mirrors the private history endpoint."""
    app = App.query.get(app_id)
    if not app or not app.is_active:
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
