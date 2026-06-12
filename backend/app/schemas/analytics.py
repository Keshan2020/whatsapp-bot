from datetime import datetime
from pydantic import BaseModel
from typing import Optional


class DashboardStats(BaseModel):
    total_contacts: int
    active_conversations: int
    total_messages: int
    open_tickets: int
    total_broadcasts: int
    messages_today: int
    new_contacts_today: int
    active_agents: int
    total_users: int


class MessageAnalytics(BaseModel):
    date: str
    count: int


class ContactAnalytics(BaseModel):
    date: str
    count: int


class ChatAnalytics(BaseModel):
    date: str
    count: int


class AnalyticsResponse(BaseModel):
    messages_over_time: list[MessageAnalytics]
    contacts_over_time: list[ContactAnalytics]
    chats_over_time: list[ChatAnalytics]
    conversation_status: list[dict]
    message_type_distribution: list[dict]
    top_contacts: list[dict]
    ai_analytics: dict
    agent_performance: list[dict]
    messages_by_hour: list[dict]


class WhatsAppStatusResponse(BaseModel):
    connected: bool
    phone: Optional[str] = None
    qr_code: Optional[str] = None
    battery: Optional[int] = None
    plugged: Optional[bool] = None
    last_disconnected: Optional[datetime] = None
