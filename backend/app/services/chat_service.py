from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, or_
from app.models.conversation import Conversation, Message, ConversationStatus, MessageDirection
from app.models.contact import Contact
from app.services.ws_manager import manager, EventTypes


class ChatService:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def get_conversation(self, conversation_id: int) -> Conversation | None:
        result = await self.db.execute(select(Conversation).where(Conversation.id == conversation_id))
        return result.scalar_one_or_none()

    async def get_or_create_conversation(self, contact_id: int) -> Conversation:
        result = await self.db.execute(
            select(Conversation).where(
                Conversation.contact_id == contact_id,
                Conversation.status != ConversationStatus.CLOSED,
            )
        )
        conv = result.scalar_one_or_none()
        if not conv:
            conv = Conversation(contact_id=contact_id, status=ConversationStatus.ACTIVE)
            self.db.add(conv)
            await self.db.commit()
            await self.db.refresh(conv)
        return conv

    async def update_status(self, conversation_id: int, status: ConversationStatus) -> Conversation | None:
        result = await self.db.execute(select(Conversation).where(Conversation.id == conversation_id))
        conv = result.scalar_one_or_none()
        if conv:
            conv.status = status
            if status == ConversationStatus.CLOSED:
                from datetime import datetime, timezone
                conv.closed_at = datetime.now(timezone.utc)
            await self.db.commit()
            await self.db.refresh(conv)
            await manager.broadcast({
                "type": EventTypes.CONVERSATION_UPDATE,
                "conversation": {"id": conv.id, "status": conv.status.value if conv.status else None, "closed_at": conv.closed_at.isoformat() if conv.closed_at else None},
            })
        return conv

    async def toggle_ai(self, conversation_id: int, active: bool) -> Conversation | None:
        result = await self.db.execute(select(Conversation).where(Conversation.id == conversation_id))
        conv = result.scalar_one_or_none()
        if conv:
            conv.is_bot_active = active
            await self.db.commit()
            await self.db.refresh(conv)
            await manager.broadcast({
                "type": EventTypes.CONVERSATION_UPDATE,
                "conversation": {"id": conv.id, "is_bot_active": conv.is_bot_active},
            })
        return conv

    async def assign_agent(self, conversation_id: int, user_id: int) -> Conversation | None:
        result = await self.db.execute(select(Conversation).where(Conversation.id == conversation_id))
        conv = result.scalar_one_or_none()
        if conv:
            conv.assigned_to = user_id
            await self.db.commit()
            await self.db.refresh(conv)
            await manager.broadcast({
                "type": EventTypes.CONVERSATION_UPDATE,
                "conversation": {"id": conv.id, "assigned_to": conv.assigned_to},
            })
        return conv

    async def search(self, query: str, skip: int = 0, limit: int = 50) -> tuple[list[dict], int]:
        search_filter = or_(
            Contact.name.ilike(f"%{query}%"),
            Contact.wa_id.ilike(f"%{query}%"),
            Message.content.ilike(f"%{query}%"),
        )
        count_query = select(func.count(Conversation.id)).select_from(Conversation).join(
            Contact, Conversation.contact_id == Contact.id
        ).outerjoin(Message, Message.conversation_id == Conversation.id).where(search_filter)
        total = await self.db.scalar(count_query)

        conv_ids_query = select(Conversation.id).join(
            Contact, Conversation.contact_id == Contact.id
        ).outerjoin(Message, Message.conversation_id == Conversation.id).where(
            search_filter
        ).distinct().offset(skip).limit(limit)
        chat_ids_result = await self.db.execute(conv_ids_query)
        conv_ids = [row[0] for row in chat_ids_result.fetchall()]

        chats = []
        for cid in conv_ids:
            result = await self.db.execute(select(Conversation).where(Conversation.id == cid))
            conv = result.scalar_one_or_none()
            if conv:
                contact = conv.contact
                last_msg_result = await self.db.execute(
                    select(Message).where(Message.conversation_id == conv.id)
                    .order_by(Message.created_at.desc()).limit(1)
                )
                last_msg = last_msg_result.scalar_one_or_none()
                unread_result = await self.db.execute(
                    select(func.count(Message.id)).where(
                        Message.conversation_id == conv.id,
                        Message.is_read == False,
                        Message.direction == MessageDirection.INBOUND,
                    )
                )
                unread = unread_result.scalar() or 0
                chats.append({
                    "id": conv.id,
                    "contact_id": conv.contact_id,
                    "assigned_to": conv.assigned_to,
                    "status": conv.status.value if conv.status else None,
                    "is_bot_active": conv.is_bot_active,
                    "updated_at": conv.updated_at,
                    "closed_at": conv.closed_at,
                    "last_message": last_msg.content if last_msg else None,
                    "last_message_at": last_msg.created_at if last_msg else None,
                    "unread_count": unread,
                    "contact_name": contact.name if contact else None,
                    "contact_wa_id": contact.wa_id if contact else None,
                })
        return chats, total or 0