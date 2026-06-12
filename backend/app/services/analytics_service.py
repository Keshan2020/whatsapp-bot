from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, case
from datetime import datetime, timedelta, timezone
from app.models.conversation import Conversation, Message, ConversationStatus, MessageDirection, MessageType
from app.models.contact import Contact
from app.models.ticket import Ticket, TicketStatus
from app.models.broadcast import Broadcast
from app.models.user import User
from app.models.activity_log import ActivityLog


class AnalyticsService:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def get_dashboard_stats(self) -> dict:
        now = datetime.now(timezone.utc)
        today_start = now.replace(hour=0, minute=0, second=0, microsecond=0)

        total_contacts = await self.db.scalar(select(func.count(Contact.id))) or 0
        active_convs = await self.db.scalar(
            select(func.count(Conversation.id)).where(Conversation.status == ConversationStatus.ACTIVE)
        ) or 0
        total_messages = await self.db.scalar(select(func.count(Message.id))) or 0
        open_tickets = await self.db.scalar(
            select(func.count(Ticket.id)).where(Ticket.status.in_([TicketStatus.OPEN, TicketStatus.IN_PROGRESS]))
        ) or 0
        total_broadcasts = await self.db.scalar(select(func.count(Broadcast.id))) or 0
        messages_today = await self.db.scalar(
            select(func.count(Message.id)).where(Message.created_at >= today_start)
        ) or 0
        new_contacts_today = await self.db.scalar(
            select(func.count(Contact.id)).where(Contact.created_at >= today_start)
        ) or 0
        active_agents = await self.db.scalar(
            select(func.count(User.id)).where(User.is_active == True, User.is_superuser == False)
        ) or 0
        total_users = await self.db.scalar(select(func.count(User.id))) or 0

        return {
            "total_contacts": total_contacts,
            "active_conversations": active_convs,
            "total_messages": total_messages,
            "open_tickets": open_tickets,
            "total_broadcasts": total_broadcasts,
            "messages_today": messages_today,
            "new_contacts_today": new_contacts_today,
            "active_agents": active_agents,
            "total_users": total_users,
        }

    async def get_messages_over_time(self, days: int = 30) -> list[dict]:
        since = datetime.now(timezone.utc) - timedelta(days=days)
        result = await self.db.execute(
            select(
                func.date(Message.created_at).label("date"),
                func.count(Message.id).label("count"),
            ).where(Message.created_at >= since)
            .group_by(func.date(Message.created_at))
            .order_by(func.date(Message.created_at))
        )
        return [{"date": str(row.date), "count": row.count} for row in result.fetchall()]

    async def get_contacts_over_time(self, days: int = 30) -> list[dict]:
        since = datetime.now(timezone.utc) - timedelta(days=days)
        result = await self.db.execute(
            select(
                func.date(Contact.created_at).label("date"),
                func.count(Contact.id).label("count"),
            ).where(Contact.created_at >= since)
            .group_by(func.date(Contact.created_at))
            .order_by(func.date(Contact.created_at))
        )
        return [{"date": str(row.date), "count": row.count} for row in result.fetchall()]

    async def get_conversations_over_time(self, days: int = 30) -> list[dict]:
        since = datetime.now(timezone.utc) - timedelta(days=days)
        result = await self.db.execute(
            select(
                func.date(Conversation.created_at).label("date"),
                func.count(Conversation.id).label("count"),
            ).where(Conversation.created_at >= since)
            .group_by(func.date(Conversation.created_at))
            .order_by(func.date(Conversation.created_at))
        )
        return [{"date": str(row.date), "count": row.count} for row in result.fetchall()]

    async def get_conversation_status_distribution(self) -> list[dict]:
        result = await self.db.execute(
            select(
                Conversation.status,
                func.count(Conversation.id).label("count"),
            ).group_by(Conversation.status)
        )
        return [
            {"status": row.status.value if hasattr(row.status, 'value') else str(row.status), "count": row.count}
            for row in result.fetchall()
        ]

    async def get_message_type_distribution(self) -> list[dict]:
        result = await self.db.execute(
            select(
                Message.message_type,
                func.count(Message.id).label("count"),
            ).group_by(Message.message_type)
        )
        return [
            {"type": row.message_type.value if hasattr(row.message_type, 'value') else str(row.message_type), "count": row.count}
            for row in result.fetchall()
        ]

    async def get_ai_analytics(self, days: int = 30) -> dict:
        since = datetime.now(timezone.utc) - timedelta(days=days)
        bot_msgs = await self.db.scalar(
            select(func.count(Message.id)).where(
                Message.is_from_bot == True,
                Message.created_at >= since,
            )
        ) or 0
        human_msgs = await self.db.scalar(
            select(func.count(Message.id)).where(
                Message.is_from_bot == False,
                Message.created_at >= since,
            )
        ) or 0
        ai_convs = await self.db.scalar(
            select(func.count(Conversation.id)).where(
                Conversation.is_bot_active == True,
            )
        ) or 0
        return {
            "bot_messages": bot_msgs,
            "human_messages": human_msgs,
            "ai_enabled_conversations": ai_convs,
            "bot_ratio": round(bot_msgs / (human_msgs + bot_msgs) * 100, 1) if (human_msgs + bot_msgs) > 0 else 0,
        }

    async def get_agent_performance(self, days: int = 30) -> list[dict]:
        since = datetime.now(timezone.utc) - timedelta(days=days)
        result = await self.db.execute(
            select(
                User.id,
                User.username,
                User.full_name,
                func.count(Message.id).label("message_count"),
                func.count(func.distinct(Message.conversation_id)).label("conversation_count"),
            )
            .select_from(Message)
            .join(User, Message.user_id == User.id, isouter=True)
            .where(
                Message.created_at >= since,
                Message.is_from_bot == False,
                Message.direction == MessageDirection.OUTBOUND,
                Message.user_id.isnot(None),
            )
            .group_by(User.id, User.username, User.full_name)
            .order_by(func.count(Message.id).desc())
            .limit(20)
        )
        return [
            {
                "user_id": row.id,
                "username": row.username,
                "full_name": row.full_name,
                "message_count": row.message_count,
                "conversation_count": row.conversation_count,
            }
            for row in result.fetchall()
        ]

    async def get_top_contacts(self, limit: int = 10) -> list[dict]:
        result = await self.db.execute(
            select(
                Contact.id,
                Contact.name,
                Contact.wa_id,
                Contact.total_messages,
            ).order_by(Contact.total_messages.desc()).limit(limit)
        )
        return [
            {"id": row.id, "name": row.name, "wa_id": row.wa_id, "total_messages": row.total_messages}
            for row in result.fetchall()
        ]

    async def get_messages_by_hour(self, days: int = 7) -> list[dict]:
        since = datetime.now(timezone.utc) - timedelta(days=days)
        result = await self.db.execute(
            select(
                func.extract('hour', Message.created_at).label("hour"),
                func.count(Message.id).label("count"),
            ).where(Message.created_at >= since)
            .group_by(func.extract('hour', Message.created_at))
            .order_by(func.extract('hour', Message.created_at))
        )
        return [{"hour": int(row.hour), "count": row.count} for row in result.fetchall()]

    async def get_full_analytics(self, days: int = 30) -> dict:
        import asyncio
        tasks = [
            self.get_messages_over_time(days),
            self.get_contacts_over_time(days),
            self.get_conversations_over_time(days),
            self.get_conversation_status_distribution(),
            self.get_message_type_distribution(),
            self.get_top_contacts(),
            self.get_ai_analytics(days),
            self.get_agent_performance(days),
            self.get_messages_by_hour(min(days, 7)),
        ]
        results = await asyncio.gather(*tasks)
        return {
            "messages_over_time": results[0],
            "contacts_over_time": results[1],
            "conversations_over_time": results[2],
            "conversation_status": results[3],
            "message_type_distribution": results[4],
            "top_contacts": results[5],
            "ai_analytics": results[6],
            "agent_performance": results[7],
            "messages_by_hour": results[8],
        }