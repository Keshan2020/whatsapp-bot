from datetime import datetime
from pydantic import BaseModel
from typing import Optional


class ContactBase(BaseModel):
    wa_id: str
    name: Optional[str] = None
    push_name: Optional[str] = None
    phone: Optional[str] = None
    email: Optional[str] = None
    tags: Optional[str] = None
    notes: Optional[str] = None


class ContactCreate(ContactBase):
    pass


class ContactUpdate(BaseModel):
    name: Optional[str] = None
    email: Optional[str] = None
    tags: Optional[str] = None
    notes: Optional[str] = None
    is_blocked: Optional[bool] = None


class ContactResponse(ContactBase):
    id: int
    profile_pic_url: Optional[str] = None
    is_blocked: bool
    total_messages: int
    last_message_at: Optional[datetime] = None
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class ContactListResponse(BaseModel):
    items: list[ContactResponse]
    total: int
    page: int
    per_page: int
