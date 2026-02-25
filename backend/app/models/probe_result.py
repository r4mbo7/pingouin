from datetime import datetime, timezone

from sqlalchemy.dialects.postgresql import UUID

from app.extensions import db


class ProbeResult(db.Model):
    __tablename__ = "probe_results"
    __table_args__ = (
        db.Index("ix_probe_results_app_id_probed_at", "app_id", "probed_at"),
    )

    id = db.Column(db.BigInteger, primary_key=True, autoincrement=True)
    app_id = db.Column(
        UUID(as_uuid=True),
        db.ForeignKey("apps.id", ondelete="CASCADE"),
        nullable=False,
    )
    probed_at = db.Column(
        db.DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
    )
    is_success = db.Column(db.Boolean, nullable=False)
    status_code = db.Column(db.Integer, nullable=True)
    response_time_ms = db.Column(db.Integer, nullable=True)
    error_message = db.Column(db.Text, nullable=True)

    app = db.relationship("App", back_populates="probe_results")

    def to_dict(self):
        return {
            "id": self.id,
            "app_id": str(self.app_id),
            "probed_at": self.probed_at.isoformat(),
            "is_success": self.is_success,
            "status_code": self.status_code,
            "response_time_ms": self.response_time_ms,
            "error_message": self.error_message,
        }
