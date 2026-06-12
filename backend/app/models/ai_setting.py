from datetime import datetime, timezone
from typing import Optional
from sqlalchemy import String, Boolean, DateTime, Text, Integer, Float, Enum as SAEnum, Index
from sqlalchemy.orm import Mapped, mapped_column
import enum
from app.core.database import Base
from app.core.base_model import TimestampMixin, UUIDMixin


class AIProvider(str, enum.Enum):
    OLLAMA = "ollama"
    OPENAI = "openai"
    ANTHROPIC = "anthropic"
    GROQ = "groq"
    CUSTOM = "custom"


class AISetting(Base, TimestampMixin, UUIDMixin):
    __tablename__ = "ai_settings"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    name: Mapped[str] = mapped_column(String(255), default="Default AI Config", nullable=False)
    provider: Mapped[AIProvider] = mapped_column(SAEnum(AIProvider), default=AIProvider.OLLAMA, nullable=False)
    model_name: Mapped[str] = mapped_column(String(100), default="deepseek-r1:latest", nullable=False)
    api_key: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    api_base_url: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    system_prompt: Mapped[str] = mapped_column(Text, default="You are a helpful WhatsApp assistant. Be concise and friendly.", nullable=False)
    temperature: Mapped[float] = mapped_column(Float, default=0.7, nullable=False)
    max_tokens: Mapped[int] = mapped_column(Integer, default=512, nullable=False)
    top_p: Mapped[float] = mapped_column(Float, default=0.9, nullable=False)
    frequency_penalty: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    presence_penalty: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    context_memory_count: Mapped[int] = mapped_column(Integer, default=10, nullable=False)
    use_vector_memory: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    auto_reply_enabled: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    working_hours_only: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    working_hours_start: Mapped[str] = mapped_column(String(10), default="09:00", nullable=False)
    working_hours_end: Mapped[str] = mapped_column(String(10), default="18:00", nullable=False)
    timezone: Mapped[str] = mapped_column(String(50), default="UTC", nullable=False)
    language: Mapped[str] = mapped_column(String(10), default="en", nullable=False)
    max_message_length: Mapped[int] = mapped_column(Integer, default=4096, nullable=False)
    ignore_prefixes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    __table_args__ = (
        Index("ix_ai_settings_active", "is_active"),
    )

    def __repr__(self) -> str:
        return f"<AISetting {self.name}>"
