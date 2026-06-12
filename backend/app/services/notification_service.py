import json
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, and_
from typing import Optional
from app.models.notification import Notification, NotificationType
from app.models.user import User
from app.services.ws_manager import manager, EventTypes


class NotificationService:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def create_notification(
        self,
        user_id: int,
        title: str,
        message: Optional[str] = None,
        notification_type: NotificationType = NotificationType.SYSTEM,
        priority: str = "normal",
        link: Optional[str] = None,
        metadata_json: Optional[str] = None,
    ) -> Notification:
        notification = Notification(
            user_id=user_id,
            title=title,
            message=message,
            notification_type=notification_type,
            link=link,
            metadata_json=metadata_json,
        )
        self.db.add(notification)
        await self.db.commit()
        await self.db.refresh(notification)
        await manager.send_personal(user_id, {
            "type": EventTypes.NOTIFICATION,
            "notification": {
                "id": notification.id,
                "title": notification.title,
                "message": notification.message,
                "notification_type": notification.notification_type.value,
                "priority": notification.priority.value if hasattr(notification, 'priority') else priority,
                "link": notification.link,
                "is_read": notification.is_read,
                "created_at": notification.created_at.isoformat() if notification.created_at else None,
            },
        })
        return notification

    async def notify_all_admins(
        self,
        title: str,
        message: Optional[str] = None,
        notification_type: NotificationType = NotificationType.SYSTEM,
        link: Optional[str] = None,
    ) -> list[Notification]:
        result = await self.db.execute(
            select(User).where(User.is_active == True)
        )
        users = result.scalars().all()
        notifications = []
        for user in users:
            notification = Notification(
                user_id=user.id,
                title=title,
                message=message,
                notification_type=notification_type,
                link=link,
            )
            self.db.add(notification)
            notifications.append(notification)
        await self.db.commit()
        for n in notifications:
            await manager.send_personal(n.user_id, {
                "type": EventTypes.NOTIFICATION,
                "notification": {
                    "id": n.id,
                    "title": n.title,
                    "message": n.message,
                    "notification_type": n.notification_type.value,
                    "link": n.link,
                    "is_read": n.is_read,
                    "created_at": n.created_at.isoformat() if n.created_at else None,
                },
            })
        return notifications

    async def get_user_notifications(
        self, user_id: int, skip: int = 0, limit: int = 50, unread_only: bool = False
    ) -> tuple[list[Notification], int, int]:
        query = select(Notification).where(Notification.user_id == user_id)
        count_query = select(func.count(Notification.id)).where(Notification.user_id == user_id)
        unread_query = select(func.count(Notification.id)).where(
            and_(Notification.user_id == user_id, Notification.is_read == False)
        )

        if unread_only:
            query = query.where(Notification.is_read == False)
            count_query = count_query.where(Notification.is_read == False)

        unread_count = await self.db.scalar(unread_query) or 0
        total = await self.db.scalar(count_query) or 0

        result = await self.db.execute(
            query.order_by(Notification.created_at.desc()).offset(skip).limit(limit)
        )
        notifications = result.scalars().all()
        return list(notifications), total, unread_count

    async def mark_as_read(self, notification_id: int, user_id: int) -> Notification | None:
        result = await self.db.execute(
            select(Notification).where(
                and_(Notification.id == notification_id, Notification.user_id == user_id)
            )
        )
        notification = result.scalar_one_or_none()
        if notification:
            notification.is_read = True
            await self.db.commit()
            await self.db.refresh(notification)
            await manager.send_personal(user_id, {
                "type": EventTypes.NOTIFICATION_READ,
                "notification_id": notification.id,
            })
        return notification

    async def mark_all_as_read(self, user_id: int) -> int:
        result = await self.db.execute(
            select(func.count(Notification.id)).where(
                and_(Notification.user_id == user_id, Notification.is_read == False)
            )
        )
        count = result.scalar() or 0
        await self.db.execute(
            Notification.__table__.update().where(
                and_(Notification.user_id == user_id, Notification.is_read == False)
            ).values(is_read=True)
        )
        await self.db.commit()
        if count > 0:
            await manager.send_personal(user_id, {
                "type": "notifications_all_read",
                "count": count,
            })
        return count
