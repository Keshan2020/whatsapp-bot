from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, or_
from app.models.contact import Contact
from app.schemas.contact import ContactCreate, ContactUpdate


class ContactService:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def create_contact(self, data: ContactCreate) -> Contact:
        contact = Contact(**data.model_dump())
        self.db.add(contact)
        await self.db.commit()
        await self.db.refresh(contact)
        return contact

    async def get_contact(self, contact_id: int) -> Contact | None:
        result = await self.db.execute(select(Contact).where(Contact.id == contact_id))
        return result.scalar_one_or_none()

    async def get_contact_by_wa_id(self, wa_id: str) -> Contact | None:
        result = await self.db.execute(select(Contact).where(Contact.wa_id == wa_id))
        return result.scalar_one_or_none()

    async def update_contact(self, contact_id: int, data: ContactUpdate) -> Contact | None:
        result = await self.db.execute(select(Contact).where(Contact.id == contact_id))
        contact = result.scalar_one_or_none()
        if contact:
            update_data = data.model_dump(exclude_unset=True)
            for key, value in update_data.items():
                setattr(contact, key, value)
            await self.db.commit()
            await self.db.refresh(contact)
        return contact

    async def block_contact(self, contact_id: int, block: bool = True) -> Contact | None:
        result = await self.db.execute(select(Contact).where(Contact.id == contact_id))
        contact = result.scalar_one_or_none()
        if contact:
            contact.is_blocked = block
            await self.db.commit()
            await self.db.refresh(contact)
        return contact

    async def delete_contact(self, contact_id: int) -> bool:
        result = await self.db.execute(select(Contact).where(Contact.id == contact_id))
        contact = result.scalar_one_or_none()
        if contact:
            await self.db.delete(contact)
            await self.db.commit()
            return True
        return False

    async def list_contacts(
        self, skip: int = 0, limit: int = 50, search: str = None, tag: str = None
    ) -> tuple[list[Contact], int]:
        query = select(Contact)
        count_query = select(func.count(Contact.id))
        conditions = []
        if search:
            conditions.append(
                or_(
                    Contact.name.ilike(f"%{search}%"),
                    Contact.wa_id.ilike(f"%{search}%"),
                    Contact.phone.ilike(f"%{search}%"),
                )
            )
        if tag:
            conditions.append(Contact.tags.ilike(f"%{tag}%"))
        if conditions:
            query = query.where(*conditions)
            count_query = count_query.where(*conditions)
        total = await self.db.scalar(count_query)
        result = await self.db.execute(
            query.offset(skip).limit(limit).order_by(Contact.updated_at.desc())
        )
        contacts = result.scalars().all()
        return list(contacts), total or 0

    async def get_contacts_by_tag(self, tag: str) -> list[Contact]:
        result = await self.db.execute(
            select(Contact).where(Contact.tags.ilike(f"%{tag}%"))
        )
        return list(result.scalars().all())
