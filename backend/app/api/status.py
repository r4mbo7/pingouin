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
    app = db.session.get(App, app_id)
    if not app:
        return jsonify({"error": "App not found"}), 404

    hours = request.args.get("hours", 48, type=int)
    hours = min(max(hours, 1), 168)  # clamp 1..168

    sql = text(
        """
        WITH slots AS (
            SELECT generate_series(
                date_trunc('hour', NOW() - CAST(:hours || ' hours' AS INTERVAL)),
                date_trunc('hour', NOW()),
                INTERVAL '1 hour'
            ) AS slot_start
        )
        SELECT
            s.slot_start,
            COUNT(pr.id)                                      AS probe_count,
            COUNT(pr.id) FILTER (WHERE pr.is_success = true)  AS success_count,
            AVG(pr.response_time_ms)::integer                 AS avg_response_time_ms
        FROM slots s
        LEFT JOIN probe_results pr
            ON pr.app_id = :app_id
            AND date_trunc('hour', pr.probed_at) = s.slot_start
        GROUP BY s.slot_start
        ORDER BY s.slot_start ASC
        """
    )

    rows = db.session.execute(sql, {"hours": hours, "app_id": str(app_id)}).fetchall()

    slots = [
        {
            "slot_start": row.slot_start.isoformat().replace("+00:00", "Z"),
            "probe_count": row.probe_count or 0,
            "success_count": row.success_count or 0,
            "avg_response_time_ms": int(row.avg_response_time_ms)
            if row.avg_response_time_ms is not None
            else None,
        }
        for row in rows
    ]

    total_probes = sum(s["probe_count"] for s in slots)
    success_probes = sum(s["success_count"] for s in slots)
    uptime_pct = (
        round(success_probes / total_probes * 100, 2) if total_probes > 0 else None
    )

    return jsonify(
        {
            "app_id": str(app_id),
            "app_name": app.name,
            "slots": slots,
            "uptime_pct": uptime_pct,
            "total_slots": len(slots),
        }
    ), 200


@status_bp.get("/<uuid:app_id>/incidents")
@jwt_required()
def get_incidents(app_id):
    app = db.session.get(App, app_id)
    if not app:
        return jsonify({"error": "App not found"}), 404

    hours = request.args.get("hours", 24, type=int)
    hours = min(max(hours, 1), 168)

    sql = text(
        """
        WITH numbered AS (
            SELECT
                probed_at,
                is_success,
                ROW_NUMBER() OVER (ORDER BY probed_at) -
                ROW_NUMBER() OVER (PARTITION BY is_success ORDER BY probed_at) AS grp
            FROM probe_results
            WHERE app_id = :app_id
              AND probed_at >= NOW() - CAST(:hours || ' hours' AS INTERVAL)
        )
        SELECT
            MIN(probed_at) AS started_at,
            MAX(probed_at) AS ended_at
        FROM numbered
        WHERE is_success = false
        GROUP BY grp
        ORDER BY started_at ASC
        """
    )

    rows = db.session.execute(sql, {"hours": hours, "app_id": str(app_id)}).fetchall()

    # Determine if the latest probe in the window is a failure (ongoing detection)
    latest_sql = text(
        """
        SELECT MAX(probed_at) AS latest
        FROM probe_results
        WHERE app_id = :app_id
          AND probed_at >= NOW() - CAST(:hours || ' hours' AS INTERVAL)
        """
    )
    latest_row = db.session.execute(
        latest_sql, {"hours": hours, "app_id": str(app_id)}
    ).fetchone()
    latest_probe_at = latest_row.latest if latest_row else None

    incidents = []
    for row in rows:
        ongoing = (
            latest_probe_at is not None and row.ended_at == latest_probe_at
        )
        incidents.append(
            {
                "started_at": row.started_at.isoformat().replace("+00:00", "Z"),
                "ended_at": row.ended_at.isoformat().replace("+00:00", "Z"),
                "ongoing": ongoing,
            }
        )

    return jsonify({"app_id": str(app_id), "incidents": incidents}), 200
