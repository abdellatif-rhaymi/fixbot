from pydantic_settings import BaseSettings
from typing import Optional


class Settings(BaseSettings):
    # Google Cloud
    google_cloud_project: str = "FixBot"  # Ajoute une valeur par défaut vide
    google_cloud_location: str = "us-central1"
    google_application_credentials: Optional[str] = None
    
    # API Keys
    google_api_key: Optional[str] = None  # ← AJOUTE CETTE LIGNE
    
    # FixBot Configuration
    fixbot_model: str = "gemini-2.5-flash-native-audio-preview-12-2025"
    session_timeout_seconds: int = 1800  # 30 minutes
    max_concurrent_sessions: int = 100
    
    # WebSocket
    websocket_host: str = "0.0.0.0"
    websocket_port: int = 8000
    
    # Logging
    log_level: str = "INFO"
    
    class Config:
        env_file = ".env"
        env_file_encoding = "utf-8"
        extra = "ignore"  # ← AJOUTE CECI pour ignorer les champs extra dans .env


settings = Settings()