from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.database import get_db
from app.core.deps import get_current_user
from app.services.broadcast_service import BroadcastService
from app.schemas.broadcast import (
    BroadcastResponse, BroadcastListResponse, BroadcastCreate, BroadcastUpdate,
)
from app.models.user import User

router = APIRouter(prefix="/broadcasts", tags=["Broadcasts"])


@router.get("/", response_model=BroadcastListResponse)
async def list_broadcasts(
    skip: int = 0,
    limit: int = 50,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    service = BroadcastService(db)
    broadcasts, total = await service.list_broadcasts(skip, limit)
    return {
        "items": broadcasts,
        "total": total,
        "page": skip // limit + 1,
        "per_page": limit,
    }


@router.post("/", response_model=BroadcastResponse, status_code=status.HTTP_201_CREATED)
async def create_broadcast(
    data: BroadcastCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    service = BroadcastService(db)
    broadcast = await service.create_broadcast(data, current_user.id)
    return {
        "id": broadcast.id,
        "created_by": broadcast.created_by,
        "title": broadcast.title,
        "content": broadcast.content,
        "media_url": broadcast.media_url,
        "media_type": broadcast.media_type,
        "status": broadcast.status,
        "scheduled_at": broadcast.scheduled_at,
        "sent_count": broadcast.sent_count,
        "failed_count": broadcast.failed_count,
        "total_recipients": broadcast.total_recipients,
        "filter_tags": broadcast.filter_tags,
        "created_at": broadcast.created_at,
        "updated_at": broadcast.updated_at,
        "sent_at": broadcast.sent_at,
    }


@router.get("/{broadcast_id}", response_model=BroadcastResponse)
async def get_broadcast(
    broadcast_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    service = BroadcastService(db)
    broadcast = await service.get_broadcast(broadcast_id)
    if not broadcast:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Broadcast not found")
    return {
        "id": broadcast.id,
        "created_by": broadcast.created_by,
        "title": broadcast.title,
        "content": broadcast.content,
        "media_url": broadcast.media_url,
        "media_type": broadcast.media_type,
        "status": broadcast.status,
        "scheduled_at": broadcast.scheduled_at,
        "sent_count": broadcast.sent_count,
        "failed_count": broadcast.failed_count,
        "total_recipients": broadcast.total_recipients,
        "filter_tags": broadcast.filter_tags,
        "created_at": broadcast.created_at,
        "updated_at": broadcast.updated_at,
        "sent_at": broadcast.sent_at,
    }


@router.put("/{broadcast_id}", response_model=BroadcastResponse)
async def update_broadcast(
    broadcast_id: int,
    data: BroadcastUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    service = BroadcastService(db)
    broadcast = await service.update_broadcast(broadcast_id, data)
    if not broadcast:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Broadcast not found")
    return {
        "id": broadcast.id,
        "created_by": broadcast.created_by,
        "title": broadcast.title,
        "content": broadcast.content,
        "media_url": broadcast.media_url,
        "media_type": broadcast.media_type,
        "status": broadcast.status,
        "scheduled_at": broadcast.scheduled_at,
        "sent_count": broadcast.sent_count,
        "failed_count": broadcast.failed_count,
        "total_recipients": broadcast.total_recipients,
        "filter_tags": broadcast.filter_tags,
        "created_at": broadcast.created_at,
        "updated_at": broadcast.updated_at,
        "sent_at": broadcast.sent_at,
    }


@router.post("/{broadcast_id}/send")
async def send_broadcast(
    broadcast_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    service = BroadcastService(db)
    result = await service.send_broadcast(broadcast_id)
    return result


@router.delete("/{broadcast_id}")
async def delete_broadcast(
    broadcast_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    service = BroadcastService(db)
    deleted = await service.delete_broadcast(broadcast_id)
    if not deleted:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Broadcast not found")
    return {"message": "Broadcast deleted"}
