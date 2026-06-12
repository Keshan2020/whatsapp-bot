from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from app.core.database import get_db
from app.core.deps import get_current_user, get_current_active_superuser
from app.schemas.ai_settings import (
    AISettingResponse, AISettingCreate, AISettingUpdate,
)
from app.models.ai_setting import AISetting
from app.models.user import User

router = APIRouter(prefix="/ai-settings", tags=["AI Settings"])


@router.get("/", response_model=AISettingResponse)
async def get_active_config(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(AISetting).where(AISetting.is_active == True).limit(1)
    )
    config = result.scalar_one_or_none()
    if not config:
        config = AISetting()
        db.add(config)
        await db.commit()
        await db.refresh(config)
    return config


@router.get("/all")
async def list_configs(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(select(AISetting).order_by(AISetting.created_at.desc()))
    configs = result.scalars().all()
    return {"items": [AISettingResponse.model_validate(c).model_dump() for c in configs]}


@router.post("/", response_model=AISettingResponse)
async def create_config(
    data: AISettingCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_superuser),
):
    config = AISetting(**data.model_dump())
    db.add(config)
    await db.commit()
    await db.refresh(config)
    return config


@router.put("/{config_id}", response_model=AISettingResponse)
async def update_config(
    config_id: int,
    data: AISettingUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_superuser),
):
    result = await db.execute(select(AISetting).where(AISetting.id == config_id))
    config = result.scalar_one_or_none()
    if not config:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Configuration not found")
    update_data = data.model_dump(exclude_unset=True)
    for key, value in update_data.items():
        setattr(config, key, value)
    await db.commit()
    await db.refresh(config)
    return config


@router.post("/{config_id}/activate")
async def activate_config(
    config_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_superuser),
):
    await db.execute(AISetting.__table__.update().values(is_active=False))
    result = await db.execute(select(AISetting).where(AISetting.id == config_id))
    config = result.scalar_one_or_none()
    if not config:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Configuration not found")
    config.is_active = True
    await db.commit()
    return {"message": "Configuration activated", "id": config_id}
