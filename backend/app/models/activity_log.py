from datetime import datetime, timezone
from typing import Optional
from sqlalchemy import String, Boolean, DateTime, Text, Integer, ForeignKey, Enum as SAEnum, Index
from sqlalchemy.orm import Mapped, mapped_column, relationship
import enum
from app.core.database import Base
from app.core.base_model import TimestampMixin, UUIDMixin


class ActivityAction(str, enum.Enum):
    CREATE = "create"
    READ = "read"
    UPDATE = "update"
    DELETE = "delete"
    LOGIN = "login"
    LOGOUT = "logout"
    EXPORT = "export"
    IMPORT = "import"
    SEND = "send"
    RECEIVE = "receive"
    ASSIGN = "assign"
    ESCALATE = "escalate"
    RESOLVE = "resolve"
    CLOSE = "close"
    REOPEN = "reopen"
    BLOCK = "block"
    UNBLOCK = "unblock"
    OTHER = "other"


class ActivityEntityType(str, enum.Enum):
    USER = "user"
    CONTACT = "contact"
    CONVERSATION = "conversation"
    MESSAGE = "message"
    TICKET = "ticket"
    BROADCAST = "broadcast"
    ROLE = "role"
    PERMISSION = "permission"
    AI_SETTING = "ai_setting"
    WHATSAPP_SESSION = "whatsapp_session"
    SYSTEM = "system"
    FILE = "file"
    OTHER = "other"


class ActivityLog(Base, TimestampMixin, UUIDMixin):
    __tablename__ = "activity_logs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    user_id: Mapped[Optional[int]] = mapped_column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    action: Mapped[ActivityAction] = mapped_column(SAEnum(ActivityAction), nullable=False)
    entity_type: Mapped[ActivityEntityType] = mapped_column(SAEnum(ActivityEntityType), nullable=False)
    entity_id: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    entity_uuid: Mapped[Optional[str]] = mapped_column(String(36), nullable=True)
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    changes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    ip_address: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    user_agent: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    session_id: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    severity: Mapped[str] = mapped_column(String(20), default="info", nullable=False)

    user = relationship("User", back_populates="activity_logs")

    __table_args__ = (
        Index("ix_activity_logs_user_action", "user_id", "action"),
        Index("ix_activity_logs_entity", "entity_type", "entity_id"),
        Index("ix_activity_logs_created_at", "created_at"),
        Index("ix_activity_logs_action_created", "action", "created_at"),
    )

    def __repr__(self) -> str:
        return f"<ActivityLog {self.action} {self.entity_type}>"
