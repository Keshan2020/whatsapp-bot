from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.database import get_db
from app.core.deps import get_current_active_superuser, get_current_user
from app.services.system_health import SystemHealthService
from app.models.user import User

router = APIRouter(prefix="/health", tags=["Health"])


@router.get("/")
async def health_check():
    return {"status": "healthy"}


@router.get("/system")
async def system_health(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_superuser),
):
    service = SystemHealthService(db)
    return await service.get_full_health()


@router.get("/db")
async def database_health(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    service = SystemHealthService(db)
    return await service.get_database_health()


@router.get("/ollama")
async def ollama_health(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    service = SystemHealthService(db)
    return await service.get_ollama_health()
