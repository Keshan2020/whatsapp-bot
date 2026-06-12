from datetime import datetime
from pydantic import BaseModel
from typing import Optional
from enum import Enum


class ConversationStatusEnum(str, Enum):
    ACTIVE = "active"
    PENDING = "pending"
    CLOSED = "closed"


class ConversationResponse(BaseModel):
    id: int
    contact_id: int
    assigned_to: Optional[int] = None
    status: str
    is_bot_active: bool
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None
    closed_at: Optional[datetime] = None
    last_message: Optional[str] = None
    last_message_at: Optional[datetime] = None
    unread_count: int = 0
    contact_name: Optional[str] = None
    contact_wa_id: Optional[str] = None

    class Config:
        from_attributes = True


class ConversationListResponse(BaseModel):
    items: list[ConversationResponse]
    total: int
    page: int
    per_page: int


class MessageSend(BaseModel):
    content: Optional[str] = None
    message_type: str = "text"


class MessageResponse(BaseModel):
    id: int
    conversation_id: int
    direction: str
    message_type: str
    content: Optional[str] = None
    media_url: Optional[str] = None
    media_mime_type: Optional[str] = None
    is_read: bool
    created_at: datetime

    class Config:
        from_attributes = True


class MessageListResponse(BaseModel):
    items: list[MessageResponse]
    total: int
    page: int
    per_page: int