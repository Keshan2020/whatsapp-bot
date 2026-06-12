import uuid
from typing import Optional
from app.core.config import settings as app_settings
from app.core.logging import logger


class VectorStore:
    def __init__(self):
        self.client = None
        self.collection = None
        self.collection_name = app_settings.CHROMA_COLLECTION
        self._in_memory = False
        self._memory_store = {"documents": [], "metadatas": [], "ids": []}
        self._init_client()

    def _init_client(self):
        try:
            import chromadb
            from chromadb.config import Settings
            self.client = chromadb.HttpClient(
                host=app_settings.CHROMA_HOST,
                port=app_settings.CHROMA_PORT,
                settings=Settings(anonymized_telemetry=False),
            )
            self.client.heartbeat()
            self.collection = self.client.get_or_create_collection(
                name=self.collection_name,
                metadata={"hnsw:space": "cosine"},
            )
            logger.info(f"ChromaDB connected at {app_settings.CHROMA_HOST}:{app_settings.CHROMA_PORT}")
        except Exception as e:
            logger.warning(f"ChromaDB not available ({e}), using in-memory fallback")
            self._in_memory = True

    async def add_texts(self, texts: list[str], metadatas: list[dict] = None, ids: list[str] = None):
        try:
            if ids is None:
                ids = [str(uuid.uuid4()) for _ in texts]
            if metadatas is None:
                metadatas = [{} for _ in texts]

            if self.collection is not None and not self._in_memory:
                self.collection.add(documents=texts, metadatas=metadatas, ids=ids)
            else:
                self._memory_store["documents"].extend(texts)
                self._memory_store["metadatas"].extend(metadatas)
                self._memory_store["ids"].extend(ids)
            return True
        except Exception as e:
            logger.error(f"Vector store add failed: {e}")
            return False

    async def search(self, query: str, n_results: int = 5, filter_dict: dict = None):
        try:
            if self.collection is not None and not self._in_memory:
                kwargs = {"query_texts": [query], "n_results": n_results}
                if filter_dict:
                    kwargs["where"] = filter_dict
                return self.collection.query(**kwargs)
            else:
                docs = self._memory_store["documents"]
                metas = self._memory_store["metadatas"]
                ids = self._memory_store["ids"]
                matched_docs = []
                matched_metas = []
                matched_ids = []
                for i in range(len(docs)):
                    if filter_dict:
                        meta = metas[i] if i < len(metas) else {}
                        if not all(meta.get(k) == v for k, v in filter_dict.items()):
                            continue
                    matched_docs.append(docs[i])
                    matched_metas.append(metas[i] if i < len(metas) else {})
                    matched_ids.append(ids[i] if i < len(ids) else "")
                result_count = min(n_results, len(matched_docs))
                return {
                    "documents": [matched_docs[:result_count]],
                    "distances": [[]],
                    "metadatas": [matched_metas[:result_count]],
                    "ids": [matched_ids[:result_count]],
                }
        except Exception as e:
            logger.error(f"Vector store search failed: {e}")
            return None

    async def delete_collection(self):
        try:
            if self.collection is not None and not self._in_memory:
                self.client.delete_collection(self.collection_name)
                self.collection = None
            self._memory_store = {"documents": [], "metadatas": [], "ids": []}
            self._init_client()
            return True
        except Exception as e:
            logger.error(f"Vector store delete failed: {e}")
            return False

    async def count(self) -> int:
        try:
            if self.collection is not None and not self._in_memory:
                return self.collection.count()
            return len(self._memory_store["documents"])
        except Exception as e:
            logger.error(f"Vector store count failed: {e}")
            return 0
