from typing import Optional
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, desc, or_
from sqlalchemy.orm import selectinload
from app.models.role import Role, Permission
from app.models.user import User


class RoleService:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def get_roles(self, skip: int = 0, limit: int = 50) -> tuple[list[Role], int]:
        query = select(Role).options(selectinload(Role.permissions)).order_by(Role.priority)
        total = await self.db.scalar(select(func.count(Role.id))) or 0
        result = await self.db.execute(query.offset(skip).limit(limit))
        return list(result.scalars().all()), total

    async def get_role_by_id(self, role_id: int) -> Optional[Role]:
        result = await self.db.execute(
            select(Role).options(selectinload(Role.permissions)).where(Role.id == role_id)
        )
        return result.scalar_one_or_none()

    async def get_role_by_slug(self, slug: str) -> Optional[Role]:
        result = await self.db.execute(
            select(Role).options(selectinload(Role.permissions)).where(Role.slug == slug)
        )
        return result.scalar_one_or_none()

    async def create_role(self, data: dict) -> Role:
        role = Role(
            name=data["name"],
            slug=data["slug"],
            description=data.get("description"),
            is_system=data.get("is_system", False),
            is_active=data.get("is_active", True),
            priority=data.get("priority", 0),
        )
        self.db.add(role)
        await self.db.flush()
        if data.get("permission_ids"):
            result = await self.db.execute(
                select(Permission).where(Permission.id.in_(data["permission_ids"]))
            )
            role.permissions = list(result.scalars().all())
        await self.db.commit()
        await self.db.refresh(role)
        return role

    async def update_role(self, role_id: int, data: dict) -> Optional[Role]:
        role = await self.get_role_by_id(role_id)
        if not role:
            return None
        if role.is_system and any(k in data for k in ("slug", "is_system")):
            if "slug" in data:
                del data["slug"]
            if "is_system" in data:
                del data["is_system"]
        for key, value in data.items():
            if key == "permission_ids":
                result = await self.db.execute(
                    select(Permission).where(Permission.id.in_(value))
                )
                role.permissions = list(result.scalars().all())
            elif hasattr(role, key):
                setattr(role, key, value)
        await self.db.commit()
        await self.db.refresh(role)
        return role

    async def delete_role(self, role_id: int) -> bool:
        role = await self.get_role_by_id(role_id)
        if not role or role.is_system:
            return False
        await self.db.delete(role)
        await self.db.commit()
        return True

    async def get_permissions(
        self, skip: int = 0, limit: int = 200, module: Optional[str] = None
    ) -> tuple[list[Permission], int]:
        query = select(Permission)
        count_query = select(func.count(Permission.id))
        if module:
            query = query.where(Permission.module == module)
            count_query = count_query.where(Permission.module == module)
        total = await self.db.scalar(count_query) or 0
        result = await self.db.execute(query.order_by(Permission.module, Permission.slug).offset(skip).limit(limit))
        return list(result.scalars().all()), total

    async def get_permission_by_id(self, permission_id: int) -> Optional[Permission]:
        result = await self.db.execute(select(Permission).where(Permission.id == permission_id))
        return result.scalar_one_or_none()

    async def create_permission(self, data: dict) -> Permission:
        perm = Permission(
            name=data["name"],
            slug=data["slug"],
            module=data["module"],
            description=data.get("description"),
            is_active=data.get("is_active", True),
        )
        self.db.add(perm)
        await self.db.commit()
        await self.db.refresh(perm)
        return perm

    async def update_permission(self, permission_id: int, data: dict) -> Optional[Permission]:
        perm = await self.get_permission_by_id(permission_id)
        if not perm:
            return None
        for key, value in data.items():
            if hasattr(perm, key):
                setattr(perm, key, value)
        await self.db.commit()
        await self.db.refresh(perm)
        return perm

    async def delete_permission(self, permission_id: int) -> bool:
        perm = await self.get_permission_by_id(permission_id)
        if not perm:
            return False
        await self.db.delete(perm)
        await self.db.commit()
        return True

    async def assign_role_to_user(self, user_id: int, role_id: int) -> Optional[User]:
        result = await self.db.execute(
            select(User).options(selectinload(User.roles)).where(User.id == user_id)
        )
        user = result.scalar_one_or_none()
        if not user:
            return None
        role = await self.get_role_by_id(role_id)
        if not role:
            return None
        if role not in user.roles:
            user.roles.append(role)
            await self.db.commit()
            await self.db.refresh(user)
        return user

    async def remove_role_from_user(self, user_id: int, role_id: int) -> Optional[User]:
        result = await self.db.execute(
            select(User).options(selectinload(User.roles)).where(User.id == user_id)
        )
        user = result.scalar_one_or_none()
        if not user:
            return None
        role = next((r for r in user.roles if r.id == role_id), None)
        if role:
            user.roles.remove(role)
            await self.db.commit()
            await self.db.refresh(user)
        return user

    async def get_user_roles(self, user_id: int) -> list[Role]:
        result = await self.db.execute(
            select(User).options(selectinload(User.roles)).where(User.id == user_id)
        )
        user = result.scalar_one_or_none()
        return list(user.roles) if user else []

    async def get_permission_modules(self) -> list[str]:
        result = await self.db.execute(
            select(Permission.module).distinct().order_by(Permission.module)
        )
        return [row[0] for row in result.fetchall()]
