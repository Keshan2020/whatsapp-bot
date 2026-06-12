from datetime import datetime
from pydantic import BaseModel
from typing import Optional
from app.models.ticket import TicketStatus, TicketPriority


class TicketBase(BaseModel):
    contact_id: int
    title: str
    description: Optional[str] = None
    priority: TicketPriority = TicketPriority.MEDIUM
    category: Optional[str] = None


class TicketCreate(TicketBase):
    pass


class TicketUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    status: Optional[TicketStatus] = None
    priority: Optional[TicketPriority] = None
    category: Optional[str] = None
    assigned_to: Optional[int] = None


class TicketResponse(BaseModel):
    id: int
    contact_id: int
    assigned_to: Optional[int] = None
    title: str
    description: Optional[str] = None
    status: TicketStatus
    priority: TicketPriority
    category: Optional[str] = None
    created_at: datetime
    updated_at: datetime
    resolved_at: Optional[datetime] = None
    closed_at: Optional[datetime] = None
    contact_name: Optional[str] = None
    assigned_agent_name: Optional[str] = None

    class Config:
        from_attributes = True


class TicketListResponse(BaseModel):
    items: list[TicketResponse]
    total: int
    page: int
    per_page: int


class TicketMessageCreate(BaseModel):
    content: str
    is_internal: bool = False


class TicketMessageResponse(BaseModel):
    id: int
    ticket_id: int
    user_id: Optional[int] = None
    content: str
    is_internal: bool
    created_at: datetime
    author_name: Optional[str] = None

    class Config:
        from_attributes = True
