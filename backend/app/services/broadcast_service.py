from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from datetime import datetime, timezone
from app.models.broadcast import Broadcast, BroadcastRecipient, BroadcastStatus
from app.models.contact import Contact
from app.schemas.broadcast import BroadcastCreate, BroadcastUpdate
from app.services.whatsapp_service import WhatsAppService


class BroadcastService:
    def __init__(self, db: AsyncSession):
        self.db = db
        self.whatsapp_service = WhatsAppService(db)

    async def create_broadcast(self, data: BroadcastCreate, user_id: int) -> Broadcast:
        broadcast = Broadcast(
            created_by=user_id,
            title=data.title,
            content=data.content,
            media_url=data.media_url,
            media_type=data.media_type,
            scheduled_at=data.scheduled_at,
            filter_tags=data.filter_tags,
            status=BroadcastStatus.DRAFT if not data.scheduled_at else BroadcastStatus.SCHEDULED,
        )
        self.db.add(broadcast)
        await self.db.commit()
        await self.db.refresh(broadcast)
        return broadcast

    async def update_broadcast(self, broadcast_id: int, data: BroadcastUpdate) -> Broadcast | None:
        result = await self.db.execute(select(Broadcast).where(Broadcast.id == broadcast_id))
        broadcast = result.scalar_one_or_none()
        if broadcast:
            update_data = data.model_dump(exclude_unset=True)
            for key, value in update_data.items():
                setattr(broadcast, key, value)
            await self.db.commit()
            await self.db.refresh(broadcast)
        return broadcast

    async def get_broadcast(self, broadcast_id: int) -> Broadcast | None:
        result = await self.db.execute(select(Broadcast).where(Broadcast.id == broadcast_id))
        return result.scalar_one_or_none()

    async def list_broadcasts(self, skip: int = 0, limit: int = 50) -> tuple[list[dict], int]:
        count_query = select(func.count(Broadcast.id))
        total = await self.db.scalar(count_query)
        result = await self.db.execute(
            select(Broadcast).offset(skip).limit(limit).order_by(Broadcast.created_at.desc())
        )
        broadcasts = result.scalars().all()
        bc_list = []
        for bc in broadcasts:
            from app.models.user import User
            creator = await self.db.execute(select(User).where(User.id == bc.created_by))
            creator_obj = creator.scalar_one_or_none()
            bc_list.append({
                "id": bc.id,
                "created_by": bc.created_by,
                "title": bc.title,
                "content": bc.content,
                "media_url": bc.media_url,
                "media_type": bc.media_type,
                "status": bc.status.value,
                "scheduled_at": bc.scheduled_at,
                "sent_count": bc.sent_count,
                "failed_count": bc.failed_count,
                "total_recipients": bc.total_recipients,
                "filter_tags": bc.filter_tags,
                "created_at": bc.created_at,
                "updated_at": bc.updated_at,
                "sent_at": bc.sent_at,
                "creator_name": creator_obj.full_name if creator_obj else None,
            })
        return bc_list, total or 0

    async def send_broadcast(self, broadcast_id: int) -> dict:
        result = await self.db.execute(select(Broadcast).where(Broadcast.id == broadcast_id))
        broadcast = result.scalar_one_or_none()
        if not broadcast:
            return {"error": "Broadcast not found"}

        contacts_query = select(Contact)
        if broadcast.filter_tags:
            contacts_query = contacts_query.where(Contact.tags.ilike(f"%{broadcast.filter_tags}%"))
        contacts_result = await self.db.execute(contacts_query)
        contacts = contacts_result.scalars().all()

        broadcast.status = BroadcastStatus.SENDING
        broadcast.total_recipients = len(contacts)
        await self.db.commit()

        sent = 0
        failed = 0
        for contact in contacts:
            try:
                result = await self.whatsapp_service.send_message(contact.wa_id, broadcast.content)
                if result.get("success", False):
                    sent += 1
                    recipient = BroadcastRecipient(
                        broadcast_id=broadcast.id,
                        contact_id=contact.id,
                        wa_id=contact.wa_id,
                        is_sent=True,
                        sent_at=datetime.now(timezone.utc),
                    )
                else:
                    failed += 1
                    recipient = BroadcastRecipient(
                        broadcast_id=broadcast.id,
                        contact_id=contact.id,
                        wa_id=contact.wa_id,
                        is_failed=True,
                        error_message=result.get("error", "Unknown error"),
                    )
                self.db.add(recipient)
            except Exception as e:
                failed += 1
                recipient = BroadcastRecipient(
                    broadcast_id=broadcast.id,
                    contact_id=contact.id,
                    wa_id=contact.wa_id,
                    is_failed=True,
                    error_message=str(e),
                )
                self.db.add(recipient)

        broadcast.sent_count = sent
        broadcast.failed_count = failed
        broadcast.status = BroadcastStatus.COMPLETED if failed == 0 else BroadcastStatus.FAILED
        broadcast.sent_at = datetime.now(timezone.utc)
        await self.db.commit()

        return {"sent": sent, "failed": failed, "total": len(contacts)}

    async def delete_broadcast(self, broadcast_id: int) -> bool:
        result = await self.db.execute(select(Broadcast).where(Broadcast.id == broadcast_id))
        broadcast = result.scalar_one_or_none()
        if broadcast:
            await self.db.delete(broadcast)
            await self.db.commit()
            return True
        return False
