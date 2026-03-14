"""
Gestionnaire de sessions utilisateur
Combine Redis (temps réel) et Firestore (persistance)
"""
import asyncio
import json
import logging
import uuid
from datetime import datetime, timedelta
from typing import Optional, Dict, Any, List
from dataclasses import dataclass, asdict

import redis.asyncio as redis
from google.cloud import firestore

from app.config import settings


logger = logging.getLogger(__name__)


@dataclass
class UserContext:
    """Contexte utilisateur"""
    user_id: str
    email: Optional[str] = None
    role: str = "user"
    department: Optional[str] = None
    skill_level: str = "intermediate"  # beginner, intermediate, advanced
    preferences: Dict[str, Any] = None
    common_issues: List[Dict] = None
    session_count: int = 0
    
    def __post_init__(self):
        if self.preferences is None:
            self.preferences = {}
        if self.common_issues is None:
            self.common_issues = []


@dataclass
class SessionState:
    """État d'une session"""
    session_id: str
    user_id: str
    created_at: datetime
    last_activity: datetime
    status: str  # active, paused, closed
    context: Dict[str, Any]  # Contexte conversationnel
    screen_context: Optional[str] = None  # URL/page actuelle
    gemini_session_id: Optional[str] = None
    
    def to_dict(self) -> Dict:
        return {
            "session_id": self.session_id,
            "user_id": self.user_id,
            "created_at": self.created_at.isoformat(),
            "last_activity": self.last_activity.isoformat(),
            "status": self.status,
            "context": self.context,
            "screen_context": self.screen_context,
            "gemini_session_id": self.gemini_session_id
        }


class SessionManager:
    """
    Gestionnaire de sessions hybride
    - Redis: Cache temps réel, TTL court
    - Firestore: Persistance long terme
    """
    
    def __init__(self):
        self.redis: Optional[redis.Redis] = None
        self.firestore: Optional[firestore.AsyncClient] = None
        self._initialized = False
    
    async def initialize(self):
        """Initialise les connexions"""
        if self._initialized:
            return
        
        # Redis
        try:
            self.redis = redis.from_url(
                settings.redis_url,
                encoding="utf-8",
                decode_responses=True
            )
            await self.redis.ping()
            logger.info("✅ Connexion Redis OK")
        except Exception as e:
            logger.warning(f"⚠️ Redis non disponible: {e}")
            self.redis = None
        
        # Firestore
        try:
            self.firestore = firestore.AsyncClient(
                project=settings.firestore_project_id,
                database=settings.FIRESTORE_DATABASE
            )
            logger.info("✅ Connexion Firestore OK")
        except Exception as e:
            logger.warning(f"⚠️ Firestore non disponible: {e}")
            self.firestore = None
        
        self._initialized = True
    
    async def create_session(
        self,
        user_id: str,
        initial_context: Optional[Dict] = None
    ) -> SessionState:
        """Crée nouvelle session"""
        await self.initialize()
        
        session_id = str(uuid.uuid4())
        now = datetime.utcnow()
        
        session = SessionState(
            session_id=session_id,
            user_id=user_id,
            created_at=now,
            last_activity=now,
            status="active",
            context=initial_context or {},
            screen_context=None,
            gemini_session_id=None
        )
        
        # Sauvegarde Redis (TTL 1 heure)
        if self.redis:
            await self.redis.setex(
                f"session:{session_id}",
                settings.MAX_SESSION_DURATION,
                json.dumps(session.to_dict())
            )
        
        # Sauvegarde Firestore
        if self.firestore:
            await self.firestore.collection("sessions").document(session_id).set({
                **session.to_dict(),
                "events": []
            })
        
        # Mise à jour compteur sessions utilisateur
        await self._increment_user_session_count(user_id)
        
        logger.info(f"Session créée: {session_id} pour user {user_id}")
        return session
    
    async def get_session(self, session_id: str) -> Optional[SessionState]:
        """Récupère session"""
        await self.initialize()
        
        # Essayer Redis d'abord
        if self.redis:
            data = await self.redis.get(f"session:{session_id}")
            if data:
                dict_data = json.loads(data)
                return self._dict_to_session(dict_data)
        
        # Fallback Firestore
        if self.firestore:
            doc = await self.firestore.collection("sessions").document(session_id).get()
            if doc.exists:
                return self._dict_to_session(doc.to_dict())
        
        return None
    
    async def update_session(
        self,
        session_id: str,
        updates: Dict[str, Any]
    ) -> Optional[SessionState]:
        """Met à jour session"""
        session = await self.get_session(session_id)
        if not session:
            return None
        
        # Appliquer updates
        for key, value in updates.items():
            if hasattr(session, key):
                setattr(session, key, value)
        
        session.last_activity = datetime.utcnow()
        
        # Sauvegarde
        if self.redis:
            await self.redis.setex(
                f"session:{session_id}",
                settings.MAX_SESSION_DURATION,
                json.dumps(session.to_dict())
            )
        
        if self.firestore:
            await self.firestore.collection("sessions").document(session_id).update({
                **updates,
                "last_activity": session.last_activity.isoformat()
            })
        
        return session
    
    async def add_session_event(
        self,
        session_id: str,
        event_type: str,
        event_data: Dict
    ):
        """Ajoute événement à l'historique"""
        if not self.firestore:
            return
        
        event = {
            "type": event_type,
            "timestamp": datetime.utcnow().isoformat(),
            "data": event_data
        }
        
        await self.firestore.collection("sessions").document(session_id).collection("events").add(event)
    
    async def get_user_context(self, user_id: str) -> UserContext:
        """Récupère ou crée contexte utilisateur"""
        await self.initialize()
        
        if self.firestore:
            doc = await self.firestore.collection("users").document(user_id).get()
            if doc.exists:
                data = doc.to_dict()
                return UserContext(**data)
        
        # Nouvel utilisateur
        return UserContext(user_id=user_id)
    
    async def update_user_context(self, user_id: str, updates: Dict):
        """Met à jour profil utilisateur"""
        if not self.firestore:
            return
        
        user_ref = self.firestore.collection("users").document(user_id)
        await user_ref.set(updates, merge=True)
    
    async def close_session(self, session_id: str):
        """Ferme session"""
        session = await self.get_session(session_id)
        if not session:
            return
        
        session.status = "closed"
        
        if self.redis:
            await self.redis.delete(f"session:{session_id}")
        
        if self.firestore:
            await self.firestore.collection("sessions").document(session_id).update({
                "status": "closed",
                "closed_at": datetime.utcnow().isoformat()
            })
        
        logger.info(f"Session fermée: {session_id}")
    
    async def _increment_user_session_count(self, user_id: str):
        """Incrémente compteur sessions"""
        if not self.firestore:
            return
        
        user_ref = self.firestore.collection("users").document(user_id)
        await user_ref.set(
            {"session_count": firestore.Increment(1), "last_session": datetime.utcnow()},
            merge=True
        )
    
    def _dict_to_session(self, data: Dict) -> SessionState:
        """Convertit dict en SessionState"""
        return SessionState(
            session_id=data["session_id"],
            user_id=data["user_id"],
            created_at=datetime.fromisoformat(data["created_at"]),
            last_activity=datetime.fromisoformat(data["last_activity"]),
            status=data["status"],
            context=data.get("context", {}),
            screen_context=data.get("screen_context"),
            gemini_session_id=data.get("gemini_session_id")
        )
    
    async def close(self):
        """Ferme connexions"""
        if self.redis:
            await self.redis.close()
        if self.firestore:
            self.firestore.close()