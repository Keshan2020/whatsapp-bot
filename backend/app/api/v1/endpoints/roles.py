from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.ext.asyncio import AsyncSession
from typing import Optional
from app.core.database import get_db
from app.core.deps import get_current_active_superuser, get_current_user
from app.services.role_service import RoleService
from app.models.user import User

router = APIRouter(prefix="/roles", tags=["Roles & Permissions"])


def serialize_role(role):
    return {
        "id": role.id,
        "name": role.name,
        "slug": role.slug,
        "description": role.description,
        "is_system": role.is_system,
        "is_active": role.is_active,
        "priority": role.priority,
        "permissions": [{"id": p.id, "name": p.name, "slug": p.slug, "module": p.module} for p in role.permissions],
        "created_at": role.created_at.isoformat() if role.created_at else None,
        "updated_at": role.updated_at.isoformat() if role.updated_at else None,
    }


def serialize_permission(perm):
    return {
        "id": perm.id,
        "name": perm.name,
        "slug": perm.slug,
        "module": perm.module,
        "description": perm.description,
        "is_active": perm.is_active,
        "created_at": perm.created_at.isoformat() if perm.created_at else None,
        "updated_at": perm.updated_at.isoformat() if perm.updated_at else None,
    }


@router.get("/")
async def get_roles(
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=200),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_superuser),
):
    service = RoleService(db)
    roles, total = await service.get_roles(skip, limit)
    return {"items": [serialize_role(r) for r in roles], "total": total}


@router.get("/{role_id}")
async def get_role(
    role_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_superuser),
):
    service = RoleService(db)
    role = await service.get_role_by_id(role_id)
    if not role:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Role not found")
    return serialize_role(role)


@router.post("/", status_code=status.HTTP_201_CREATED)
async def create_role(
    data: dict,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_superuser),
):
    service = RoleService(db)
    existing = await service.get_role_by_slug(data.get("slug"))
    if existing:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Role slug already exists")
    role = await service.create_role(data)
    return serialize_role(role)


@router.put("/{role_id}")
async def update_role(
    role_id: int,
    data: dict,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_superuser),
):
    service = RoleService(db)
    role = await service.update_role(role_id, data)
    if not role:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Role not found")
    return serialize_role(role)


@router.delete("/{role_id}")
async def delete_role(
    role_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_superuser),
):
    service = RoleService(db)
    deleted = await service.delete_role(role_id)
    if not deleted:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Role not found or is system role")
    return {"detail": "Role deleted"}


@router.get("/permissions/list")
async def get_permissions(
    skip: int = Query(0, ge=0),
    limit: int = Query(200, ge=1, le=500),
    module: Optional[str] = None,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_superuser),
):
    service = RoleService(db)
    perms, total = await service.get_permissions(skip, limit, module)
    return {"items": [serialize_permission(p) for p in perms], "total": total}


@router.get("/permissions/modules")
async def get_permission_modules(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_superuser),
):
    service = RoleService(db)
    return {"modules": await service.get_permission_modules()}


@router.post("/permissions", status_code=status.HTTP_201_CREATED)
async def create_permission(
    data: dict,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_superuser),
):
    service = RoleService(db)
    perm = await service.create_permission(data)
    return serialize_permission(perm)


@router.put("/permissions/{permission_id}")
async def update_permission(
    permission_id: int,
    data: dict,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_superuser),
):
    service = RoleService(db)
    perm = await service.update_permission(permission_id, data)
    if not perm:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Permission not found")
    return serialize_permission(perm)


@router.delete("/permissions/{permission_id}")
async def delete_permission(
    permission_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_superuser),
):
    service = RoleService(db)
    deleted = await service.delete_permission(permission_id)
    if not deleted:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Permission not found")
    return {"detail": "Permission deleted"}


@router.post("/assign/{user_id}/{role_id}")
async def assign_role(
    user_id: int,
    role_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_superuser),
):
    service = RoleService(db)
    user = await service.assign_role_to_user(user_id, role_id)
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User or role not found")
    return {"detail": "Role assigned successfully"}


@router.delete("/assign/{user_id}/{role_id}")
async def remove_role(
    user_id: int,
    role_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_superuser),
):
    service = RoleService(db)
    user = await service.remove_role_from_user(user_id, role_id)
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User or role not found")
    return {"detail": "Role removed successfully"}


@router.get("/user/{user_id}")
async def get_user_roles(
    user_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_superuser),
):
    service = RoleService(db)
    roles = await service.get_user_roles(user_id)
    return {"items": [serialize_role(r) for r in roles]}
