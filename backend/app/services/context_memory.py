import uuid
from datetime import datetime, timezone
from typing import Optional
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, desc, func
from app.core.logging import logger
from app.core.config import settings
from app.models.chatbot_memory import ChatbotMemory, MemoryType, MemorySource
from app.chroma.vector_store import VectorStore


class ContextMemory:
    def __init__(self, db: AsyncSession):
        self.db = db
        self.vector_store = VectorStore()

    async def store_conversation(
        self,
        contact_id: int,
        conversation_id: int,
        user_message: str,
        bot_reply: str,
        importance: float = 0.5,
    ) -> bool:
        try:
            memory = ChatbotMemory(
                contact_id=contact_id,
                conversation_id=conversation_id,
                memory_type=MemoryType.SHORT_TERM,
                source=MemorySource.CONVERSATION,
                key=f"conv_{conversation_id}",
                content=f"User: {user_message}\nAssistant: {bot_reply}",
                importance=importance,
                decay_factor=1.0,
                is_active=True,
            )
            self.db.add(memory)
            await self.db.commit()

            await self.vector_store.add_texts(
                texts=[f"User: {user_message}\nAssistant: {bot_reply}"],
                metadatas=[{
                    "contact_id": str(contact_id),
                    "conversation_id": str(conversation_id),
                    "timestamp": str(datetime.now(timezone.utc)),
                    "type": "conversation",
                }],
                ids=[str(uuid.uuid4())],
            )

            return True
        except Exception as e:
            logger.error(f"Failed to store conversation memory: {e}")
            return False

    async def store_knowledge(
        self,
        contact_id: Optional[int],
        key: str,
        content: str,
        memory_type: MemoryType = MemoryType.LONG_TERM,
    ) -> bool:
        try:
            memory = ChatbotMemory(
                contact_id=contact_id,
                memory_type=memory_type,
                source=MemorySource.MANUAL,
                key=key,
                content=content,
                importance=1.0,
                decay_factor=0.5,
                is_active=True,
            )
            self.db.add(memory)
            await self.db.commit()

            meta = {"type": "knowledge", "key": key}
            if contact_id:
                meta["contact_id"] = str(contact_id)
            await self.vector_store.add_texts(
                texts=[content],
                metadatas=[meta],
                ids=[str(uuid.uuid4())],
            )
            return True
        except Exception as e:
            logger.error(f"Failed to store knowledge: {e}")
            return False

    async def get_recent_memories(
        self,
        contact_id: int,
        limit: int = 5,
    ) -> list[ChatbotMemory]:
        try:
            result = await self.db.execute(
                select(ChatbotMemory)
                .where(
                    ChatbotMemory.contact_id == contact_id,
                    ChatbotMemory.is_active == True,
                )
                .order_by(desc(ChatbotMemory.importance), desc(ChatbotMemory.created_at))
                .limit(limit)
            )
            return list(result.scalars().all())
        except Exception as e:
            logger.error(f"Failed to get memories: {e}")
            return []

    async def search_memories(
        self,
        query: str,
        contact_id: Optional[int] = None,
        n_results: int = 3,
    ) -> list[dict]:
        try:
            filter_dict = None
            if contact_id:
                filter_dict = {"contact_id": str(contact_id)}

            results = await self.vector_store.search(
                query,
                n_results=n_results,
                filter_dict=filter_dict,
            )

            if results and results.get("documents"):
                docs_list = results["documents"][0] if results["documents"] else []
                dists_list = results.get("distances", [[]])[0] if results.get("distances") and results["distances"][0] else []
                metas_list = results.get("metadatas", [[]])[0] if results.get("metadatas") and results["metadatas"][0] else []
                memories = []
                for i, doc in enumerate(docs_list):
                    memories.append({
                        "document": doc,
                        "score": dists_list[i] if i < len(dists_list) else None,
                        "metadata": metas_list[i] if i < len(metas_list) else {},
                    })
                return memories
            return []
        except Exception as e:
            logger.error(f"Failed to search memories: {e}")
            return []

    async def update_importance(self, memory_id: int, importance: float) -> bool:
        try:
            result = await self.db.execute(
                select(ChatbotMemory).where(ChatbotMemory.id == memory_id)
            )
            memory = result.scalar_one_or_none()
            if memory:
                memory.importance = importance
                memory.last_accessed_at = datetime.now(timezone.utc)
                memory.access_count += 1
                await self.db.commit()
                return True
            return False
        except Exception as e:
            logger.error(f"Failed to update memory importance: {e}")
            return False

    async def decay_memories(self, contact_id: Optional[int] = None) -> int:
        try:
            query = select(ChatbotMemory).where(ChatbotMemory.is_active == True)
            if contact_id:
                query = query.where(ChatbotMemory.contact_id == contact_id)

            result = await self.db.execute(query)
            memories = result.scalars().all()
            decayed = 0

            for mem in memories:
                mem.importance *= mem.decay_factor
                mem.access_count += 1
                if mem.importance < 0.1:
                    mem.is_active = False
                    decayed += 1

            await self.db.commit()
            return decayed
        except Exception as e:
            logger.error(f"Failed to decay memories: {e}")
            return 0

    async def get_memory_count(self, contact_id: Optional[int] = None) -> int:
        try:
            query = select(func.count(ChatbotMemory.id)).where(ChatbotMemory.is_active == True)
            if contact_id:
                query = query.where(ChatbotMemory.contact_id == contact_id)
            result = await self.db.execute(query)
            return result.scalar() or 0
        except Exception as e:
            logger.error(f"Failed to count memories: {e}")
            return 0

    async def summarize_memories(self, contact_id: int) -> Optional[str]:
        try:
            memories = await self.get_recent_memories(contact_id, limit=20)
            if not memories:
                return None

            texts = []
            for mem in memories:
                texts.append(mem.content)

            combined = "\n".join(texts)
            if len(combined) > 2000:
                combined = combined[:2000] + "..."

            return combined
        except Exception as e:
            logger.error(f"Failed to summarize memories: {e}")
            return None

    async def clear_contact_memories(self, contact_id: int) -> bool:
        try:
            result = await self.db.execute(
                select(ChatbotMemory).where(ChatbotMemory.contact_id == contact_id)
            )
            memories = result.scalars().all()
            for mem in memories:
                mem.is_active = False
            await self.db.commit()

            await self.vector_store.delete_collection()
            return True
        except Exception as e:
            logger.error(f"Failed to clear memories: {e}")
            return False
