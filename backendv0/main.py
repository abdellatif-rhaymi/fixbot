#!/usr/bin/env python3
"""
FixBot Backend Server
FastAPI + WebSocket for real-time communication with Chrome Extension
"""

import asyncio
import base64
import json
import logging
import os
import sys
from contextlib import asynccontextmanager
from datetime import datetime
from typing import Dict, Optional, Set

# Add current directory to path for imports
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from fastapi import FastAPI, WebSocket, WebSocketDisconnect, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from agents.fixbot_agent import fixbot_runner, session_manager
from config.settings import settings


# Configure logging
logging.basicConfig(
    level=getattr(logging, settings.log_level),
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)


# WebSocket connection manager
class ConnectionManager:
    def __init__(self):
        self.active_connections: Dict[str, WebSocket] = {}
        self.session_metadata: Dict[str, dict] = {}
    
    async def connect(self, websocket: WebSocket, session_id: str, client_info: dict):
        await websocket.accept()
        self.active_connections[session_id] = websocket
        self.session_metadata[session_id] = {
            "connected_at": datetime.utcnow().isoformat(),
            "client_info": client_info,
            "message_count": 0
        }
        logger.info(f"Session {session_id} connected. Total: {len(self.active_connections)}")
    
    def disconnect(self, session_id: str):
        if session_id in self.active_connections:
            del self.active_connections[session_id]
            metadata = self.session_metadata.pop(session_id, {})
            logger.info(f"Session {session_id} disconnected. Duration: {metadata.get('message_count', 0)} messages")
    
    async def send_message(self, session_id: str, message: dict):
        if session_id in self.active_connections:
            try:
                await self.active_connections[session_id].send_json(message)
                self.session_metadata[session_id]["message_count"] += 1
                return True
            except Exception as e:
                logger.error(f"Error sending to {session_id}: {e}")
                return False
        return False
    
    async def broadcast(self, message: dict, exclude: Optional[str] = None):
        for session_id, websocket in self.active_connections.items():
            if session_id != exclude:
                try:
                    await websocket.send_json(message)
                except Exception as e:
                    logger.error(f"Error broadcasting to {session_id}: {e}")


manager = ConnectionManager()


# Lifespan context manager
@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup
    logger.info("🚀 FixBot Backend starting...")
    logger.info(f"Model: {settings.fixbot_model}")
    logger.info(f"Max sessions: {settings.max_concurrent_sessions}")
    
    # Start cleanup task
    cleanup_task = asyncio.create_task(session_cleanup_loop())
    
    yield
    
    # Shutdown
    logger.info("👋 FixBot Backend shutting down...")
    cleanup_task.cancel()
    try:
        await cleanup_task
    except asyncio.CancelledError:
        pass


# Create FastAPI app
app = FastAPI(
    title="FixBot Technical Support API",
    description="Multimodal AI agent for real-time screen annotation and guidance",
    version="1.0.0",
    lifespan=lifespan
)

