import httpx
from typing import Optional
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from datetime import datetime, timezone
from app.core.config import settings
from app.core.logging import logger
from app.models.contact import Contact
from app.models.conversation import Conversation, Message, ConversationStatus, MessageDirection, MessageType
from app.models.notification import Notification, NotificationType
from app.services.ws_manager import manager, EventTypes


class WhatsAppService:
    def __init__(self, db: AsyncSession):
        self.db = db
        self.bridge_url = settings.WHATSAPP_BRIDGE_URL

    async def _make_request(self, method: str, endpoint: str, data: dict = None) -> dict:
        url = f"{self.bridge_url}{endpoint}"
        async with httpx.AsyncClient(timeout=30.0) as client:
            try:
                if method == "GET":
                    response = await client.get(url)
                elif method == "POST":
                    response = await client.post(url, json=data)
                elif method == "DELETE":
                    response = await client.delete(url)
                else:
                    raise ValueError(f"Unsupported method: {method}")
                response.raise_for_status()
                return response.json()
            except httpx.HTTPError as e:
                logger.error(f"WhatsApp bridge request failed: {e}")
                return {"error": str(e), "success": False}

    async def get_status(self) -> dict:
        raw = await self._make_request("GET", "/status")
        return self._normalize_status(raw)

    async def get_qr_code(self) -> dict:
        raw = await self._make_request("GET", "/qr")
        return self._normalize_qr(raw)

    def _normalize_status(self, raw: dict) -> dict:
        if "error" in raw:
            return raw
        return {
            "status": "connected" if raw.get("connected") else "disconnected",
            "qr_code": raw.get("qrCode"),
            "phone": raw.get("phone"),
            "connected": raw.get("connected", False),
            "reconnect_attempts": raw.get("reconnectAttempts", 0),
            "last_connected_at": raw.get("lastConnectedAt"),
            "last_disconnected_at": raw.get("lastDisconnectedAt"),
            "uptime": raw.get("uptime", 0),
            "ws_clients": raw.get("wsClients", 0),
        }

    def _normalize_qr(self, raw: dict) -> dict:
        if "error" in raw:
            return raw
        return {
            "qr_code": raw.get("qrCode"),
            "message": raw.get("message"),
            "phone": raw.get("phone"),
        }

    async def register_connection(self, data: dict) -> dict:
        logger.info(f"WhatsApp bridge registered: phone={data.get('phone')}")
        return {"status": "registered"}

    async def send_message(self, wa_id: str, content: str, message_type: str = "text") -> dict:
        return await self._make_request("POST", "/send", {
            "wa_id": wa_id,
            "content": content,
            "type": message_type,
        })

    async def send_media(self, wa_id: str, media_url: str, media_type: str, caption: str = None) -> dict:
        return await self._make_request("POST", "/send-media", {
            "wa_id": wa_id,
            "media_url": media_url,
            "media_type": media_type,
            "caption": caption,
        })

    async def logout(self) -> dict:
        return await self._make_request("POST", "/logout")

    async def process_incoming_message(self, data: dict) -> dict:
        wa_id = data.get("wa_id")
        message_content = data.get("content", "")
        message_type_str = data.get("type", "text")
        media_url = data.get("media_url")
        media_mime = data.get("mime_type")
        wa_message_id = data.get("message_id")
        push_name = data.get("push_name", "")
        from_me = data.get("from_me", False)

        if from_me:
            return {"status": "ignored", "reason": "from_me"}

        contact = await self._get_or_create_contact(wa_id, push_name)
        conv = await self._get_or_create_conversation(contact.id)

        msg_type_map = {
            "text": MessageType.TEXT,
            "image": MessageType.IMAGE,
            "video": MessageType.VIDEO,
            "audio": MessageType.AUDIO,
            "voice": MessageType.VOICE,
            "document": MessageType.DOCUMENT,
            "sticker": MessageType.STICKER,
            "location": MessageType.LOCATION,
            "contact": MessageType.CONTACT,
        }
        msg_type = msg_type_map.get(message_type_str, MessageType.TEXT)

        message = Message(
            conversation_id=conv.id,
            direction=MessageDirection.INBOUND,
            message_type=msg_type,
            content=message_content,
            media_url=media_url,
            media_mime_type=media_mime,
            whatsapp_message_id=wa_message_id,
        )
        self.db.add(message)
        conv.updated_at = datetime.now(timezone.utc)
        contact.last_message_at = datetime.now(timezone.utc)
        contact.total_messages += 1
        await self.db.commit()
        await self.db.refresh(message)
        conv.last_message_preview = message_content[:255]
        conv.last_message_at = datetime.now(timezone.utc)
        conv.unread_count += 1
        await self.db.commit()

        await manager.broadcast({
            "type": EventTypes.NEW_MESSAGE,
            "message": {
                "id": message.id,
                "conversation_id": conv.id,
                "direction": message.direction.value,
                "message_type": message.message_type.value,
                "content": message.content,
                "media_url": message.media_url,
                "is_read": message.is_read,
                "created_at": message.created_at.isoformat() if message.created_at else None,
            },
            "conversation": {
                "id": conv.id,
                "last_message": message_content,
                "last_message_at": conv.last_message_at.isoformat() if conv.last_message_at else None,
                "unread_count": conv.unread_count,
            },
        })

        return {
            "status": "processed",
            "conversation_id": conv.id,
            "contact_id": contact.id,
            "message_id": message.id,
            "message": message_content,
        }

    async def _get_or_create_contact(self, wa_id: str, push_name: str = "") -> Contact:
        result = await self.db.execute(select(Contact).where(Contact.wa_id == wa_id))
        contact = result.scalar_one_or_none()
        if not contact:
            contact = Contact(
                wa_id=wa_id,
                name=push_name or wa_id,
                push_name=push_name,
            )
            self.db.add(contact)
            await self.db.commit()
            await self.db.refresh(contact)
        return contact

    async def _get_or_create_conversation(self, contact_id: int) -> Conversation:
        result = await self.db.execute(
            select(Conversation).where(
                Conversation.contact_id == contact_id,
                Conversation.status != ConversationStatus.CLOSED,
            )
        )
        conv = result.scalar_one_or_none()
        if not conv:
            conv = Conversation(
                contact_id=contact_id,
                status=ConversationStatus.ACTIVE,
            )
            self.db.add(conv)
            await self.db.commit()
            await self.db.refresh(conv)
        return conv

    async def get_contacts(self, skip: int = 0, limit: int = 50, search: str = None) -> tuple[list[Contact], int]:
        query = select(Contact)
        count_query = select(func.count(Contact.id))
        if search:
            search_filter = (Contact.name.ilike(f"%{search}%")) | (Contact.wa_id.ilike(f"%{search}%"))
            query = query.where(search_filter)
            count_query = count_query.where(search_filter)
        total = await self.db.scalar(count_query)
        result = await self.db.execute(query.offset(skip).limit(limit).order_by(Contact.updated_at.desc()))
        contacts = result.scalars().all()
        return list(contacts), total or 0

    async def get_conversations(self, skip: int = 0, limit: int = 50, status: str = None) -> tuple[list[dict], int]:
        query = select(Conversation)
        count_query = select(func.count(Conversation.id))
        if status:
            status_enum = ConversationStatus(status)
            query = query.where(Conversation.status == status_enum)
            count_query = count_query.where(Conversation.status == status_enum)
        total = await self.db.scalar(count_query)
        result = await self.db.execute(
            query.offset(skip).limit(limit).order_by(Conversation.updated_at.desc())
        )
        convs = result.scalars().all()
        conv_list = []
        for conv in convs:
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
            conv_list.append({
                "id": conv.id,
                "contact_id": conv.contact_id,
                "assigned_to": conv.assigned_to,
                "status": conv.status.value if conv.status else None,
                "is_bot_active": conv.is_bot_active,
                "created_at": conv.created_at,
                "updated_at": conv.updated_at,
                "last_message": last_msg.content if last_msg else None,
                "last_message_at": last_msg.created_at if last_msg else None,
                "unread_count": unread,
                "contact_name": contact.name if contact else None,
                "contact_wa_id": contact.wa_id if contact else None,
            })
        return conv_list, total or 0

    async def get_messages(self, conversation_id: int, skip: int = 0, limit: int = 50) -> tuple[list[Message], int]:
        count_query = select(func.count(Message.id)).where(Message.conversation_id == conversation_id)
        total = await self.db.scalar(count_query)
        result = await self.db.execute(
            select(Message).where(Message.conversation_id == conversation_id)
            .offset(skip).limit(limit).order_by(Message.created_at.asc())
        )
        messages = result.scalars().all()
        return list(messages), total or 0

    async def mark_messages_read(self, conversation_id: int) -> None:
        await self.db.execute(
            Message.__table__.update().where(
                Message.conversation_id == conversation_id,
                Message.is_read == False,
                Message.direction == MessageDirection.INBOUND,
            ).values(is_read=True)
        )
        await self.db.commit()