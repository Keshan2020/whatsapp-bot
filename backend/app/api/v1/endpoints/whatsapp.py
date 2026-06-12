from fastapi import APIRouter, Depends, HTTPException, WebSocket, WebSocketDisconnect
from sqlalchemy.ext.asyncio import AsyncSession
from typing import Optional
from app.core.database import get_db
from app.core.deps import get_current_user
from app.services.whatsapp_service import WhatsAppService
from app.services.ai_service import AIService
from app.services.chat_service import ChatService
from app.models.conversation import Message, Conversation, MessageDirection, MessageType
from app.models.user import User
from app.core.logging import logger
from sqlalchemy import select


router = APIRouter(prefix="/whatsapp", tags=["WhatsApp"])


@router.get("/status")
async def get_status(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    service = WhatsAppService(db)
    return await service.get_status()


@router.get("/qr")
async def get_qr_code(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    service = WhatsAppService(db)
    return await service.get_qr_code()


@router.post("/send")
async def send_message(
    wa_id: str,
    content: str,
    message_type: str = "text",
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    service = WhatsAppService(db)
    result = await service.send_message(wa_id, content, message_type)
    if result.get("error"):
        raise HTTPException(status_code=502, detail=result["error"])
    return result


@router.post("/send-media")
async def send_media(
    wa_id: str,
    media_url: str,
    media_type: str,
    caption: Optional[str] = None,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    service = WhatsAppService(db)
    result = await service.send_media(wa_id, media_url, media_type, caption)
    if result.get("error"):
        raise HTTPException(status_code=502, detail=result["error"])
    return result


@router.post("/logout")
async def logout(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    service = WhatsAppService(db)
    return await service.logout()


@router.post("/register")
async def whatsapp_register(data: dict, db: AsyncSession = Depends(get_db)):
    service = WhatsAppService(db)
    return await service.register_connection(data)


@router.post("/webhook")
async def whatsapp_webhook(
    data: dict,
    db: AsyncSession = Depends(get_db),
):
    service = WhatsAppService(db)
    ai_service = AIService(db)
    chat_service = ChatService(db)
    result = await service.process_incoming_message(data)
    if result.get("status") == "processed":
        conv = await chat_service.get_conversation(result["conversation_id"])
        if conv and conv.is_bot_active:
            reply = await ai_service.generate_reply(
                result["message"],
                result["conversation_id"],
                result["contact_id"],
            )
            if reply:
                bot_msg = Message(
                    conversation_id=result["conversation_id"],
                    direction=MessageDirection.OUTBOUND,
                    message_type=MessageType.TEXT,
                    content=reply,
                    is_from_bot=True,
                )
                wa_service = WhatsAppService(db)
                await wa_service.send_message(data.get("wa_id"), reply)
                db.add(bot_msg)
                await db.commit()
                await ai_service.store_memory(result["message"], reply, result["contact_id"], result["conversation_id"])
    return {"status": "ok"}


@router.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket):
    await websocket.accept()
    try:
        while True:
            data = await websocket.receive_json()
            logger.info(f"WebSocket received: {data}")
            await websocket.send_json({"status": "received", "data": data})
    except WebSocketDisconnect:
        logger.info("WebSocket disconnected")
    except Exception as e:
        logger.error(f"WebSocket error: {e}")