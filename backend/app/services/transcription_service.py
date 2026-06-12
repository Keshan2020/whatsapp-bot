import os
import asyncio
from io import BytesIO
from typing import Optional
from app.core.config import settings
from app.core.logging import logger

try:
    import whisper
    HAS_LOCAL_WHISPER = True
except ImportError:
    HAS_LOCAL_WHISPER = False


class TranscriptionService:
    def __init__(self):
        self._model = None
        self._model_name = settings.WHISPER_MODEL

    async def _load_model(self):
        if self._model is not None:
            return True
        if not HAS_LOCAL_WHISPER:
            return False
        try:
            loop = asyncio.get_event_loop()
            self._model = await loop.run_in_executor(
                None, whisper.load_model, self._model_name
            )
            logger.info(f"Whisper model '{self._model_name}' loaded")
            return True
        except Exception as e:
            logger.error(f"Failed to load Whisper model: {e}")
            return False

    async def transcribe(
        self,
        audio_data: bytes,
        language: Optional[str] = None,
        task: str = "transcribe",
    ) -> dict:
        loaded = await self._load_model()
        if not loaded:
            return await self._transcribe_via_api(audio_data, language)

        try:
            import tempfile
            loop = asyncio.get_event_loop()

            with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as tmp:
                tmp.write(audio_data)
                tmp_path = tmp.name

            try:
                options = {"task": task}
                if language:
                    options["language"] = language

                result = await loop.run_in_executor(
                    None,
                    lambda: self._model.transcribe(tmp_path, **options)
                )

                segments = []
                for seg in result.get("segments", []):
                    segments.append({
                        "start": round(seg.get("start", 0), 2),
                        "end": round(seg.get("end", 0), 2),
                        "text": seg.get("text", "").strip(),
                    })

                return {
                    "success": True,
                    "text": result.get("text", "").strip(),
                    "language": result.get("language", language or "unknown"),
                    "segments": segments,
                    "duration": round(result.get("segments", [{}])[-1].get("end", 0), 2) if result.get("segments") else 0,
                    "method": "local_whisper",
                }
            finally:
                if os.path.exists(tmp_path):
                    os.unlink(tmp_path)

        except Exception as e:
            logger.error(f"Whisper transcription failed: {e}")
            return await self._transcribe_via_api(audio_data, language)

    async def _transcribe_via_api(self, audio_data: bytes, language: Optional[str] = None) -> dict:
        try:
            import httpx
            from app.core.config import settings

            ollama_host = settings.OLLAMA_HOST.rstrip("/")
            url = f"{ollama_host}/api/transcribe"

            async with httpx.AsyncClient(timeout=120.0) as client:
                files = {"file": ("audio.wav", audio_data, "audio/wav")}
                params = {}
                if language:
                    params["language"] = language
                response = await client.post(url, files=files, params=params)
                if response.status_code == 200:
                    data = response.json()
                    return {
                        "success": True,
                        "text": data.get("text", "").strip(),
                        "language": data.get("language", language or "unknown"),
                        "segments": data.get("segments", []),
                        "method": "ollama_api",
                    }

            logger.warning("Ollama transcription API not available")
            return {
                "success": False,
                "text": "",
                "error": "Whisper not installed and Ollama transcription unavailable. Install: pip install openai-whisper",
            }
        except ImportError:
            return {
                "success": False,
                "text": "",
                "error": "Neither local Whisper nor Ollama transcription available",
            }
        except Exception as e:
            return {
                "success": False,
                "text": "",
                "error": str(e),
            }

    async def translate(self, audio_data: bytes, language: Optional[str] = None) -> dict:
        return await self.transcribe(audio_data, language or "en", task="translate")


transcription_service = TranscriptionService()