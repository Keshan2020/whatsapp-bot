from datetime import datetime, timezone, timedelta
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from app.core.security import (
    verify_password,
    get_password_hash,
    create_access_token,
    create_refresh_token,
    decode_token,
    hash_token,
)
from app.core.config import settings
from app.models.user import User
from app.models.refresh_token import RefreshToken
from app.schemas.auth import RegisterRequest
from fastapi import HTTPException, status


class AuthService:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def authenticate(self, username: str, password: str) -> User:
        result = await self.db.execute(select(User).where(User.username == username))
        user = result.scalar_one_or_none()
        if not user:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Incorrect username or password",
            )
        if not verify_password(password, user.hashed_password):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Incorrect username or password",
            )
        if not user.is_active:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Account is deactivated",
            )
        user.last_login = datetime.now(timezone.utc)
        await self.db.commit()
        return user

    async def register(self, data: RegisterRequest) -> User:
        result = await self.db.execute(select(User).where(
            (User.username == data.username) | (User.email == data.email)
        ))
        if result.scalar_one_or_none():
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Username or email already registered",
            )
        user = User(
            email=data.email,
            username=data.username,
            full_name=data.full_name,
            hashed_password=get_password_hash(data.password),
        )
        self.db.add(user)
        await self.db.commit()
        await self.db.refresh(user)
        return user

    async def refresh_token(self, refresh_token: str, ip_address: str = None, user_agent: str = None) -> dict:
        payload = decode_token(refresh_token)
        if payload is None or payload.get("type") != "refresh":
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid refresh token",
            )
        user_id = payload.get("sub")
        jti = payload.get("jti")

        if not user_id:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid refresh token",
            )

        result = await self.db.execute(select(User).where(User.id == int(user_id)))
        user = result.scalar_one_or_none()
        if not user or not user.is_active:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="User not found or inactive",
            )

        if jti:
            token_hash_val = hash_token(jti)
            result = await self.db.execute(
                select(RefreshToken).where(
                    RefreshToken.token_hash == token_hash_val,
                    RefreshToken.user_id == int(user_id),
                )
            )
            stored_token = result.scalar_one_or_none()

            if stored_token:
                if stored_token.is_revoked:
                    self._revoke_all_user_tokens(int(user_id))
                    raise HTTPException(
                        status_code=status.HTTP_401_UNAUTHORIZED,
                        detail="Refresh token reuse detected. All tokens revoked for security.",
                    )
                stored_token.revoke()
                stored_token.is_used = True
            else:
                if payload.get("exp", 0) > datetime.now(timezone.utc).timestamp():
                    self._revoke_all_user_tokens(int(user_id))
                    raise HTTPException(
                        status_code=status.HTTP_401_UNAUTHORIZED,
                        detail="Refresh token reuse detected. All tokens revoked for security.",
                    )

        new_access = create_access_token(user.id)
        new_refresh = create_refresh_token(user.id)

        new_payload = decode_token(new_refresh)
        new_jti = new_payload.get("jti") if new_payload else None
        if new_jti:
            expires_at = datetime.fromtimestamp(new_payload["exp"], tz=timezone.utc) if "exp" in new_payload else datetime.now(timezone.utc) + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS)
            db_token = RefreshToken(
                user_id=user.id,
                token_hash=hash_token(new_jti),
                expires_at=expires_at,
                ip_address=ip_address,
                user_agent=user_agent,
            )
            self.db.add(db_token)

        await self.db.commit()
        return {
            "access_token": new_access,
            "refresh_token": new_refresh,
            "token_type": "bearer",
        }

    async def _revoke_all_user_tokens(self, user_id: int) -> None:
        result = await self.db.execute(
            select(RefreshToken).where(
                RefreshToken.user_id == user_id,
                RefreshToken.revoked_at.is_(None),
            )
        )
        tokens = result.scalars().all()
        now = datetime.now(timezone.utc)
        for token in tokens:
            token.revoked_at = now
        await self.db.commit()

    async def change_password(self, user_id: int, current_password: str, new_password: str) -> None:
        result = await self.db.execute(select(User).where(User.id == user_id))
        user = result.scalar_one_or_none()
        if not user:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
        if not verify_password(current_password, user.hashed_password):
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Current password is incorrect")
        user.hashed_password = get_password_hash(new_password)
        await self._revoke_all_user_tokens(user_id)
        await self.db.commit()

    @staticmethod
    def create_tokens(user_id: int) -> dict:
        return {
            "access_token": create_access_token(user_id),
            "refresh_token": create_refresh_token(user_id),
            "token_type": "bearer",
        }
