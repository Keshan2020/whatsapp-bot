import json
import hashlib
import asyncio
from datetime import datetime, timezone
from typing import Optional, AsyncGenerator
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
import httpx

from app.core.config import settings
from app.core.logging import logger
from app.models.ai_setting import AISetting, AIProvider
from app.models.conversation import Conversation, Message
from app.models.contact import Contact
from app.services.prompt_manager import prompt_manager
from app.services.context_memory import ContextMemory


class ResponseCache:
    def __init__(self, ttl: int = 300, max_size: int = 500):
        self._cache = {}
        self._ttl = ttl
        self._max_size = max_size

    def _make_key(self, message: str, config_id: int, contact_id: int) -> str:
        raw = f"{message}:{config_id}:{contact_id}"
        return hashlib.md5(raw.encode()).hexdigest()

    def get(self, message: str, config_id: int, contact_id: int) -> Optional[str]:
        key = self._make_key(message, config_id, contact_id)
        entry = self._cache.get(key)
        if entry:
            age = (datetime.now(timezone.utc) - entry["ts"]).total_seconds()
            if age < self._ttl:
                return entry["reply"]
            del self._cache[key]
        return None

    def set(self, message: str, config_id: int, contact_id: int, reply: str):
        if len(self._cache) >= self._max_size:
            oldest = min(self._cache.keys(), key=lambda k: self._cache[k]["ts"])
            del self._cache[oldest]
        key = self._make_key(message, config_id, contact_id)
        self._cache[key] = {"reply": reply, "ts": datetime.now(timezone.utc)}

    def invalidate_contact(self, contact_id: int):
        keys_to_delete = [
            k for k, v in self._cache.items()
            if k.endswith(f":{contact_id}")
        ]
        for k in keys_to_delete:
            del self._cache[k]

    def clear(self):
        self._cache.clear()


response_cache = ResponseCache()


