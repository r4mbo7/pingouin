import random
from datetime import datetime, timedelta, timezone

import click
from flask import Flask

from .extensions import db
from .models.app import App
from .models.probe_result import ProbeResult

SEED_APPS = [
    {
        "name": "API Gateway",
        "url": "https://api.example.com",
        "pattern": "healthy",
        "response_range": (30, 120),
    },
    {
        "name": "Web App",
        "url": "https://app.example.com",
        "pattern": "past_outage",
        "response_range": (80, 300),
    },
    {
        "name": "Payment Service",
        "url": "https://payments.example.com",
        "pattern": "currently_down",
        "response_range": (50, 200),
    },
]

HISTORY_HOURS = 25
BATCH_SIZE = 500


def _is_failure(pattern: str, minutes_ago: int) -> bool:
    """Determine if a probe should be a failure based on the scenario pattern."""
    if pattern == "healthy":
        return False
    if pattern == "past_outage":
        # 30-min outage window centered around 6 hours ago
        return 345 <= minutes_ago <= 375
    if pattern == "currently_down":
        # Last 15 minutes are down
        return minutes_ago <= 15
    return False


def _create_probes(app_id, pattern: str, response_range: tuple[int, int]):
    """Generate probe results for one app spanning the last HISTORY_HOURS."""
    total_minutes = HISTORY_HOURS * 60
    now = datetime.now(timezone.utc)
    probes = []

    for minutes_ago in range(total_minutes):
        failed = _is_failure(pattern, minutes_ago)
        probes.append(
            ProbeResult(
                app_id=app_id,
                probed_at=now - timedelta(minutes=minutes_ago),
                is_success=not failed,
                status_code=503 if failed else 200,
                response_time_ms=None if failed else random.randint(*response_range),
                error_message="Service unavailable" if failed else None,
            )
        )

        if len(probes) >= BATCH_SIZE:
            db.session.add_all(probes)
            db.session.commit()
            probes = []

    if probes:
        db.session.add_all(probes)
        db.session.commit()


@click.group("seed")
def seed_cli():
    """Manage seed data for development."""


@seed_cli.command("create")
def seed_create():
    """Create fake apps and 25h of probe history."""
    existing = App.query.count()
    if existing > 0:
        click.echo(f"Database already has {existing} app(s). Run 'flask seed clear' first.")
        return

    for spec in SEED_APPS:
        app = App(name=spec["name"], url=spec["url"])
        db.session.add(app)
        db.session.flush()

        click.echo(f"  Seeding {spec['name']} ({spec['pattern']})...")
        _create_probes(app.id, spec["pattern"], spec["response_range"])

    click.echo(f"Done — created {len(SEED_APPS)} apps with {HISTORY_HOURS}h of probe data.")


@seed_cli.command("clear")
def seed_clear():
    """Delete all probe results and apps."""
    probes_deleted = ProbeResult.query.delete()
    apps_deleted = App.query.delete()
    db.session.commit()
    click.echo(f"Cleared {probes_deleted} probe results and {apps_deleted} apps.")


def register_cli(app: Flask):
    app.cli.add_command(seed_cli)
