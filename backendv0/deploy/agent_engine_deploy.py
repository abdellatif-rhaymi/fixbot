#!/usr/bin/env python3
"""
Deploy FixBot to Vertex AI Agent Engine
"""

import os
import sys
from pathlib import Path

# Add parent to path
sys.path.insert(0, str(Path(__file__).parent.parent))

from google.cloud import aiplatform
from google.cloud.aiplatform import agent_engines
from config.settings import settings


def deploy():
    """Deploy FixBot agent to Vertex AI Agent Engine."""
    
    # Initialize Vertex AI
    aiplatform.init(
        project=settings.google_cloud_project,
        location=settings.google_cloud_location,
        staging_bucket=f"gs://{settings.google_cloud_project}-fixbot-staging"
    )
    
    # Import agent
    from agents.fixbot_agent import create_fixbot_agent
    
    agent = create_fixbot_agent()
    
    print(f"🚀 Deploying FixBot to Vertex AI...")
    print(f"   Project: {settings.google_cloud_project}")
    print(f"   Location: {settings.google_cloud_location}")
    print(f"   Model: {settings.fixbot_model}")
    
    # Deploy configuration
    remote_agent = agent_engines.create(
        agent=agent,
        config={
            "display_name": "FixBot Technical Support",
            "description": "Multimodal AI agent for real-time technical support with screen annotation and voice interaction",
            
            "requirements": [
                "google-cloud-aiplatform[agent_engines,adk]>=1.112",
                "google-genai>=1.0.0",
                "pydantic>=2.0.0",
                "pydantic-settings>=2.0.0",
                "pillow>=10.0.0",
                "fastapi>=0.100.0",
                "uvicorn[standard]>=0.23.0",
                "websockets>=12.0",
                "python-json-logger>=2.0.0",
                "tenacity>=8.0.0",
            ],
            
            "env_vars": {
                "GOOGLE_CLOUD_PROJECT": settings.google_cloud_project,
                "GOOGLE_CLOUD_LOCATION": settings.google_cloud_location,
                "FIXBOT_MODEL": settings.fixbot_model,
                "LOG_LEVEL": settings.log_level,
                "MAX_CONCURRENT_SESSIONS": str(settings.max_concurrent_sessions),
            },
            
            "resource_limits": {
                "cpu": "2",
                "memory": "4Gi"
            },
            
            "min_replicas": 1,
            "max_replicas": 10,
            
            "enable_tracing": True,
            "enable_metrics": True,
        }
    )
    
    print(f"✅ FixBot deployed successfully!")
    print(f"   Resource: {remote_agent.resource_name}")
    print(f"   Endpoint: {remote_agent.gca_resource.deployed_model_id}")
    
    return remote_agent


def update():
    """Update existing deployment."""
    # Similar to deploy but uses agent_engines.update()
    pass


if __name__ == "__main__":
    deploy()