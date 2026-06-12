from datetime import datetime, timezone
from typing import Optional
from sqlalchemy import String, Boolean, DateTime, Text, Integer, Float, ForeignKey, Enum as SAEnum, Index
from sqlalchemy.orm import Mapped, mapped_column, relationship
import enum
from app.core.database import Base
from app.core.base_model import TimestampMixin, UUIDMixin


class MemoryType(str, enum.Enum):
    SHORT_TERM = "short_term"
    LONG_TERM = "long_term"
    VECTOR = "vector"
    SUMMARY = "summary"


class MemorySource(str, enum.Enum):
    CONVERSATION = "conversation"
    MANUAL = "manual"
    INFERENCE = "inference"
    EXTERNAL = "external"


class ChatbotMemory(Base, TimestampMixin, UUIDMixin):
    __tablename__ = "chatbot_memories"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    contact_id: Mapped[Optional[int]] = mapped_column(Integer, ForeignKey("contacts.id", ondelete="CASCADE"), nullable=True, index=True)
    conversation_id: Mapped[Optional[int]] = mapped_column(Integer, ForeignKey("conversations.id", ondelete="CASCADE"), nullable=True, index=True)
    memory_type: Mapped[MemoryType] = mapped_column(SAEnum(MemoryType), default=MemoryType.SHORT_TERM, nullable=False)
    source: Mapped[MemorySource] = mapped_column(SAEnum(MemorySource), default=MemorySource.CONVERSATION, nullable=False)
    key: Mapped[str] = mapped_column(String(255), nullable=False, index=True)
    content: Mapped[str] = mapped_column(Text, nullable=False)
    embedding: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    importance: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    decay_factor: Mapped[float] = mapped_column(Float, default=1.0, nullable=False)
    last_accessed_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    access_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    expires_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)

    contact = relationship("Contact")
    conversation = relationship("Conversation")

    __table_args__ = (
        Index("ix_chatbot_memory_contact_type", "contact_id", "memory_type"),
        Index("ix_chatbot_memory_conversation_type", "conversation_id", "memory_type"),
        Index("ix_chatbot_memory_key_contact", "key", "contact_id"),
    )

    def __repr__(self) -> str:
        return f"<ChatbotMemory {self.key}>"
