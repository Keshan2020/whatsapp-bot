import base64
import json
from io import BytesIO
from typing import Optional
from app.core.config import settings
from app.core.logging import logger

try:
    from PIL import Image
    HAS_PIL = True
except ImportError:
    HAS_PIL = False
    Image = None


class VisionService:
    def __init__(self):
        self.ollama_host = settings.OLLAMA_HOST.rstrip("/")

    async def analyze_image(self, image_data: bytes, prompt: str = "Describe this image in detail.") -> dict:
        if not HAS_PIL:
            return {"success": False, "description": "", "error": "Pillow is required for image processing. Install: pip install Pillow"}

        try:
            import httpx

            base64_image = base64.b64encode(image_data).decode("utf-8")

            img = Image.open(BytesIO(image_data))
            width, height = img.size
            img_format = img.format or "JPEG"

            vision_model = settings.VISION_MODEL
            url = f"{self.ollama_host}/api/chat"

            payload = {
                "model": vision_model,
                "messages": [
                    {
                        "role": "user",
                        "content": prompt,
                        "images": [base64_image],
                    }
                ],
                "stream": False,
                "options": {"temperature": 0.3, "max_tokens": 1024},
            }

            async with httpx.AsyncClient(timeout=120.0) as client:
                response = await client.post(url, json=payload)
                response.raise_for_status()
                result = response.json()

            description = result.get("message", {}).get("content", "")

            return {
                "success": True,
                "description": description.strip(),
                "width": width,
                "height": height,
                "format": img_format,
                "model_used": vision_model,
            }

        except httpx.HTTPStatusError as e:
            if e.response.status_code == 404:
                error_msg = f"Vision model '{settings.VISION_MODEL}' not found. Pull it: ollama pull {settings.VISION_MODEL}"
            else:
                error_msg = str(e)
            logger.error(f"Vision API error: {error_msg}")
            return {"success": False, "description": "", "error": error_msg}
        except Exception as e:
            logger.error(f"Image analysis failed: {e}")
            return {"success": False, "description": "", "error": str(e)}

    async def describe_image(self, image_data: bytes) -> dict:
        prompt = "Describe this image in detail. Include objects, people, text, colors, and any notable elements."
        return await self.analyze_image(image_data, prompt)

    async def extract_text_from_image(self, image_data: bytes) -> dict:
        prompt = "Extract and transcribe all text visible in this image exactly as written."
        return await self.analyze_image(image_data, prompt)


vision_service = VisionService()