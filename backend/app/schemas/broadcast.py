from datetime import datetime
from pydantic import BaseModel
from typing import Optional
from app.models.broadcast import BroadcastStatus


class BroadcastCreate(BaseModel):
    title: str
    content: str
    media_url: Optional[str] = None
    media_type: Optional[str] = None
    scheduled_at: Optional[datetime] = None
    filter_tags: Optional[str] = None


class BroadcastUpdate(BaseModel):
    title: Optional[str] = None
    content: Optional[str] = None
    media_url: Optional[str] = None
    status: Optional[BroadcastStatus] = None
    scheduled_at: Optional[datetime] = None


class BroadcastResponse(BaseModel):
    id: int
    created_by: int
    title: str
    content: str
    media_url: Optional[str] = None
    media_type: Optional[str] = None
    status: BroadcastStatus
    scheduled_at: Optional[datetime] = None
    sent_count: int
    failed_count: int
    total_recipients: int
    filter_tags: Optional[str] = None
    created_at: datetime
    updated_at: datetime
    sent_at: Optional[datetime] = None
    creator_name: Optional[str] = None

    class Config:
        from_attributes = True


class BroadcastListResponse(BaseModel):
    items: list[BroadcastResponse]
    total: int
    page: int
    per_page: int
