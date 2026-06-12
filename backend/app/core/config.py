import os
import secrets
from typing import List, Optional
from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    PROJECT_NAME: str = "WhatsApp AI Chatbot"
    VERSION: str = "1.0.0"
    API_V1_STR: str = "/api/v1"
    DESCRIPTION: str = "Enterprise AI-Powered WhatsApp Chatbot System"

    POSTGRES_SERVER: str = os.getenv("POSTGRES_SERVER", "localhost")
    POSTGRES_USER: str = os.getenv("POSTGRES_USER", "postgres")
    POSTGRES_PASSWORD: str = os.getenv("POSTGRES_PASSWORD", "")
    POSTGRES_DB: str = os.getenv("POSTGRES_DB", "whatsapp_bot")
    DATABASE_URL: Optional[str] = os.getenv("DATABASE_URL")
    SQLALCHEMY_DATABASE_URI: Optional[str] = None
    USE_SQLITE: bool = os.getenv("USE_SQLITE", "false").lower() == "true"

    @property
    def get_database_url(self) -> str:
        if self.USE_SQLITE:
            return "sqlite+aiosqlite:///./whatsapp_bot.db"
        if self.DATABASE_URL:
            return self.DATABASE_URL
        return f"postgresql+asyncpg://{self.POSTGRES_USER}:{self.POSTGRES_PASSWORD}@{self.POSTGRES_SERVER}/{self.POSTGRES_DB}"

    @property
    def sync_database_url(self) -> str:
        url = self.get_database_url
        if url.startswith("sqlite+aiosqlite://"):
            return url.replace("sqlite+aiosqlite://", "sqlite://")
        if url.startswith("postgresql+asyncpg://"):
            return url.replace("postgresql+asyncpg://", "postgresql://")
        return url

    SECRET_KEY: str = os.getenv("SECRET_KEY", "")
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7

    CHROMA_HOST: str = os.getenv("CHROMA_HOST", "localhost")
    CHROMA_PORT: int = int(os.getenv("CHROMA_PORT", "8000"))
    CHROMA_COLLECTION: str = "whatsapp_memory"

    OLLAMA_HOST: str = os.getenv("OLLAMA_HOST", "http://localhost:11434")
    OLLAMA_MODEL: str = os.getenv("OLLAMA_MODEL", "deepseek-r1:latest")
    OLLAMA_BASE_URL: str = os.getenv("OLLAMA_HOST", "http://localhost:11434")

    WHATSAPP_BRIDGE_URL: str = os.getenv("WHATSAPP_BRIDGE_URL", "http://localhost:3001")
    WHATSAPP_BRIDGE_TOKEN: str = os.getenv("WHATSAPP_BRIDGE_TOKEN", "")

    UPLOAD_DIR: str = os.getenv("UPLOAD_DIR", "./data/uploads")
    MAX_UPLOAD_SIZE: int = 10 * 1024 * 1024
    MAX_IMAGE_SIZE: int = 5 * 1024 * 1024
    MAX_AUDIO_SIZE: int = 25 * 1024 * 1024
    MAX_DOCUMENT_SIZE: int = 50 * 1024 * 1024

    TESSERACT_CMD: str = os.getenv("TESSERACT_CMD", "tesseract")
    WHISPER_MODEL: str = os.getenv("WHISPER_MODEL", "base")
    VISION_MODEL: str = os.getenv("VISION_MODEL", "llava:latest")

    CORS_ORIGINS: List[str] = ["http://localhost:5173", "http://localhost:3000", "http://localhost:8080"]

    N8N_WEBHOOK_URL: Optional[str] = os.getenv("N8N_WEBHOOK_URL")

    RATE_LIMIT_AUTH_MAX: int = int(os.getenv("RATE_LIMIT_AUTH_MAX", "10"))
    RATE_LIMIT_AUTH_WINDOW: int = int(os.getenv("RATE_LIMIT_AUTH_WINDOW", "60"))
    RATE_LIMIT_GENERAL_MAX: int = int(os.getenv("RATE_LIMIT_GENERAL_MAX", "100"))
    RATE_LIMIT_GENERAL_WINDOW: int = int(os.getenv("RATE_LIMIT_GENERAL_WINDOW", "60"))
    RATE_LIMIT_UPLOAD_MAX: int = int(os.getenv("RATE_LIMIT_UPLOAD_MAX", "20"))
    RATE_LIMIT_UPLOAD_WINDOW: int = int(os.getenv("RATE_LIMIT_UPLOAD_WINDOW", "60"))

    class Config:
        case_sensitive = True
        env_file = ".env"
        extra = "ignore"

    def __init__(self, **kwargs):
        super().__init__(**kwargs)
        if not self.SECRET_KEY:
            self.SECRET_KEY = secrets.token_urlsafe(64)
            import warnings
            warnings.warn(
                "No SECRET_KEY set in environment. Generated a temporary key. "
                "This will change on every restart! Set SECRET_KEY in .env for production.",
                RuntimeWarning,
            )


settings = Settings()
