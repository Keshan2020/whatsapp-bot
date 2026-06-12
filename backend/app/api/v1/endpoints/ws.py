import json
import asyncio
import time
from fastapi import APIRouter, WebSocket, WebSocketDisconnect, Query, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.database import get_db
from app.core.security import decode_token
from app.models.user import User
from app.services.ws_manager import manager, EventTypes
from app.core.logging import logger
from sqlalchemy import select

router = APIRouter(tags=["WebSocket"])


async def get_user_from_token(token: str, db: AsyncSession) -> User | None:
    payload = decode_token(token)
    if payload is None:
        return None
    user_id = payload.get("sub")
    if user_id is None:
        return None
    try:
        user_id_int = int(user_id)
    except (ValueError, TypeError):
        return None
    result = await db.execute(select(User).where(User.id == user_id_int, User.is_active == True))
    return result.scalar_one_or_none()


@router.websocket("/ws")
async def websocket_endpoint(
    ws: WebSocket,
    token: str = Query(...),
    db: AsyncSession = Depends(get_db),
):
    user = await get_user_from_token(token, db)
    if user is None:
        await ws.close(code=4001, reason="Unauthorized")
        return

    user_id = user.id
    await manager.connect(ws, user_id)

    heartbeat_task = None

    async def heartbeat_loop():
        while True:
            await asyncio.sleep(30)
            try:
                await ws.send_json({"type": "ping", "timestamp": time.time()})
            except Exception:
                break

    try:
        heartbeat_task = asyncio.create_task(heartbeat_loop())

        while True:
            raw = await ws.receive_text()
            try:
                data = json.loads(raw)
            except json.JSONDecodeError:
                await ws.send_json({"type": EventTypes.ERROR, "message": "Invalid JSON"})
                continue

            msg_type = data.get("type")

            if msg_type == "pong":
                manager.update_heartbeat(user_id)
                continue

            if msg_type == "typing":
                conversation_id = data.get("conversation_id")
                if conversation_id:
                    await manager.broadcast_to_conversation(
                        conversation_id,
                        {"type": EventTypes.TYPING, "user_id": user_id, "conversation_id": conversation_id},
                        exclude_user=user_id,
                    )
                continue

            if msg_type == "typing_stop":
                conversation_id = data.get("conversation_id")
                if conversation_id:
                    await manager.broadcast_to_conversation(
                        conversation_id,
                        {"type": EventTypes.TYPING_STOP, "user_id": user_id, "conversation_id": conversation_id},
                        exclude_user=user_id,
                    )
                continue

            if msg_type == "join_conversation":
                conversation_id = data.get("conversation_id")
                if conversation_id:
                    await manager.join_conversation(user_id, conversation_id)
                    await ws.send_json({"type": "joined", "conversation_id": conversation_id})
                continue

            if msg_type == "leave_conversation":
                conversation_id = data.get("conversation_id")
                if conversation_id:
                    await manager.leave_conversation(user_id, conversation_id)
                continue

            if msg_type == "mark_read":
                conversation_id = data.get("conversation_id")
                if conversation_id:
                    from app.services.whatsapp_service import WhatsAppService
                    wa = WhatsAppService(db)
                    await wa.mark_messages_read(conversation_id)
                    await manager.broadcast_to_conversation(
                        conversation_id,
                        {
                            "type": EventTypes.MESSAGE_READ,
                            "conversation_id": conversation_id,
                            "user_id": user_id,
                            "read_at": time.time(),
                        },
                        exclude_user=user_id,
                    )
                continue

            if msg_type == "get_online_users":
                online = manager.get_online_users()
                await ws.send_json({"type": "online_users", "users": online})
                continue

            await ws.send_json({"type": EventTypes.ERROR, "message": f"Unknown type: {msg_type}"})

    except WebSocketDisconnect:
        pass
    except Exception as e:
        logger.error(f"WS error user={user_id}: {e}")
    finally:
        if heartbeat_task:
            heartbeat_task.cancel()
        await manager.disconnect(ws)