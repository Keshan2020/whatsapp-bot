from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.database import get_db
from app.core.deps import get_current_user
from app.services.whatsapp_service import WhatsAppService
from app.services.chat_service import ChatService
from app.services.ai_service import AIService
from app.models.conversation import Conversation, Message, ConversationStatus, MessageDirection, MessageType
from app.models.contact import Contact
from app.models.user import User
from sqlalchemy import select


router = APIRouter(prefix="/chats", tags=["Chats"])


@router.get("/", response_model=dict)
async def list_chats(
    skip: int = 0,
    limit: int = 50,
    status: str = None,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    service = WhatsAppService(db)
    chats, total = await service.get_conversations(skip, limit, status)
    return {
        "items": chats,
        "total": total,
        "page": skip // limit + 1,
        "per_page": limit,
    }


@router.get("/search")
async def search_chats(
    q: str,
    skip: int = 0,
    limit: int = 50,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    service = ChatService(db)
    chats, total = await service.search(q, skip, limit)
    return {"items": chats, "total": total}


@router.get("/{conversation_id}", response_model=dict)
async def get_chat(
    conversation_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(select(Conversation).where(Conversation.id == conversation_id))
    conv = result.scalar_one_or_none()
    if not conv:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Conversation not found")
    contact = conv.contact
    return {
        "id": conv.id,
        "contact_id": conv.contact_id,
        "assigned_to": conv.assigned_to,
        "status": conv.status.value if conv.status else None,
        "is_bot_active": conv.is_bot_active,
        "created_at": conv.created_at,
        "updated_at": conv.updated_at,
        "closed_at": conv.closed_at,
        "contact_name": contact.name if contact else None,
        "contact_wa_id": contact.wa_id if contact else None,
    }


@router.get("/{conversation_id}/messages", response_model=dict)
async def get_messages(
    conversation_id: int,
    skip: int = 0,
    limit: int = 50,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    service = WhatsAppService(db)
    messages, total = await service.get_messages(conversation_id, skip, limit)
    return {
        "items": [
            {
                "id": m.id,
                "conversation_id": m.conversation_id,
                "direction": m.direction.value if m.direction else None,
                "message_type": m.message_type.value if m.message_type else None,
                "content": m.content,
                "media_url": m.media_url,
                "is_read": m.is_read,
                "created_at": m.created_at,
            }
            for m in messages
        ],
        "total": total,
        "page": skip // limit + 1,
        "per_page": limit,
    }


@router.post("/{conversation_id}/send")
async def send_message(
    conversation_id: int,
    data: dict,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(select(Conversation).where(Conversation.id == conversation_id))
    conv = result.scalar_one_or_none()
    if not conv:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Conversation not found")

    contact_result = await db.execute(select(Contact).where(Contact.id == conv.contact_id))
    contact = contact_result.scalar_one_or_none()
    if not contact:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Contact not found")

    msg = Message(
        conversation_id=conversation_id,
        direction=MessageDirection.OUTBOUND,
        message_type=MessageType.TEXT,
        content=data.get("content", ""),
    )
    db.add(msg)
    await db.commit()
    await db.refresh(msg)

    wa_service = WhatsAppService(db)
    wa_result = await wa_service.send_message(contact.wa_id, data.get("content", ""))
    if wa_result.get("error"):
        raise HTTPException(status_code=502, detail="Failed to send WhatsApp message")

    return {
        "id": msg.id,
        "conversation_id": msg.conversation_id,
        "direction": msg.direction.value,
        "message_type": msg.message_type.value,
        "content": msg.content,
        "is_read": msg.is_read,
        "created_at": msg.created_at,
    }


@router.post("/{conversation_id}/ai-reply")
async def generate_ai_reply(
    conversation_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(select(Conversation).where(Conversation.id == conversation_id))
    conv = result.scalar_one_or_none()
    if not conv:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Conversation not found")

    last_msg_result = await db.execute(
        select(Message).where(Message.conversation_id == conversation_id)
        .order_by(Message.created_at.desc()).limit(1)
    )
    last_msg = last_msg_result.scalar_one_or_none()
    if not last_msg or last_msg.direction == MessageDirection.OUTBOUND:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="No user message to reply to")

    ai_service = AIService(db)
    reply = await ai_service.generate_reply(last_msg.content or "", conversation_id, conv.contact_id)

    bot_msg = Message(
        conversation_id=conversation_id,
        direction=MessageDirection.OUTBOUND,
        message_type=MessageType.TEXT,
        content=reply,
        is_from_bot=True,
    )
    db.add(bot_msg)
    await db.commit()
    await db.refresh(bot_msg)

    contact_result = await db.execute(select(Contact).where(Contact.id == conv.contact_id))
    contact = contact_result.scalar_one_or_none()
    if contact:
        wa_service = WhatsAppService(db)
        await wa_service.send_message(contact.wa_id, reply)

    return {
        "id": bot_msg.id,
        "conversation_id": bot_msg.conversation_id,
        "direction": bot_msg.direction.value,
        "message_type": bot_msg.message_type.value,
        "content": bot_msg.content,
        "is_read": bot_msg.is_read,
        "created_at": bot_msg.created_at,
    }


@router.post("/{conversation_id}/toggle-bot")
async def toggle_bot(
    conversation_id: int,
    active: bool = True,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    service = ChatService(db)
    conv = await service.toggle_ai(conversation_id, active)
    if not conv:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Conversation not found")
    return {"is_bot_active": conv.is_bot_active}


@router.post("/{conversation_id}/close")
async def close_chat(
    conversation_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    service = ChatService(db)
    conv = await service.update_status(conversation_id, ConversationStatus.CLOSED)
    if not conv:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Conversation not found")
    return {"status": conv.status.value if conv.status else None}


@router.post("/{conversation_id}/read")
async def mark_as_read(
    conversation_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    service = WhatsAppService(db)
    await service.mark_messages_read(conversation_id)
    return {"status": "ok"}