from datetime import datetime
from pydantic import BaseModel, EmailStr
from typing import Optional
from enum import Enum


class RoleSlug(str, Enum):
    ADMIN = "admin"
    AGENT = "agent"
    SUPERVISOR = "supervisor"
    VIEWER = "viewer"


class UserBase(BaseModel):
    email: EmailStr
    username: str
    full_name: Optional[str] = None
    role: Optional[RoleSlug] = RoleSlug.AGENT
    is_active: bool = True
    is_superuser: bool = False
    phone: Optional[str] = None


class UserCreate(UserBase):
    password: str


class UserUpdate(BaseModel):
    email: Optional[EmailStr] = None
    full_name: Optional[str] = None
    role: Optional[RoleSlug] = None
    is_active: Optional[bool] = None
    phone: Optional[str] = None
    avatar_url: Optional[str] = None


class UserResponse(UserBase):
    id: int
    avatar_url: Optional[str] = None
    last_login: Optional[datetime] = None
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class UserProfileUpdate(BaseModel):
    full_name: Optional[str] = None
    email: Optional[EmailStr] = None
    phone: Optional[str] = None
    avatar_url: Optional[str] = None
