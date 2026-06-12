from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.database import get_db
from app.core.deps import get_current_user
from app.services.ticket_service import TicketService
from app.schemas.ticket import (
    TicketResponse, TicketListResponse, TicketCreate, TicketUpdate,
    TicketMessageCreate, TicketMessageResponse,
)
from app.models.user import User

router = APIRouter(prefix="/tickets", tags=["Tickets"])


@router.get("/", response_model=TicketListResponse)
async def list_tickets(
    skip: int = 0,
    limit: int = 50,
    status: str = None,
    priority: str = None,
    search: str = None,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    service = TicketService(db)
    tickets, total = await service.list_tickets(skip, limit, status, priority, search)
    return {
        "items": tickets,
        "total": total,
        "page": skip // limit + 1,
        "per_page": limit,
    }


@router.post("/", response_model=TicketResponse, status_code=status.HTTP_201_CREATED)
async def create_ticket(
    data: TicketCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    service = TicketService(db)
    ticket = await service.create_ticket(data)
    ticket_dict = {
        "id": ticket.id,
        "contact_id": ticket.contact_id,
        "assigned_to": ticket.assigned_to,
        "title": ticket.title,
        "description": ticket.description,
        "status": ticket.status,
        "priority": ticket.priority,
        "category": ticket.category,
        "created_at": ticket.created_at,
        "updated_at": ticket.updated_at,
    }
    return ticket_dict


@router.get("/{ticket_id}", response_model=TicketResponse)
async def get_ticket(
    ticket_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    service = TicketService(db)
    ticket = await service.get_ticket(ticket_id)
    if not ticket:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Ticket not found")
    contact = await db.get(ticket.__class__, ticket.id)
    return {
        "id": ticket.id,
        "contact_id": ticket.contact_id,
        "assigned_to": ticket.assigned_to,
        "title": ticket.title,
        "description": ticket.description,
        "status": ticket.status,
        "priority": ticket.priority,
        "category": ticket.category,
        "created_at": ticket.created_at,
        "updated_at": ticket.updated_at,
        "resolved_at": ticket.resolved_at,
        "closed_at": ticket.closed_at,
    }


@router.put("/{ticket_id}", response_model=TicketResponse)
async def update_ticket(
    ticket_id: int,
    data: TicketUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    service = TicketService(db)
    ticket = await service.update_ticket(ticket_id, data)
    if not ticket:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Ticket not found")
    return {
        "id": ticket.id,
        "contact_id": ticket.contact_id,
        "assigned_to": ticket.assigned_to,
        "title": ticket.title,
        "description": ticket.description,
        "status": ticket.status,
        "priority": ticket.priority,
        "category": ticket.category,
        "created_at": ticket.created_at,
        "updated_at": ticket.updated_at,
        "resolved_at": ticket.resolved_at,
        "closed_at": ticket.closed_at,
    }


@router.get("/{ticket_id}/messages")
async def get_ticket_messages(
    ticket_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    service = TicketService(db)
    return await service.get_messages(ticket_id)


@router.post("/{ticket_id}/messages", response_model=TicketMessageResponse)
async def add_ticket_message(
    ticket_id: int,
    data: TicketMessageCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    service = TicketService(db)
    msg = await service.add_message(ticket_id, data, current_user.id)
    return TicketMessageResponse(
        id=msg.id,
        ticket_id=msg.ticket_id,
        user_id=msg.user_id,
        content=msg.content,
        is_internal=msg.is_internal,
        created_at=msg.created_at,
        author_name=current_user.full_name,
    )
