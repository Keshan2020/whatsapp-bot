import os
import time
import platform
import asyncio
from datetime import datetime, timezone
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from app.core.config import settings
from app.models.activity_log import ActivityLog


class SystemHealthService:
    def __init__(self, db: AsyncSession):
        self.db = db
        self._start_time = time.time()

    async def get_system_info(self) -> dict:
        return {
            "python_version": platform.python_version(),
            "platform": platform.platform(),
            "hostname": platform.node(),
            "uptime_seconds": int(time.time() - self._start_time),
            "started_at": datetime.fromtimestamp(self._start_time, tz=timezone.utc).isoformat(),
        }

    async def get_cpu_usage(self) -> dict:
        try:
            import psutil
            return {
                "percent": psutil.cpu_percent(interval=0.5),
                "count": psutil.cpu_count(),
                "frequency_mhz": psutil.cpu_freq()._asdict() if psutil.cpu_freq() else None,
            }
        except ImportError:
            return {"percent": None, "count": os.cpu_count(), "frequency_mhz": None}

    async def get_memory_usage(self) -> dict:
        try:
            import psutil
            mem = psutil.virtual_memory()
            return {
                "total_bytes": mem.total,
                "available_bytes": mem.available,
                "used_bytes": mem.used,
                "percent": mem.percent,
            }
        except ImportError:
            return {"percent": None}

    async def get_disk_usage(self) -> dict:
        try:
            import psutil
            disk = psutil.disk_usage("/")
            return {
                "total_bytes": disk.total,
                "used_bytes": disk.used,
                "free_bytes": disk.free,
                "percent": disk.percent,
            }
        except ImportError:
            import shutil
            usage = shutil.disk_usage("/")
            total = usage.total
            free = usage.free
            used = total - free
            return {
                "total_bytes": total,
                "used_bytes": used,
                "free_bytes": free,
                "percent": round(used / total * 100, 1) if total else 0,
            }

    async def get_ollama_health(self) -> dict:
        try:
            import httpx
            async with httpx.AsyncClient(timeout=5) as client:
                resp = await client.get(f"{settings.OLLAMA_BASE_URL}/api/tags")
                if resp.status_code == 200:
                    data = resp.json()
                    models = [m["name"] for m in data.get("models", [])]
                    return {"healthy": True, "models": models, "model_count": len(models)}
                return {"healthy": False, "error": f"HTTP {resp.status_code}"}
        except Exception as e:
            return {"healthy": False, "error": str(e)}

    async def get_database_health(self) -> dict:
        try:
            result = await self.db.execute(select(func.now()))
            row = result.scalar_one_or_none()
            return {"healthy": True, "server_time": str(row) if row else None}
        except Exception as e:
            return {"healthy": False, "error": str(e)}

    async def get_recent_errors(self, limit: int = 10) -> list[dict]:
        try:
            result = await self.db.execute(
                select(ActivityLog)
                .where(ActivityLog.severity == "error")
                .order_by(ActivityLog.created_at.desc())
                .limit(limit)
            )
            logs = result.scalars().all()
            return [
                {
                    "id": log.id,
                    "action": log.action.value if hasattr(log.action, 'value') else str(log.action),
                    "entity_type": log.entity_type.value if hasattr(log.entity_type, 'value') else str(log.entity_type),
                    "description": log.description,
                    "created_at": log.created_at.isoformat() if log.created_at else None,
                }
                for log in logs
            ]
        except Exception:
            return []

    async def get_full_health(self) -> dict:
        cpu_task = self.get_cpu_usage()
        mem_task = self.get_memory_usage()
        disk_task = self.get_disk_usage()
        sys_task = self.get_system_info()
        db_task = self.get_database_health()
        ollama_task = self.get_ollama_health()
        errors_task = self.get_recent_errors()

        cpu, mem, disk, sys_info, db, ollama, errors = await asyncio.gather(
            cpu_task, mem_task, disk_task, sys_task, db_task, ollama_task, errors_task
        )

        return {
            "system": sys_info,
            "cpu": cpu,
            "memory": mem,
            "disk": disk,
            "database": db,
            "ollama": ollama,
            "recent_errors": errors,
            "version": settings.VERSION,
            "environment": settings.ENVIRONMENT if hasattr(settings, 'ENVIRONMENT') else "production",
        }
