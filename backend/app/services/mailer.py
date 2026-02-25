from datetime import datetime, timedelta, timezone

from flask import current_app
from flask_mail import Message
from sqlalchemy import text

from app.extensions import db, mail
from app.models.app import App
from app.models.probe_result import ProbeResult


def send_daily_recap():
    since = datetime.now(timezone.utc) - timedelta(hours=24)
    apps = App.query.filter_by(is_active=True).order_by(App.name).all()

    app_stats = []
    for app in apps:
        results = ProbeResult.query.filter(
            ProbeResult.app_id == app.id,
            ProbeResult.probed_at >= since,
        ).all()
        total = len(results)
        successful = sum(1 for r in results if r.is_success)
        uptime_pct = round(successful / total * 100, 2) if total > 0 else 0.0

        last_result = (
            ProbeResult.query.filter_by(app_id=app.id)
            .order_by(ProbeResult.probed_at.desc())
            .first()
        )
        current_status = "UNKNOWN"
        if last_result:
            current_status = "UP" if last_result.is_success else "DOWN"

        app_stats.append(
            {
                "name": app.name,
                "url": app.url,
                "uptime_pct": uptime_pct,
                "successful": successful,
                "total": total,
                "current_status": current_status,
            }
        )

    recipient = current_app.config["RECAP_EMAIL_TO"]
    date_str = datetime.now(timezone.utc).strftime("%Y-%m-%d")

    lines = [f"Pingouin Daily Recap - {date_str}", "", "Uptime summary for the last 24 hours:", ""]
    for item in app_stats:
        lines.append(f"  {item['name']} ({item['url']})")
        lines.append(f"    Status  : {item['current_status']}")
        lines.append(f"    Uptime  : {item['uptime_pct']}% ({item['successful']}/{item['total']} probes)")
        lines.append("")

    if not app_stats:
        lines.append("  No active apps configured.")
        lines.append("")

    body = "\n".join(lines)

    msg = Message(
        subject=f"Pingouin Daily Recap - {date_str}",
        recipients=[recipient],
        body=body,
    )
    mail.send(msg)
