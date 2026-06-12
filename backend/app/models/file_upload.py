from datetime import datetime, timezone
from typing import Optional
from sqlalchemy import String, Boolean, DateTime, Text, Integer, ForeignKey, Enum as SAEnum, Index
from sqlalchemy.orm import Mapped, mapped_column, relationship
import enum
from app.core.database import Base
from app.core.base_model import TimestampMixin, SoftDeleteMixin, UUIDMixin


class FileCategory(str, enum.Enum):
    AVATAR = "avatar"
    MEDIA = "media"
    DOCUMENT = "document"
    BROADCAST = "broadcast"
    TICKET_ATTACHMENT = "ticket_attachment"
    BACKUP = "backup"
    OTHER = "other"


class FileUpload(Base, TimestampMixin, SoftDeleteMixin, UUIDMixin):
    __tablename__ = "file_uploads"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    uploaded_by: Mapped[Optional[int]] = mapped_column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    filename: Mapped[str] = mapped_column(String(255), nullable=False)
    original_filename: Mapped[str] = mapped_column(String(255), nullable=False)
    file_path: Mapped[str] = mapped_column(String(500), nullable=False)
    file_size: Mapped[int] = mapped_column(Integer, nullable=False)
    mime_type: Mapped[str] = mapped_column(String(100), nullable=False)
    category: Mapped[FileCategory] = mapped_column(SAEnum(FileCategory), default=FileCategory.OTHER, nullable=False)
    storage_provider: Mapped[str] = mapped_column(String(50), default="local", nullable=False)
    storage_path: Mapped[str] = mapped_column(String(500), nullable=False)
    public_url: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    thumbnail_path: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    width: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    height: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    duration: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    md5_hash: Mapped[Optional[str]] = mapped_column(String(32), nullable=True)
    is_temp: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    expires_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)

    uploaded_by_user = relationship("User", back_populates="file_uploads")

    __table_args__ = (
        Index("ix_file_uploads_uploaded_by_category", "uploaded_by", "category"),
        Index("ix_file_uploads_md5", "md5_hash"),
    )

    def __repr__(self) -> str:
        return f"<FileUpload {self.original_filename}>"
