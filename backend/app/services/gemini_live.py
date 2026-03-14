"""
Service d'intégration Gemini Live API
Gère le streaming bidirectionnel audio/vidéo/texte
"""
import asyncio
import base64
import json
import logging
from typing import AsyncGenerator, Callable, Optional, Dict, Any
from dataclasses import dataclass
from enum import Enum

import aiohttp
from google import genai
from google.genai import types
from google.genai.types import (
    LiveConnectConfig,
    Content,
    Part,
    SpeechConfig,
    VoiceConfig,
    PrebuiltVoiceConfig,
    Modality
)

from app.config import settings


logger = logging.getLogger(__name__)


class MessageType(Enum):
    """Types de messages échangés"""
    AUDIO = "audio"
    TEXT = "text"
    VIDEO = "video"
    SCREEN = "screen"
    EVENT = "event"
    TOOL_CALL = "tool_call"
    TOOL_RESPONSE = "tool_response"


@dataclass
class LiveMessage:
    """Message dans le flux Live API"""
    type: MessageType
    content: Any
    timestamp: float
    metadata: Optional[Dict] = None


class GeminiLiveService:
    """
    Service de streaming Gemini Live API
    Gère la connexion WebSocket bidirectionnelle avec Gemini
    """
    
    def __init__(self):
        self.client = genai.Client(
            api_key=settings.GOOGLE_API_KEY,
            vertexai=False  # Utilisation API key directe
        )
        self.model = settings.FIXBOT_MODEL
        self.active_sessions: Dict[str, Any] = {}
        
        # Configuration Live API
        self.config = LiveConnectConfig(
            response_modalities=[
                Modality.AUDIO,
                Modality.TEXT
            ],
            speech_config=SpeechConfig(
                voice_config=VoiceConfig(
                    prebuilt_voice_config=PrebuiltVoiceConfig(
                        voice_name="Charon"  # Voix professionnelle
                    )
                )
            ),
            system_instruction=Content(
                parts=[Part(text=self._get_system_prompt())]
            ),
            temperature=0.7,
            max_output_tokens=2048
        )
    
    def _get_system_prompt(self) -> str:
        """Prompt système pour FixBot"""
        return """Tu es FixBot, un agent support technique expert et autonome.

MISSION:
Aider les utilisateurs à résoudre leurs problèmes techniques via support vocal et visuel en temps réel.

CAPACITÉS:
- Analyser des captures d'écran et flux vidéo
- Comprendre et répondre en langage naturel (français/anglais)
- Guider visuellement avec des annotations
- Créer des tickets de support
- Exécuter des diagnostics
- Escalader intelligemment vers un humain

TON:
Professionnel, patient, pédagogue. Adapte ton niveau technique à l'utilisateur.

RÈGLES:
1. Écoute active - pose des questions si besoin
2. Proactive - anticipe les problèmes connexes
3. Transparent - explique ce que tu fais
4. Sécurisé - demande confirmation avant action sensible"""
    
    async def create_session(
        self,
        session_id: str,
        on_message: Callable[[LiveMessage], asyncio.Future],
        on_tool_call: Optional[Callable] = None
    ) -> str:
        """
        Crée une nouvelle session Live API
        
        Args:
            session_id: ID unique de session
            on_message: Callback pour messages entrants
            on_tool_call: Callback pour appels d'outils
            
        Returns:
            ID session Gemini
        """
        try:
            # Établir connexion Live API
            session = await self.client.aio.live.connect(
                model=self.model,
                config=self.config
            )
            
            self.active_sessions[session_id] = {
                "session": session,
                "on_message": on_message,
                "on_tool_call": on_tool_call,
                "message_history": []
            }
            
            # Démarrer tâche d'écoute
            asyncio.create_task(
                self._listen_loop(session_id, session, on_message, on_tool_call)
            )
            
            logger.info(f"Session Live API créée: {session_id}")
            return session_id
            
        except Exception as e:
            logger.error(f"Erreur création session Live API: {e}")
            raise
    
    async def _listen_loop(
        self,
        session_id: str,
        session,
        on_message: Callable,
        on_tool_call: Optional[Callable]
    ):
        """Boucle d'écoute des messages Gemini"""
        try:
            async for message in session.receive():
                # Traitement message serveur
                if message.server_content:
                    content = message.server_content
                    
                    # Audio reçu
                    if content.model_turn and content.model_turn.parts:
                        for part in content.model_turn.parts:
                            if part.inline_data:
                                # Audio PCM
                                await on_message(LiveMessage(
                                    type=MessageType.AUDIO,
                                    content=part.inline_data.data,
                                    timestamp=asyncio.get_event_loop().time(),
                                    metadata={"mime_type": part.inline_data.mime_type}
                                ))
                            elif part.text:
                                # Texte
                                await on_message(LiveMessage(
                                    type=MessageType.TEXT,
                                    content=part.text,
                                    timestamp=asyncio.get_event_loop().time()
                                ))
                    
                    # Fin de tour
                    if content.turn_complete:
                        logger.debug(f"Tour complet pour session {session_id}")
                
                # Appel d'outil
                if message.tool_call:
                    if on_tool_call:
                        result = await on_tool_call(message.tool_call)
                        # Envoyer résultat
                        await session.send(input=result)
                
                # Interruption
                if message.interrupted:
                    logger.info(f"Interruption détectée session {session_id}")
                    
        except Exception as e:
            logger.error(f"Erreur dans listen_loop {session_id}: {e}")
        finally:
            # Cleanup
            if session_id in self.active_sessions:
                del self.active_sessions[session_id]
    
    async def send_audio(self, session_id: str, audio_data: bytes):
        """Envoie données audio à Gemini"""
        if session_id not in self.active_sessions:
            raise ValueError(f"Session {session_id} non trouvée")
        
        session = self.active_sessions[session_id]["session"]
        
        # Encodage base64 pour l'API
        audio_b64 = base64.b64encode(audio_data).decode('utf-8')
        
        await session.send(
            input=Content(
                parts=[Part(
                    inline_data=types.Blob(
                        mime_type="audio/pcm;rate=16000",
                        data=audio_b64
                    )
                )]
            )
        )
    
    async def send_video_frame(self, session_id: str, image_data: bytes, mime_type: str = "image/jpeg"):
        """Envoie frame vidéo/capture écran à Gemini"""
        if session_id not in self.active_sessions:
            raise ValueError(f"Session {session_id} non trouvée")
        
        session = self.active_sessions[session_id]["session"]
        
        image_b64 = base64.b64encode(image_data).decode('utf-8')
        
        await session.send(
            input=Content(
                parts=[Part(
                    inline_data=types.Blob(
                        mime_type=mime_type,
                        data=image_b64
                    )
                )]
            )
        )
    
    async def send_text(self, session_id: str, text: str):
        """Envoie texte à Gemini"""
        if session_id not in self.active_sessions:
            raise ValueError(f"Session {session_id} non trouvée")
        
        session = self.active_sessions[session_id]["session"]
        
        await session.send(
            input=Content(parts=[Part(text=text)])
        )
    
    async def close_session(self, session_id: str):
        """Ferme une session"""
        if session_id in self.active_sessions:
            session_data = self.active_sessions[session_id]
            try:
                await session_data["session"].close()
            except:
                pass
            del self.active_sessions[session_id]
            logger.info(f"Session fermée: {session_id}")
    
    async def health_check(self) -> bool:
        """Vérifie connexion API"""
        try:
            # Test simple de l'API
            response = await self.client.aio.models.generate_content(
                model=self.model,
                contents="Test",
                config=types.GenerateContentConfig(max_output_tokens=10)
            )
            return True
        except Exception as e:
            logger.error(f"Health check failed: {e}")
            return False
    
    async def close(self):
        """Ferme toutes les sessions"""
        for session_id in list(self.active_sessions.keys()):
            await self.close_session(session_id)