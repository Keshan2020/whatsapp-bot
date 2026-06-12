"""Seed script to create initial admin user and default AI config."""
import asyncio
import sys
import secrets
sys.path.insert(0, '.')

from app.core.database import async_session_factory, engine, Base
from app.core.security import get_password_hash
from app.models.user import User
from app.models.role import Role
from app.models.ai_setting import AISetting
from sqlalchemy import select


async def seed():
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    async with async_session_factory() as session:
        result = await session.execute(select(User).where(User.username == "admin"))
        existing = result.scalar_one_or_none()

        if existing:
            print(f"Admin user already exists (id={existing.id})")
        else:
            role_result = await session.execute(select(Role).where(Role.slug == "admin"))
            admin_role = role_result.scalar_one_or_none()

            temp_password = "Admin@ChangeMe123!"
            user = User(
                email="admin@example.com",
                username="admin",
                full_name="Admin User",
                hashed_password=get_password_hash(temp_password),
                is_superuser=True,
                is_active=True,
            )
            if admin_role:
                user.roles.append(admin_role)
            session.add(user)
            await session.commit()
            await session.refresh(user)
            print(f"Admin user created: admin / {temp_password}")
            print("  >>> CHANGE THIS PASSWORD IMMEDIATELY ON FIRST LOGIN <<<")

        config_result = await session.execute(
            select(AISetting).where(AISetting.is_active == True)
        )
        if not config_result.scalar_one_or_none():
            config = AISetting(
                name="Default AI Config",
                provider="ollama",
                model_name="deepseek-coder:latest",
                system_prompt="You are a helpful WhatsApp chatbot assistant. Respond concisely and friendly.",
                language="en",
                temperature=0.7,
                max_tokens=500,
                is_active=True,
            )
            session.add(config)
            await session.commit()
            print("Default AI configuration created")

    await engine.dispose()
    print("Seed completed successfully!")


if __name__ == "__main__":
    asyncio.run(seed())