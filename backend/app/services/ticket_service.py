from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, or_
from datetime import datetime, timezone
from app.models.ticket import Ticket, TicketMessage, TicketStatus
from app.models.contact import Contact
from app.models.user import User
from app.schemas.ticket import TicketCreate, TicketUpdate, TicketMessageCreate


class TicketService:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def create_ticket(self, data: TicketCreate) -> Ticket:
        ticket = Ticket(**data.model_dump())
        self.db.add(ticket)
        await self.db.commit()
        await self.db.refresh(ticket)
        return ticket

    async def get_ticket(self, ticket_id: int) -> Ticket | None:
        result = await self.db.execute(select(Ticket).where(Ticket.id == ticket_id))
        return result.scalar_one_or_none()

    async def update_ticket(self, ticket_id: int, data: TicketUpdate) -> Ticket | None:
        result = await self.db.execute(select(Ticket).where(Ticket.id == ticket_id))
        ticket = result.scalar_one_or_none()
        if ticket:
            update_data = data.model_dump(exclude_unset=True)
            if "status" in update_data:
                if update_data["status"] == TicketStatus.RESOLVED:
                    ticket.resolved_at = datetime.now(timezone.utc)
                elif update_data["status"] == TicketStatus.CLOSED:
                    ticket.closed_at = datetime.now(timezone.utc)
            for key, value in update_data.items():
                if key not in ("resolved_at", "closed_at"):
                    setattr(ticket, key, value)
            await self.db.commit()
            await self.db.refresh(ticket)
        return ticket

    async def list_tickets(
        self, skip: int = 0, limit: int = 50, status: TicketStatus = None,
        priority: str = None, search: str = None
    ) -> tuple[list[dict], int]:
        query = select(Ticket)
        count_query = select(func.count(Ticket.id))
        conditions = []
        if status:
            conditions.append(Ticket.status == status)
        if priority:
            conditions.append(Ticket.priority == priority)
        if search:
            conditions.append(
                or_(
                    Ticket.title.ilike(f"%{search}%"),
                    Ticket.description.ilike(f"%{search}%"),
                    Contact.name.ilike(f"%{search}%"),
                )
            )
        if conditions:
            query = query.where(*conditions)
            count_query = count_query.where(*conditions)
        total = await self.db.scalar(count_query)
        result = await self.db.execute(
            query.offset(skip).limit(limit).order_by(Ticket.updated_at.desc())
        )
        tickets = result.scalars().all()
        ticket_list = []
        for ticket in tickets:
            contact = await self.db.execute(select(Contact).where(Contact.id == ticket.contact_id))
            contact_obj = contact.scalar_one_or_none()
            agent_name = None
            if ticket.assigned_to:
                agent = await self.db.execute(select(User).where(User.id == ticket.assigned_to))
                agent_obj = agent.scalar_one_or_none()
                agent_name = agent_obj.full_name if agent_obj else None
            ticket_list.append({
                "id": ticket.id,
                "contact_id": ticket.contact_id,
                "assigned_to": ticket.assigned_to,
                "title": ticket.title,
                "description": ticket.description,
                "status": ticket.status.value,
                "priority": ticket.priority.value,
                "category": ticket.category,
                "created_at": ticket.created_at,
                "updated_at": ticket.updated_at,
                "resolved_at": ticket.resolved_at,
                "closed_at": ticket.closed_at,
                "contact_name": contact_obj.name if contact_obj else None,
                "assigned_agent_name": agent_name,
            })
        return ticket_list, total or 0

    async def add_message(self, ticket_id: int, data: TicketMessageCreate, user_id: int) -> TicketMessage:
        msg = TicketMessage(
            ticket_id=ticket_id,
            user_id=user_id,
            content=data.content,
            is_internal=data.is_internal,
        )
        self.db.add(msg)
        await self.db.commit()
        await self.db.refresh(msg)
        return msg

    async def get_messages(self, ticket_id: int) -> list[dict]:
        result = await self.db.execute(
            select(TicketMessage).where(TicketMessage.ticket_id == ticket_id)
            .order_by(TicketMessage.created_at.asc())
        )
        messages = result.scalars().all()
        msg_list = []
        for msg in messages:
            author_name = None
            if msg.user_id:
                author = await self.db.execute(select(User).where(User.id == msg.user_id))
                author_obj = author.scalar_one_or_none()
                author_name = author_obj.full_name if author_obj else None
            msg_list.append({
                "id": msg.id,
                "ticket_id": msg.ticket_id,
                "user_id": msg.user_id,
                "content": msg.content,
                "is_internal": msg.is_internal,
                "created_at": msg.created_at,
                "author_name": author_name,
            })
        return msg_list
