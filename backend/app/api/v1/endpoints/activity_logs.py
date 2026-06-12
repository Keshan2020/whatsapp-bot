from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.ext.asyncio import AsyncSession
from typing import Optional
from app.core.database import get_db
from app.core.deps import get_current_active_superuser
from app.services.activity_log_service import ActivityLogService
from app.models.user import User

router = APIRouter(prefix="/activity-logs", tags=["Activity Logs"])


@router.get("/")
async def get_activity_logs(
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=200),
    user_id: Optional[int] = None,
    action: Optional[str] = None,
    entity_type: Optional[str] = None,
    severity: Optional[str] = None,
    search: Optional[str] = None,
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_superuser),
):
    service = ActivityLogService(db)
    logs, total = await service.get_logs(
        skip=skip, limit=limit, user_id=user_id, action=action,
        entity_type=entity_type, severity=severity, search=search,
        start_date=start_date, end_date=end_date,
    )

    def serialize_log(log):
        return {
            "id": log.id,
            "user_id": log.user_id,
            "user": {"id": log.user.id, "username": log.user.username, "full_name": log.user.full_name}
            if log.user else None,
            "action": log.action.value if hasattr(log.action, 'value') else str(log.action),
            "entity_type": log.entity_type.value if hasattr(log.entity_type, 'value') else str(log.entity_type),
            "entity_id": log.entity_id,
            "entity_uuid": log.entity_uuid,
            "description": log.description,
            "changes": log.changes,
            "ip_address": log.ip_address,
            "user_agent": log.user_agent,
            "severity": log.severity,
            "created_at": log.created_at.isoformat() if log.created_at else None,
        }

    return {"items": [serialize_log(log) for log in logs], "total": total}


@router.get("/{log_id}")
async def get_activity_log(
    log_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_superuser),
):
    service = ActivityLogService(db)
    log = await service.get_log_by_id(log_id)
    if not log:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Log not found")
    return {
        "id": log.id,
        "user_id": log.user_id,
        "user": {"id": log.user.id, "username": log.user.username, "full_name": log.user.full_name}
        if log.user else None,
        "action": log.action.value if hasattr(log.action, 'value') else str(log.action),
        "entity_type": log.entity_type.value if hasattr(log.entity_type, 'value') else str(log.entity_type),
        "entity_id": log.entity_id,
        "entity_uuid": log.entity_uuid,
        "description": log.description,
        "changes": log.changes,
        "ip_address": log.ip_address,
        "user_agent": log.user_agent,
        "severity": log.severity,
        "created_at": log.created_at.isoformat() if log.created_at else None,
    }


@router.get("/errors/summary")
async def get_error_summary(
    days: int = Query(7, ge=1, le=90),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_superuser),
):
    service = ActivityLogService(db)
    return await service.get_error_summary(days)
