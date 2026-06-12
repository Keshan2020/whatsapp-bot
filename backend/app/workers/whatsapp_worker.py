import asyncio
import httpx
from app.core.config import settings
from app.core.logging import logger


class WhatsAppWorker:
    def __init__(self):
        self.bridge_url = settings.WHATSAPP_BRIDGE_URL
        self.running = False

    async def start(self):
        self.running = True
        logger.info("WhatsApp worker started")
        while self.running:
            try:
                async with httpx.AsyncClient(timeout=10.0) as client:
                    response = await client.get(f"{self.bridge_url}/health")
                    if response.status_code == 200:
                        logger.debug("WhatsApp bridge is healthy")
            except Exception as e:
                logger.warning(f"WhatsApp bridge health check failed: {e}")
            await asyncio.sleep(30)

    async def stop(self):
        self.running = False
        logger.info("WhatsApp worker stopped")


whatsapp_worker = WhatsAppWorker()
