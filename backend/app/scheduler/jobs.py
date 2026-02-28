import logging

from apscheduler.triggers.cron import CronTrigger
from apscheduler.triggers.interval import IntervalTrigger

logger = logging.getLogger(__name__)


def probe_all_apps_job(app):
    from app.services.prober import probe_all_apps

    with app.app_context():
        probe_all_apps()


def daily_recap_job(app):
    from app.services.mailer import send_daily_recap

    with app.app_context():
        send_daily_recap()


def retention_job(app):
    from app.services.retention import delete_old_probe_results

    with app.app_context():
        try:
            deleted = delete_old_probe_results()
            logger.info("Data retention: deleted %d probe result(s)", deleted)
        except Exception:
            logger.exception("Data retention job failed")


def start_scheduler(flask_app, scheduler):
    scheduler.add_job(
        func=probe_all_apps_job,
        args=[flask_app],
        trigger=IntervalTrigger(minutes=1),
        id="probe_all_apps",
        replace_existing=True,
        max_instances=1,
    )

    recap_hour = flask_app.config["RECAP_HOUR"]
    recap_minute = flask_app.config["RECAP_MINUTE"]
    scheduler.add_job(
        func=daily_recap_job,
        args=[flask_app],
        trigger=CronTrigger(hour=recap_hour, minute=recap_minute),
        id="daily_recap",
        replace_existing=True,
    )

    scheduler.add_job(
        func=retention_job,
        args=[flask_app],
        trigger=CronTrigger(hour=3, minute=0),
        id="data_retention",
        replace_existing=True,
        max_instances=1,
    )

    scheduler.start()