class AIService:
    def __init__(self, db: AsyncSession):
        self.db = db
        self.ollama_host = settings.OLLAMA_HOST.rstrip("/")
        self.context_memory = ContextMemory(db)

    async def get_active_config(self) -> AISetting:
        result = await self.db.execute(
            select(AISetting).where(AISetting.is_active == True).limit(1)
        )
        config = result.scalar_one_or_none()
        if not config:
            config = AISetting()
            self.db.add(config)
            await self.db.commit()
            await self.db.refresh(config)
        return config

    async def generate_reply(
        self,
        message: str,
        conversation_id: int,
        contact_id: int,
        stream: bool = False,
    ) -> str | AsyncGenerator[str, None]:
        config = await self.get_active_config()

        if not config.auto_reply_enabled:
            return ""

        if not await self._check_business_hours(config):
            return "Maaf, saat ini di luar jam operasional. Kami akan merespon pesan Anda saat jam kerja."

        cached = response_cache.get(message, config.id, contact_id)
        if cached:
            logger.debug("Returning cached response")
            return cached

        chat_history = await self._get_conversation_history(conversation_id, config.context_memory_count)
        contact = await self._get_contact(contact_id)
        contact_info = self._build_contact_info(contact)

        memories = []
        if config.use_vector_memory:
            memories = await self.context_memory.search_memories(
                message, contact_id=contact_id, n_results=3
            )

        messages = prompt_manager.build_messages(
            user_message=message,
            system_prompt=config.system_prompt,
            chat_history=chat_history,
            contact_info=contact_info,
            memories=memories,
            language=config.language,
        )

        messages = prompt_manager.truncate_history(messages)

        if stream:
            return self._stream_response(messages, config, message, contact_id, conversation_id)

        reply = await self._call_ollama_with_retry(messages, config)
        reply = prompt_manager.clean_response(reply)

        if reply:
            response_cache.set(message, config.id, contact_id, reply)
            await self.context_memory.store_conversation(
                contact_id, conversation_id, message, reply
            )

        return reply

    async def _stream_response(
        self,
        messages: list[dict],
        config: AISetting,
        original_message: str,
        contact_id: int,
        conversation_id: int,
    ) -> AsyncGenerator[str, None]:
        url = f"{self.ollama_host}/api/chat"
        payload = {
            "model": config.model_name,
            "messages": messages,
            "stream": True,
            "options": {
                "temperature": config.temperature,
                "top_p": config.top_p,
                "max_tokens": config.max_tokens,
                "frequency_penalty": config.frequency_penalty,
                "presence_penalty": config.presence_penalty,
            },
        }

        full_reply = ""
        try:
            async with httpx.AsyncClient(timeout=120.0) as client:
                async with client.stream("POST", url, json=payload) as response:
                    response.raise_for_status()
                    async for line in response.aiter_lines():
                        if line.strip():
                            try:
                                data = json.loads(line)
                                chunk = data.get("message", {}).get("content", "")
                                if chunk:
                                    full_reply += chunk
                                    yield chunk
                                if data.get("done"):
                                    break
                            except json.JSONDecodeError:
                                continue
        except Exception as e:
            logger.error(f"Stream error: {e}")
            yield f"\n\n[Error: {str(e)}]"

        if full_reply:
            full_reply = prompt_manager.clean_response(full_reply)
            response_cache.set(original_message, config.id, contact_id, full_reply)
            await self.context_memory.store_conversation(
                contact_id, conversation_id, original_message, full_reply
            )

    async def _call_ollama_with_retry(
        self,
        messages: list[dict],
        config: AISetting,
        max_retries: int = 2,
    ) -> str:
        last_error = None
        for attempt in range(max_retries + 1):
            try:
                return await self._call_ollama(messages, config)
            except httpx.TimeoutException as e:
                last_error = e
                logger.warning(f"Ollama timeout (attempt {attempt + 1}/{max_retries + 1})")
                if attempt < max_retries:
                    await asyncio.sleep(2 ** attempt)
            except httpx.HTTPStatusError as e:
                if e.response.status_code >= 500 and attempt < max_retries:
                    last_error = e
                    logger.warning(f"Ollama server error (attempt {attempt + 1}/{max_retries + 1})")
                    await asyncio.sleep(2 ** attempt)
                else:
                    raise
            except Exception as e:
                last_error = e
                logger.error(f"Ollama call failed: {e}")
                if attempt < max_retries:
                    await asyncio.sleep(2 ** attempt)
                else:
                    break

        logger.error(f"All Ollama attempts failed: {last_error}")
        fallback = await self._try_fallback_model(messages, config)
        if fallback:
            return fallback
        return "Maaf, saya mengalami kendala teknis. Silakan coba lagi nanti."

    async def _call_ollama(self, messages: list[dict], config: AISetting) -> str:
        url = f"{self.ollama_host}/api/chat"
        payload = {
            "model": config.model_name,
            "messages": messages,
            "stream": False,
            "options": {
                "temperature": config.temperature,
                "top_p": config.top_p,
                "max_tokens": config.max_tokens,
                "frequency_penalty": config.frequency_penalty,
                "presence_penalty": config.presence_penalty,
            },
        }

        async with httpx.AsyncClient(timeout=120.0) as client:
            response = await client.post(url, json=payload)
            response.raise_for_status()
            result = response.json()
            return result.get("message", {}).get("content", "")

    async def _try_fallback_model(self, messages: list[dict], config: AISetting) -> Optional[str]:
        fallback_models = ["llama3.2:latest", "mistral:latest", "qwen2.5:latest"]
        if config.model_name in fallback_models:
            fallback_models = [m for m in fallback_models if m != config.model_name]

        for model in fallback_models:
            try:
                logger.info(f"Trying fallback model: {model}")
                url = f"{self.ollama_host}/api/chat"
                payload = {
                    "model": model,
                    "messages": messages,
                    "stream": False,
                    "options": {
                        "temperature": config.temperature,
                        "top_p": config.top_p,
                        "max_tokens": config.max_tokens,
                    },
                }
                async with httpx.AsyncClient(timeout=30.0) as client:
                    response = await client.post(url, json=payload)
                    response.raise_for_status()
                    result = response.json()
                    reply = result.get("message", {}).get("content", "")
                    if reply:
                        logger.info(f"Fallback model {model} succeeded")
                        return reply
            except Exception as e:
                logger.warning(f"Fallback model {model} failed: {e}")
                continue
        return None

    async def _get_conversation_history(self, conversation_id: int, limit: int = 10) -> list[dict]:
        try:
            result = await self.db.execute(
                select(Message)
                .where(Message.conversation_id == conversation_id)
                .order_by(Message.created_at.desc())
                .limit(limit)
            )
            messages = result.scalars().all()
            history = []
            for msg in reversed(messages):
                history.append({
                    "content": msg.content or "",
                    "is_from_bot": msg.is_from_bot,
                    "message_type": msg.message_type.value if hasattr(msg.message_type, 'value') else str(msg.message_type),
                    "created_at": msg.created_at.isoformat() if msg.created_at else None,
                })
            return history
        except Exception as e:
            logger.error(f"Failed to get conversation history: {e}")
            return []

    async def _get_contact(self, contact_id: int) -> Optional[Contact]:
        try:
            result = await self.db.execute(select(Contact).where(Contact.id == contact_id))
            return result.scalar_one_or_none()
        except Exception as e:
            logger.error(f"Failed to get contact: {e}")
            return None

    def _build_contact_info(self, contact: Optional[Contact]) -> Optional[dict]:
        if not contact:
            return None
        return {
            "name": contact.name or contact.push_name or "",
            "language": contact.language or "en",
            "is_business": contact.is_business,
            "total_messages": contact.total_messages,
            "last_message_at": contact.last_message_at.isoformat() if contact.last_message_at else None,
            "tags": contact.tags or "",
            "notes": contact.notes or "",
        }

    async def _check_business_hours(self, config: AISetting) -> bool:
        if not config.working_hours_only:
            return True
        try:
            now = datetime.now(timezone.utc)
            start_parts = config.working_hours_start.split(":")
            end_parts = config.working_hours_end.split(":")
            start_min = int(start_parts[0]) * 60 + int(start_parts[1])
            end_min = int(end_parts[0]) * 60 + int(end_parts[1])
            current_min = now.hour * 60 + now.minute
            return start_min <= current_min <= end_min
        except Exception:
            return True

    async def store_memory(
        self,
        message: str,
        reply: str,
        contact_id: int,
        conversation_id: int,
    ) -> bool:
        return await self.context_memory.store_conversation(
            contact_id, conversation_id, message, reply
        )

    async def generate_faq_reply(self, message: str, faq_data: list[dict]) -> str:
        config = await self.get_active_config()
        system_prompt = prompt_manager.get_system_prompt("faq", config.system_prompt)

        faq_context = "\n".join([
            f"Q: {item.get('question', '')}\nA: {item.get('answer', '')}"
            for item in faq_data[:10]
        ])

        messages = [
            {"role": "system", "content": system_prompt},
            {"role": "system", "content": f"Knowledge Base:\n{faq_context}"},
            {"role": "user", "content": message},
        ]

        return await self._call_ollama_with_retry(messages, config)

    async def check_ollama_health(self) -> dict:
        try:
            async with httpx.AsyncClient(timeout=5.0) as client:
                response = await client.get(f"{self.ollama_host}/api/tags")
                if response.status_code == 200:
                    models = response.json().get("models", [])
                    return {"available": True, "models": [m["name"] for m in models]}
                return {"available": False, "error": f"HTTP {response.status_code}"}
        except Exception as e:
            return {"available": False, "error": str(e)}
