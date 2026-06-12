from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.database import get_db
from app.core.deps import get_current_user
from app.services.contact_service import ContactService
from app.schemas.contact import (
    ContactResponse, ContactListResponse, ContactCreate, ContactUpdate,
)
from app.models.user import User

router = APIRouter(prefix="/contacts", tags=["Contacts"])


@router.get("/", response_model=ContactListResponse)
async def list_contacts(
    skip: int = 0,
    limit: int = 50,
    search: str = None,
    tag: str = None,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    service = ContactService(db)
    contacts, total = await service.list_contacts(skip, limit, search, tag)
    return {
        "items": [ContactResponse.model_validate(c).model_dump() for c in contacts],
        "total": total,
        "page": skip // limit + 1,
        "per_page": limit,
    }


@router.get("/{contact_id}", response_model=ContactResponse)
async def get_contact(
    contact_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    service = ContactService(db)
    contact = await service.get_contact(contact_id)
    if not contact:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Contact not found")
    return contact


@router.put("/{contact_id}", response_model=ContactResponse)
async def update_contact(
    contact_id: int,
    data: ContactUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    service = ContactService(db)
    contact = await service.update_contact(contact_id, data)
    if not contact:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Contact not found")
    return contact


@router.post("/{contact_id}/block")
async def block_contact(
    contact_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    service = ContactService(db)
    contact = await service.block_contact(contact_id, True)
    if not contact:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Contact not found")
    return {"is_blocked": contact.is_blocked}


@router.post("/{contact_id}/unblock")
async def unblock_contact(
    contact_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    service = ContactService(db)
    contact = await service.block_contact(contact_id, False)
    if not contact:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Contact not found")
    return {"is_blocked": contact.is_blocked}
