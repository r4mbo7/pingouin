from flask import Blueprint, jsonify, request
from sqlalchemy import text

from app.extensions import db
from app.models.app import App

public_bp = Blueprint("public", __name__)


@public_bp.get("/status")
def get_public_status():
    """Unauthenticated endpoint — returns active apps' current status and summary.
    URL fields are stripped to avoid exposing internal URLs.

    Single query: DISTINCT ON fetches the latest probe per app; COUNT FILTER
    aggregates 24h stats — avoids the 3N+1 pattern of the ORM loop.
    """
    sql = text(
        """
        WITH latest AS (
            SELECT DISTINCT ON (app_id)
                app_id,
                is_success,
                probed_at
            FROM probe_results
            ORDER BY app_id, probed_at DESC
        ),
        agg AS (
            SELECT
                app_id,
                COUNT(*)                                   AS total_24h,
                COUNT(*) FILTER (WHERE is_success IS TRUE) AS success_24h
            FROM probe_results
            WHERE probed_at >= NOW() - INTERVAL '24 hours'
            GROUP BY app_id
        )
        SELECT
            a.id,
            a.name,
            l.is_success  AS latest_is_success,
            l.probed_at   AS latest_probed_at,
            COALESCE(agg.total_24h,   0) AS total_24h,
            COALESCE(agg.success_24h, 0) AS success_24h
        FROM apps a
        LEFT JOIN latest l   ON l.app_id   = a.id
        LEFT JOIN agg        ON agg.app_id = a.id
        WHERE a.is_active = TRUE
        ORDER BY a.name ASC
        """
    )

    rows = db.session.execute(sql).fetchall()

    app_list = []
    total = len(rows)
    up = down = unknown = 0
    uptime_pcts = []

    for row in rows:
        if row.latest_is_success is None:
            current_status = "unknown"
            unknown += 1
        elif row.latest_is_success:
            current_status = "up"
            up += 1
        else:
            current_status = "down"
            down += 1

        uptime_pct = (
            row.success_24h / row.total_24h * 100 if row.total_24h > 0 else None
        )
        if uptime_pct is not None:
            uptime_pcts.append(uptime_pct)

        app_list.append({
            "id": str(row.id),
            "name": row.name,
            # url intentionally omitted — do not expose internal URLs
            "current_status": current_status,
            "uptime_24h_pct": round(uptime_pct, 2) if uptime_pct is not None else None,
            "last_probed_at": (
                row.latest_probed_at.isoformat().replace("+00:00", "Z")
                if row.latest_probed_at else None
            ),
        })

    overall_uptime = round(sum(uptime_pcts) / len(uptime_pcts), 2) if uptime_pcts else None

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


@public_bp.get("/status/<uuid:app_id>")
def get_public_app_status(app_id):
    """Unauthenticated single-app status endpoint — returns current status and 24h uptime.
    URL field is stripped to avoid exposing internal URLs.
    Returns 404 for unknown or inactive apps.
    """
    app = db.session.get(App, app_id)
    if not app or not app.is_active:
        return jsonify({"error": "App not found"}), 404

    sql = text(
        """
        WITH latest AS (
            SELECT DISTINCT ON (app_id)
                app_id,
                is_success,
                probed_at
            FROM probe_results
            WHERE app_id = :app_id
            ORDER BY app_id, probed_at DESC
        ),
        agg AS (
            SELECT
                COUNT(*)                                   AS total_24h,
                COUNT(*) FILTER (WHERE is_success IS TRUE) AS success_24h
            FROM probe_results
            WHERE app_id = :app_id
              AND probed_at >= NOW() - INTERVAL '24 hours'
        )
        SELECT
            l.is_success  AS latest_is_success,
            l.probed_at   AS latest_probed_at,
            COALESCE(agg.total_24h,   0) AS total_24h,
            COALESCE(agg.success_24h, 0) AS success_24h
        FROM agg
        LEFT JOIN latest l ON l.app_id = :app_id
        """
    )

    row = db.session.execute(sql, {"app_id": str(app_id)}).fetchone()

    if row is None or row.latest_is_success is None:
        current_status = "unknown"
    elif row.latest_is_success:
        current_status = "up"
    else:
        current_status = "down"

    uptime_pct = (
        round(row.success_24h / row.total_24h * 100, 2) if row and row.total_24h > 0 else None
    )

    return jsonify({
        "id": str(app.id),
        "name": app.name,
        # url intentionally omitted — do not expose internal URLs
        "current_status": current_status,
        "uptime_24h_pct": uptime_pct,
        "last_probed_at": (
            row.latest_probed_at.isoformat().replace("+00:00", "Z")
            if row and row.latest_probed_at else None
        ),
    })


@public_bp.get("/status/<uuid:app_id>/history")
def get_public_history(app_id):
    """Unauthenticated history endpoint — mirrors the private history endpoint."""
    app = db.session.get(App, app_id)
    if not app or not app.is_active:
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


@public_bp.get("/status/<uuid:app_id>/incidents")
def get_public_incidents(app_id):
    """Unauthenticated incidents endpoint — returns failure runs for a monitor."""
    app = db.session.get(App, app_id)
    if not app or not app.is_active:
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
