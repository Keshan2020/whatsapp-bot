from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.responses import StreamingResponse
from sqlalchemy.ext.asyncio import AsyncSession
from typing import Optional
from app.core.database import get_db
from app.core.deps import get_current_user
from app.services.ai_service import AIService
from app.services.context_memory import ContextMemory
from app.schemas.ai_settings import (
    ChatRequest, ChatResponse,
    MemoryRequest, MemoryResponse,
    FAQRequest, OllamaHealthResponse,
)
from app.models.user import User
from app.core.logging import logger

router = APIRouter(prefix="/ai", tags=["AI"])


@router.post("/chat", response_model=ChatResponse)
async def chat(
    req: ChatRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    service = AIService(db)
    reply = await service.generate_reply(
        message=req.message,
        conversation_id=req.conversation_id,
        contact_id=req.contact_id,
        stream=False,
    )
    return ChatResponse(reply=reply or "", sources=[])


@router.post("/chat/stream")
async def chat_stream(
    req: ChatRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    service = AIService(db)
    generator = await service.generate_reply(
        message=req.message,
        conversation_id=req.conversation_id,
        contact_id=req.contact_id,
        stream=True,
    )

    async def event_stream():
        async for chunk in generator:
            yield f"data: {chunk}\n\n"
        yield "data: [DONE]\n\n"

    return StreamingResponse(
        event_stream(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )


@router.post("/reply")
async def generate_reply(
    data: dict,
    db: AsyncSession = Depends(get_db),
):
    service = AIService(db)
    reply = await service.generate_reply(
        message=data.get("content", ""),
        conversation_id=data.get("conversation_id", data.get("chat_id", 0)),
        contact_id=data.get("contact_id", 0),
        stream=False,
    )
    return {"reply": reply}


@router.post("/faq", response_model=ChatResponse)
async def faq(
    req: FAQRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    service = AIService(db)
    reply = await service.generate_faq_reply(req.message, req.faq_items)
    return ChatResponse(reply=reply or "", sources=[])


@router.get("/health", response_model=OllamaHealthResponse)
async def ai_health(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    service = AIService(db)
    return await service.check_ollama_health()


@router.post("/memory/search", response_model=MemoryResponse)
async def search_memory(
    req: MemoryRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    ctx = ContextMemory(db)
    if req.query:
        memories = await ctx.search_memories(req.query, contact_id=req.contact_id)
    else:
        db_memories = await ctx.get_recent_memories(req.contact_id)
        memories = [
            {
                "id": m.id,
                "key": m.key,
                "content": m.content,
                "importance": m.importance,
                "memory_type": m.memory_type.value if hasattr(m.memory_type, 'value') else str(m.memory_type),
                "created_at": m.created_at.isoformat() if m.created_at else None,
            }
            for m in db_memories
        ]
    return MemoryResponse(memories=memories, count=len(memories))


@router.get("/memory/count")
async def memory_count(
    contact_id: Optional[int] = Query(None),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    ctx = ContextMemory(db)
    count = await ctx.get_memory_count(contact_id)
    return {"count": count, "contact_id": contact_id}


@router.post("/memory/store")
async def store_memory(
    data: dict,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    ctx = ContextMemory(db)
    success = await ctx.store_knowledge(
        contact_id=data.get("contact_id"),
        key=data.get("key", f"manual_{datetime.now(timezone.utc).timestamp()}"),
        content=data.get("content", ""),
    )
    return {"success": success}


@router.post("/memory/clear")
async def clear_memory(
    contact_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    ctx = ContextMemory(db)
    success = await ctx.clear_contact_memories(contact_id)
    return {"success": success}


@router.get("/models")
async def list_models(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    service = AIService(db)
    health = await service.check_ollama_health()
    return health


@router.get("/config/active")
async def get_active_config(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    service = AIService(db)
    config = await service.get_active_config()

    from app.schemas.ai_settings import AISettingResponse
    return AISettingResponse.model_validate(config)


from datetime import datetime, timezone
