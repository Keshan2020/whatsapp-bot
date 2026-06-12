from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from contextlib import asynccontextmanager
import os

from app.core.config import settings
from app.core.database import engine, Base
from app.core.logging import setup_logging, logger
from app.middleware.security import SecurityHeadersMiddleware, SQLInjectionProtectionMiddleware, XSSProtectionMiddleware
from app.api.v1.endpoints import (
    auth, users, whatsapp, chats, contacts, tickets,
    broadcasts, ai_settings, analytics, uploads, notifications, ai, ws,
    health, activity_logs, roles,
)
from app.services.ws_manager import manager


@asynccontextmanager
async def lifespan(app: FastAPI):
    setup_logging()
    logger.info(f"Starting {settings.PROJECT_NAME} v{settings.VERSION}")
    try:
        async with engine.begin() as conn:
            await conn.run_sync(Base.metadata.create_all)
        logger.info("Database tables created/verified")
    except Exception as e:
        logger.warning(f"Database not available: {e}. App will start but DB features require PostgreSQL.")
    os.makedirs(settings.UPLOAD_DIR, exist_ok=True)

    import asyncio
    import httpx
    stale_cleanup_task = None
    bridge_poller_task = None

    async def stale_cleanup():
        while True:
            await asyncio.sleep(60)
            stale = manager.check_stale_connections()
            if stale:
                logger.info(f"Cleaned {len(stale)} stale WS connections")

    async def poll_bridge_status():
        bridge_url = settings.WHATSAPP_BRIDGE_URL
        last_qr = None
        last_connected = None
        while True:
            try:
                async with httpx.AsyncClient(timeout=5.0) as client:
                    status_resp = await client.get(f"{bridge_url}/status")
                    if status_resp.status_code == 200:
                        status_data = status_resp.json()
                        connected = status_data.get("connected", False)
                        phone = status_data.get("phone")
                        qr_code = status_data.get("qrCode")
                        reconnect = status_data.get("reconnectAttempts", 0)

                        if connected != last_connected:
                            last_connected = connected
                            logger.info(f"Bridge status changed: connected={connected}, phone={phone}")
                            await manager.broadcast({
                                "type": "whatsapp_status",
                                "status": "connected" if connected else "disconnected",
                                "phone": phone,
                                "connected": connected,
                            })

                        if not connected and qr_code and qr_code != last_qr:
                            last_qr = qr_code
                            logger.info("New QR code received from bridge, broadcasting via WS")
                            await manager.broadcast({
                                "type": "whatsapp_qr",
                                "qr_code": qr_code,
                            })
            except Exception as e:
                logger.debug(f"Bridge poll error: {e}")
            await asyncio.sleep(3)

    stale_cleanup_task = asyncio.create_task(stale_cleanup())
    bridge_poller_task = asyncio.create_task(poll_bridge_status())

    yield

    if stale_cleanup_task:
        stale_cleanup_task.cancel()
    if bridge_poller_task:
        bridge_poller_task.cancel()
    try:
        await engine.dispose()
    except:
        pass
    logger.info("Application shutdown complete")


app = FastAPI(
    title=settings.PROJECT_NAME,
    version=settings.VERSION,
    description=settings.DESCRIPTION,
    lifespan=lifespan,
    docs_url="/docs",
    redoc_url="/redoc",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "X-Requested-With", "Accept", "Origin", "X-CSRF-Token"],
    expose_headers=["Content-Disposition"],
)

app.add_middleware(SecurityHeadersMiddleware)
app.add_middleware(SQLInjectionProtectionMiddleware)
app.add_middleware(XSSProtectionMiddleware)


@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    logger.error(f"Unhandled exception: {exc}", exc_info=True)
    return JSONResponse(
        status_code=500,
        content={"detail": "Internal server error. Please try again later."},
    )


app.include_router(auth.router, prefix=settings.API_V1_STR)
app.include_router(users.router, prefix=settings.API_V1_STR)
app.include_router(whatsapp.router, prefix=settings.API_V1_STR)
app.include_router(chats.router, prefix=settings.API_V1_STR)
app.include_router(contacts.router, prefix=settings.API_V1_STR)
app.include_router(tickets.router, prefix=settings.API_V1_STR)
app.include_router(broadcasts.router, prefix=settings.API_V1_STR)
app.include_router(ai_settings.router, prefix=settings.API_V1_STR)
app.include_router(analytics.router, prefix=settings.API_V1_STR)
app.include_router(uploads.router, prefix=settings.API_V1_STR)
app.include_router(notifications.router, prefix=settings.API_V1_STR)
app.include_router(ai.router, prefix=settings.API_V1_STR)
app.include_router(ws.router)
app.include_router(health.router, prefix=settings.API_V1_STR)
app.include_router(activity_logs.router, prefix=settings.API_V1_STR)
app.include_router(roles.router, prefix=settings.API_V1_STR)


@app.get("/")
async def root():
    return {
        "name": settings.PROJECT_NAME,
        "version": settings.VERSION,
        "docs": "/docs",
        "redoc": "/redoc",
    }


@app.get("/health")
async def health_check():
    return {"status": "healthy", "version": settings.VERSION}
