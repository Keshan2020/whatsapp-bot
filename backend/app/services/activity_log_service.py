from datetime import datetime, timezone
from typing import Optional
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, desc, or_
from sqlalchemy.orm import selectinload
from app.models.activity_log import ActivityLog, ActivityAction, ActivityEntityType
from app.models.user import User


class ActivityLogService:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def create_log(
        self,
        user_id: Optional[int],
        action: ActivityAction,
        entity_type: ActivityEntityType,
        entity_id: Optional[int] = None,
        entity_uuid: Optional[str] = None,
        description: Optional[str] = None,
        changes: Optional[str] = None,
        ip_address: Optional[str] = None,
        user_agent: Optional[str] = None,
        session_id: Optional[str] = None,
        severity: str = "info",
    ) -> ActivityLog:
        log = ActivityLog(
            user_id=user_id,
            action=action,
            entity_type=entity_type,
            entity_id=entity_id,
            entity_uuid=entity_uuid,
            description=description,
            changes=changes,
            ip_address=ip_address,
            user_agent=user_agent,
            session_id=session_id,
            severity=severity,
        )
        self.db.add(log)
        await self.db.commit()
        await self.db.refresh(log)
        return log

    async def get_logs(
        self,
        skip: int = 0,
        limit: int = 50,
        user_id: Optional[int] = None,
        action: Optional[str] = None,
        entity_type: Optional[str] = None,
        severity: Optional[str] = None,
        search: Optional[str] = None,
        start_date: Optional[str] = None,
        end_date: Optional[str] = None,
    ) -> tuple[list[ActivityLog], int]:
        query = select(ActivityLog).options(selectinload(ActivityLog.user))
        count_query = select(func.count(ActivityLog.id))

        conditions = []
        if user_id:
            conditions.append(ActivityLog.user_id == user_id)
        if action:
            conditions.append(ActivityLog.action == action)
        if entity_type:
            conditions.append(ActivityLog.entity_type == entity_type)
        if severity:
            conditions.append(ActivityLog.severity == severity)
        if search:
            search_filter = f"%{search}%"
            conditions.append(
                or_(
                    ActivityLog.description.ilike(search_filter),
                    ActivityLog.entity_type.ilike(search_filter),
                    ActivityLog.action.ilike(search_filter),
                )
            )
        if start_date:
            try:
                sd = datetime.fromisoformat(start_date)
                conditions.append(ActivityLog.created_at >= sd)
            except ValueError:
                pass
        if end_date:
            try:
                ed = datetime.fromisoformat(end_date)
                conditions.append(ActivityLog.created_at <= ed)
            except ValueError:
                pass

        if conditions:
            query = query.where(*conditions)
            count_query = count_query.where(*conditions)

        total = await self.db.scalar(count_query) or 0
        query = query.order_by(desc(ActivityLog.created_at)).offset(skip).limit(limit)
        result = await self.db.execute(query)
        logs = result.scalars().all()
        return logs, total

    async def get_log_by_id(self, log_id: int) -> Optional[ActivityLog]:
        result = await self.db.execute(
            select(ActivityLog)
            .options(selectinload(ActivityLog.user))
            .where(ActivityLog.id == log_id)
        )
        return result.scalar_one_or_none()

    async def get_error_summary(self, days: int = 7) -> dict:
        since = datetime.now(timezone.utc).replace(hour=0, minute=0, second=0, microsecond=0)
        from datetime import timedelta
        since = since - timedelta(days=days - 1)

        result = await self.db.execute(
            select(
                ActivityLog.action,
                func.count(ActivityLog.id).label("count"),
            )
            .where(
                ActivityLog.severity == "error",
                ActivityLog.created_at >= since,
            )
            .group_by(ActivityLog.action)
            .order_by(desc("count"))
        )
        return [{"action": row.action, "count": row.count} for row in result.fetchall()]
