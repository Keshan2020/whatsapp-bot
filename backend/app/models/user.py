from datetime import datetime, timezone
from typing import Optional
from sqlalchemy import String, Boolean, DateTime, Text, Integer
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.core.database import Base
from app.core.base_model import TimestampMixin, SoftDeleteMixin, UUIDMixin, user_roles


class User(Base, TimestampMixin, SoftDeleteMixin, UUIDMixin):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    email: Mapped[str] = mapped_column(String(255), unique=True, nullable=False, index=True)
    username: Mapped[str] = mapped_column(String(100), unique=True, nullable=False, index=True)
    full_name: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    hashed_password: Mapped[str] = mapped_column(String(255), nullable=False)
    phone: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    avatar_url: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    is_superuser: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    last_login: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    last_ip: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    last_active_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    locale: Mapped[str] = mapped_column(String(10), default="en", nullable=False)
    timezone: Mapped[str] = mapped_column(String(50), default="UTC", nullable=False)

    roles = relationship("Role", secondary=user_roles, back_populates="users", lazy="selectin")
    assigned_conversations = relationship("Conversation", back_populates="assigned_agent", foreign_keys="Conversation.assigned_to")
    notifications = relationship("Notification", back_populates="user", lazy="selectin")
    activity_logs = relationship("ActivityLog", back_populates="user", lazy="selectin")
    file_uploads = relationship("FileUpload", back_populates="uploaded_by_user", lazy="selectin")
    tickets_assigned = relationship("Ticket", back_populates="assigned_agent", foreign_keys="Ticket.assigned_to")
    broadcasts_created = relationship("Broadcast", back_populates="creator", foreign_keys="Broadcast.created_by")

    @property
    def is_admin(self) -> bool:
        return self.is_superuser or any(r.slug == "admin" for r in self.roles)

    def __repr__(self) -> str:
        return f"<User {self.username}>"
