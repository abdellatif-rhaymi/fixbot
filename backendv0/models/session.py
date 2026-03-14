from pydantic import BaseModel, Field
from typing import Optional, Dict, Any, List
from datetime import datetime
from enum import Enum


class SessionStatus(str, Enum):
    IDLE = "idle"
    CONNECTING = "connecting"
    ACTIVE = "active"
    PAUSED = "paused"
    ERROR = "error"
    CLOSED = "closed"


class FixBotSession(BaseModel):
    id: str = Field(..., description="Unique session ID")
    user_id: str = Field(..., description="User identifier")
    status: SessionStatus = SessionStatus.IDLE
    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)
    ended_at: Optional[datetime] = None
    
    # Connection info
    websocket_id: Optional[str] = None
    client_info: Dict[str, Any] = Field(default_factory=dict)
    
    # Current context
    current_url: Optional[str] = None
    last_screenshot: Optional[str] = None  # base64
    detected_errors: List[Dict[str, Any]] = Field(default_factory=list)
    
    # Annotation state
    active_annotations: List[str] = Field(default_factory=list)
    current_highlight: Optional[Dict[str, Any]] = None
    
    # Conversation history
    message_count: int = 0
    last_user_message: Optional[str] = None
    last_agent_message: Optional[str] = None
    
    class Config:
        json_encoders = {
            datetime: lambda v: v.isoformat()
        }


class SessionManager:
    def __init__(self):
        self._sessions: Dict[str, FixBotSession] = {}
    
    def create_session(self, user_id: str, session_id: Optional[str] = None) -> FixBotSession:
        from uuid import uuid4
        
        sid = session_id or f"sess_{uuid4().hex[:12]}"
        session = FixBotSession(
            id=sid,
            user_id=user_id,
            status=SessionStatus.CONNECTING
        )
        self._sessions[sid] = session
        return session
    
    def get_session(self, session_id: str) -> Optional[FixBotSession]:
        return self._sessions.get(session_id)
    
    def update_session(self, session_id: str, **updates) -> Optional[FixBotSession]:
        if session := self._sessions.get(session_id):
            for key, value in updates.items():
                if hasattr(session, key):
                    setattr(session, key, value)
            session.updated_at = datetime.utcnow()
            return session
        return None
    
    def end_session(self, session_id: str) -> bool:
        if session := self._sessions.get(session_id):
            session.status = SessionStatus.CLOSED
            session.ended_at = datetime.utcnow()
            return True
        return False
    
    def list_active_sessions(self) -> List[FixBotSession]:
        return [
            s for s in self._sessions.values() 
            if s.status in [SessionStatus.ACTIVE, SessionStatus.CONNECTING]
        ]
    
    def cleanup_expired(self, max_age_seconds: int = 1800) -> int:
        """Remove expired sessions. Returns count removed."""
        now = datetime.utcnow()
        expired = [
            sid for sid, s in self._sessions.items()
            if s.status == SessionStatus.CLOSED 
            or (now - s.updated_at).seconds > max_age_seconds
        ]
        for sid in expired:
            del self._sessions[sid]
        return len(expired)


# Global instance
session_manager = SessionManager()