# CORS for extension communication
app.add_middleware(
    CORSMiddleware,
    allow_origins=["chrome-extension://*"],  # Allow all extension origins
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


async def session_cleanup_loop():
    """Periodically cleanup expired sessions."""
    while True:
        try:
            await asyncio.sleep(300)  # Every 5 minutes
            removed = session_manager.cleanup_expired(settings.session_timeout_seconds)
            if removed > 0:
                logger.info(f"Cleaned up {removed} expired sessions")
        except asyncio.CancelledError:
            break
        except Exception as e:
            logger.error(f"Cleanup error: {e}")


# Health check endpoint
@app.get("/health")
async def health_check():
    return {
        "status": "healthy",
        "timestamp": datetime.utcnow().isoformat(),
        "active_sessions": len(manager.active_connections),
        "model": settings.fixbot_model
    }


# Session management endpoints
@app.post("/session/start")
async def start_session(client_info: Optional[dict] = None):
    """Start a new FixBot session."""
    try:
        session_id = await fixbot_runner.start_session("web_user")
        return {
            "success": True,
            "session_id": session_id,
            "websocket_url": f"ws://{settings.websocket_host}:{settings.websocket_port}/ws/{session_id}",
            "expires_in_seconds": settings.session_timeout_seconds
        }
    except Exception as e:
        logger.error(f"Failed to start session: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/session/{session_id}/end")
async def end_session(session_id: str):
    """End a FixBot session."""
    success = await fixbot_runner.end_session(session_id)
    manager.disconnect(session_id)
    return {"success": success, "session_id": session_id}


# Main WebSocket endpoint for extension communication
@app.websocket("/ws/{session_id}")
async def websocket_endpoint(websocket: WebSocket, session_id: str):
    """
    WebSocket endpoint for real-time communication with Chrome Extension.
    
    Protocol:
    - Client sends: {"type": "screen_frame", "data": "base64_jpeg", "timestamp": 123456}
    - Client sends: {"type": "audio_chunk", "data": "base64_webm", "timestamp": 123456}
    - Client sends: {"type": "user_message", "text": "I need help"}
    
    - Server sends: {"type": "agent_response", "text": "...", "audio": "base64"}
    - Server sends: {"type": "annotation", "action": "highlight_element", ...}
    - Server sends: {"type": "status", "message": "..."}
    """
    
    client_info = {
        "user_agent": websocket.headers.get("user-agent", "unknown"),
        "origin": websocket.headers.get("origin", "unknown")
    }
    
    await manager.connect(websocket, session_id, client_info)
    
    try:
        # Send welcome message
        await manager.send_message(session_id, {
            "type": "status",
            "message": "FixBot connected. Start speaking or share your screen.",
            "timestamp": datetime.utcnow().isoformat()
        })
        
        while True:
            # Receive message from extension
            data = await websocket.receive_text()
            message = json.loads(data)
            
            logger.debug(f"Received from {session_id}: {message.get('type')}")
            
            # Handle different message types
            msg_type = message.get("type")
            
            if msg_type == "screen_frame":
                # Process screenshot
                await handle_screen_frame(session_id, message)
                
            elif msg_type == "audio_chunk":
                # Process audio
                await handle_audio_chunk(session_id, message)
                
            elif msg_type == "user_message":
                # Process text message
                await handle_user_message(session_id, message)
                
            elif msg_type == "ping":
                # Keep-alive ping
                await manager.send_message(session_id, {
                    "type": "pong",
                    "timestamp": datetime.utcnow().isoformat()
                })
                
            else:
                logger.warning(f"Unknown message type: {msg_type}")
                
    except WebSocketDisconnect:
        logger.info(f"Client {session_id} disconnected")
    except Exception as e:
        logger.error(f"WebSocket error for {session_id}: {e}")
    finally:
        manager.disconnect(session_id)
        await fixbot_runner.end_session(session_id)


async def handle_screen_frame(session_id: str, message: dict):
    """Process incoming screenshot from extension."""
    try:
        frame_data = message.get("data", "")
        timestamp = message.get("timestamp", 0)
        
        # Update session context
        session = session_manager.get_session(session_id)
        if session:
            session.last_screenshot = frame_data
            session.updated_at = datetime.utcnow()
        
        # Send to agent for analysis (proactive detection)
        # Only analyze every 3 seconds to save costs
        if timestamp % 3 == 0:
            async for event in fixbot_runner.process_message(
                session_id=session_id,
                user_message="[Screen update]",
                screenshot_base64=frame_data
            ):
                await process_agent_event(session_id, event)
                
    except Exception as e:
        logger.error(f"Error processing frame: {e}")


async def handle_audio_chunk(session_id: str, message: dict):
    """Process incoming audio from extension."""
    try:
        audio_data = message.get("data", "")
        
        # Accumulate audio chunks and transcribe (simplified)
        # In production, use streaming STT
        logger.debug(f"Received audio chunk: {len(audio_data)} bytes")
        
        # For now, just acknowledge
        await manager.send_message(session_id, {
            "type": "status",
            "message": "Audio received",
            "timestamp": datetime.utcnow().isoformat()
        })
        
    except Exception as e:
        logger.error(f"Error processing audio: {e}")


async def handle_user_message(session_id: str, message: dict):
    """Process text/voice message from user."""
    try:
        text = message.get("text", "")
        screenshot = message.get("screenshot")  # Optional latest frame
        
        logger.info(f"User message in {session_id}: {text[:50]}...")
        
        # Send to agent
        async for event in fixbot_runner.process_message(
            session_id=session_id,
            user_message=text,
            screenshot_base64=screenshot
        ):
            await process_agent_event(session_id, event)
            
    except Exception as e:
        logger.error(f"Error processing message: {e}")
        await manager.send_message(session_id, {
            "type": "error",
            "message": "Failed to process your message. Please try again."
        })


async def process_agent_event(session_id: str, event):
    """Process agent output event and send to extension."""
    try:
        # Extract content from event
        response_text = ""
        function_calls = []
        
        # Check for text content
        if hasattr(event, 'content') and event.content:
            for part in event.content.parts:
                if hasattr(part, 'text') and part.text:
                    response_text += part.text
                
                if hasattr(part, 'function_call') and part.function_call:
                    function_calls.append(part.function_call)
        
        # Send text response
        if response_text:
            await manager.send_message(session_id, {
                "type": "agent_response",
                "text": response_text,
                "timestamp": datetime.utcnow().isoformat()
            })
        
        # Send function calls (annotations)
        for call in function_calls:
            await manager.send_message(session_id, {
                "type": "annotation",
                "action": call.name,
                "args": call.args,
                "timestamp": datetime.utcnow().isoformat()
            })
            
    except Exception as e:
        logger.error(f"Error processing agent event: {e}")


# Run server
if __name__ == "__main__":
    import uvicorn
    
    uvicorn.run(
        "main:app",
        host=settings.websocket_host,
        port=settings.websocket_port,
        reload=True,
        log_level=settings.log_level.lower()
    )