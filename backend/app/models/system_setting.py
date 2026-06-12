from datetime import datetime, timezone
from typing import Optional
from sqlalchemy import String, Boolean, DateTime, Text, Integer, Enum as SAEnum, Index
from sqlalchemy.orm import Mapped, mapped_column, relationship
import enum
from app.core.database import Base
from app.core.base_model import TimestampMixin, UUIDMixin


class SettingType(str, enum.Enum):
    STRING = "string"
    INTEGER = "integer"
    FLOAT = "float"
    BOOLEAN = "boolean"
    JSON = "json"
    SECRET = "secret"


class SettingGroup(str, enum.Enum):
    GENERAL = "general"
    WHATSAPP = "whatsapp"
    AI = "ai"
    NOTIFICATION = "notification"
    SECURITY = "security"
    INTEGRATION = "integration"
    BILLING = "billing"
    OTHER = "other"


class SystemSetting(Base, TimestampMixin, UUIDMixin):
    __tablename__ = "system_settings"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    key: Mapped[str] = mapped_column(String(255), unique=True, nullable=False, index=True)
    value: Mapped[str] = mapped_column(Text, nullable=True)
    setting_type: Mapped[SettingType] = mapped_column(SAEnum(SettingType), default=SettingType.STRING, nullable=False)
    group: Mapped[SettingGroup] = mapped_column(SAEnum(SettingGroup), default=SettingGroup.GENERAL, nullable=False)
    label: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    is_public: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    is_editable: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    __table_args__ = (
        Index("ix_system_settings_group_key", "group", "key"),
        Index("ix_system_settings_active_group", "is_active", "group"),
    )

    def __repr__(self) -> str:
        return f"<SystemSetting {self.key}>"
