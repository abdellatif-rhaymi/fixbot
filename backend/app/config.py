"""
Configuration centralisée FixBot Backend
"""
from pydantic_settings import BaseSettings
from functools import lru_cache
from typing import Optional
import os


class Settings(BaseSettings):
    """Configuration application"""
    
    # Google Cloud
    GOOGLE_CLOUD_PROJECT: str = "FixBot"
    GOOGLE_CLOUD_LOCATION: str = "us-central1"
    GOOGLE_APPLICATION_CREDENTIALS: Optional[str] = None
    
    # Gemini API
    GOOGLE_API_KEY: str
    FIXBOT_MODEL: str = "gemini-2.5-flash-native-audio-preview-12-2025"
    
    # Application
    APP_NAME: str = "fixbot-developer"
    APP_VERSION: str = "1.0.0"
    DEBUG: bool = False
    LOG_LEVEL: str = "INFO"
    
    # Server
    HOST: str = "0.0.0.0"
    PORT: int = 8080
    
    # WebSocket
    WS_PING_INTERVAL: int = 20
    WS_PING_TIMEOUT: int = 20
    MAX_SESSION_DURATION: int = 3600  # 1 heure
    
    # Redis (pour sessions temps réel)
    REDIS_HOST: str = "localhost"
    REDIS_PORT: int = 6379
    REDIS_DB: int = 0
    REDIS_PASSWORD: Optional[str] = None
    
    # Firestore (pour mémoire long terme)
    FIRESTORE_PROJECT: Optional[str] = None  # Défaut: GOOGLE_CLOUD_PROJECT
    FIRESTORE_DATABASE: str = "(default)"
    
    # RAG / Vector Search
    VECTOR_SEARCH_INDEX_ENDPOINT: Optional[str] = None
    VECTOR_SEARCH_INDEX: Optional[str] = None
    EMBEDDING_MODEL: str = "text-embedding-005"
    
    # Agent Engine
    AGENT_ENGINE_MIN_INSTANCES: int = 1
    AGENT_ENGINE_MAX_INSTANCES: int = 10
    
    class Config:
        env_file = ".env"
        env_file_encoding = "utf-8"
        case_sensitive = True
    
    @property
    def redis_url(self) -> str:
        """URL Redis complète"""
        auth = f":{self.REDIS_PASSWORD}@" if self.REDIS_PASSWORD else ""
        return f"redis://{auth}{self.REDIS_HOST}:{self.REDIS_PORT}/{self.REDIS_DB}"
    
    @property
    def firestore_project_id(self) -> str:
        """Projet Firestore"""
        return self.FIRESTORE_PROJECT or self.GOOGLE_CLOUD_PROJECT


@lru_cache()
def get_settings() -> Settings:
    """Retourne instance singleton des settings"""
    return Settings()


settings = get_settings()