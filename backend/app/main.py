"""
Point d'entrée principal FixBot Backend
"""
import asyncio
import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.config import settings
from app.core.logging import setup_logging
from app.core.exceptions import FixBotException
from app.api.v1.router import api_router
from app.services.session_manager import SessionManager
from app.services.gemini_live import GeminiLiveService


# Setup logging
setup_logging()
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Gestion cycle de vie application"""
    logger.info(f"🚀 Démarrage FixBot v{settings.APP_VERSION}")
    logger.info(f"📍 Projet GCP: {settings.GOOGLE_CLOUD_PROJECT}")
    logger.info(f"🤖 Modèle: {settings.FIXBOT_MODEL}")
    
    # Initialisation services
    app.state.session_manager = SessionManager()
    app.state.gemini_service = GeminiLiveService()
    
    # Test connexion Gemini
    try:
        await app.state.gemini_service.health_check()
        logger.info("✅ Connexion Gemini Live API OK")
    except Exception as e:
        logger.warning(f"⚠️  Gemini Live API non disponible: {e}")
    
    yield
    
    # Cleanup
    logger.info("🛑 Arrêt FixBot")
    await app.state.session_manager.close()
    await app.state.gemini_service.close()


app = FastAPI(
    title="FixBot Developer Agent API",
    description="Agent support technique autonome avec Gemini Live API",
    version=settings.APP_VERSION,
    lifespan=lifespan,
    docs_url="/docs" if settings.DEBUG else None,
    redoc_url="/redoc" if settings.DEBUG else None,
)

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["chrome-extension://*", "http://localhost:*", "https://*.fixbot.app"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Exception handler
@app.exception_handler(FixBotException)
async def fixbot_exception_handler(request: Request, exc: FixBotException):
    return JSONResponse(
        status_code=exc.status_code,
        content={"error": exc.message, "code": exc.code}
    )

# Inclusion routers
app.include_router(api_router, prefix="/api/v1")

@app.get("/health")
async def health_check():
    """Health check endpoint"""
    return {
        "status": "healthy",
        "version": settings.APP_VERSION,
        "project": settings.GOOGLE_CLOUD_PROJECT,
        "model": settings.FIXBOT_MODEL
    }

@app.get("/")
async def root():
    """Page d'accueil"""
    return {
        "name": "FixBot Developer Agent",
        "version": settings.APP_VERSION,
        "status": "running",
        "documentation": "/docs" if settings.DEBUG else None
    }


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(
        "app.main:app",
        host=settings.HOST,
        port=settings.PORT,
        reload=settings.DEBUG,
        log_level=settings.LOG_LEVEL.lower()
    )