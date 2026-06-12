import asyncio
import httpx
from app.core.config import settings
from app.core.logging import logger


class AIWorker:
    def __init__(self):
        self.ollama_host = settings.OLLAMA_HOST
        self.running = False

    async def start(self):
        self.running = True
        logger.info("AI worker started")
        while self.running:
            try:
                async with httpx.AsyncClient(timeout=5.0) as client:
                    response = await client.get(f"{self.ollama_host}/api/tags")
                    if response.status_code == 200:
                        models = response.json().get("models", [])
                        logger.debug(f"Ollama available, {len(models)} models found")
            except Exception as e:
                logger.warning(f"Ollama health check failed: {e}")
            await asyncio.sleep(60)

    async def stop(self):
        self.running = False
        logger.info("AI worker stopped")


ai_worker = AIWorker()
