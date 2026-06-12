from datetime import datetime
from pydantic import BaseModel
from typing import Optional


class AISettingBase(BaseModel):
    name: str = "Default AI Config"
    provider: str = "ollama"
    model_name: str = "deepseek-r1:latest"
    api_key: Optional[str] = None
    api_base_url: Optional[str] = None
    system_prompt: str = "You are a helpful WhatsApp assistant. Be concise and friendly."
    temperature: float = 0.7
    max_tokens: int = 512
    top_p: float = 0.9
    frequency_penalty: float = 0.0
    presence_penalty: float = 0.0
    context_memory_count: int = 10
    use_vector_memory: bool = True
    auto_reply_enabled: bool = True
    working_hours_only: bool = False
    working_hours_start: str = "09:00"
    working_hours_end: str = "18:00"
    timezone: str = "UTC"
    language: str = "en"
    max_message_length: int = 4096
    ignore_prefixes: Optional[str] = None


class AISettingCreate(AISettingBase):
    pass


class AISettingUpdate(BaseModel):
    name: Optional[str] = None
    provider: Optional[str] = None
    model_name: Optional[str] = None
    api_key: Optional[str] = None
    api_base_url: Optional[str] = None
    system_prompt: Optional[str] = None
    temperature: Optional[float] = None
    max_tokens: Optional[int] = None
    top_p: Optional[float] = None
    frequency_penalty: Optional[float] = None
    presence_penalty: Optional[float] = None
    context_memory_count: Optional[int] = None
    use_vector_memory: Optional[bool] = None
    auto_reply_enabled: Optional[bool] = None
    working_hours_only: Optional[bool] = None
    working_hours_start: Optional[str] = None
    working_hours_end: Optional[str] = None
    timezone: Optional[str] = None
    language: Optional[str] = None
    max_message_length: Optional[int] = None
    ignore_prefixes: Optional[str] = None
    is_active: Optional[bool] = None


class AISettingResponse(AISettingBase):
    id: int
    is_active: bool
    uuid: str
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class ChatRequest(BaseModel):
    message: str
    conversation_id: int
    contact_id: int
    stream: bool = False


class ChatResponse(BaseModel):
    reply: str
    sources: list[str] = []


class MemoryRequest(BaseModel):
    contact_id: int
    query: Optional[str] = None


class MemoryResponse(BaseModel):
    memories: list[dict]
    count: int = 0


class FAQRequest(BaseModel):
    message: str
    faq_items: list[dict] = []


class OllamaHealthResponse(BaseModel):
    available: bool
    models: list[str] = []
    error: Optional[str] = None
