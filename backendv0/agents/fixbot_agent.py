import os
import sys
from typing import Dict, Any, Optional, AsyncGenerator
from google.adk.agents import Agent, LlmAgent
from google.adk.sessions import Session
from google.adk.runners import Runner
from google.adk.events import Event

# Add parent directory to path for absolute imports
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from tools.screen_analysis import analyze_screen_error, locate_ui_element, get_element_context
from tools.visual_annotations import highlight_element, draw_arrow, zoom_to_element, clear_annotations
from tools.interruption_handler import handle_interruption, adapt_guidance_complexity
from models.session import session_manager, FixBotSession


# Load system prompt
def load_system_prompt() -> str:
    prompt_path = os.path.join(os.path.dirname(__file__), '..', 'config', 'prompts', 'fixbot_system.txt')
    try:
        with open(prompt_path, 'r') as f:
            return f.read()
    except FileNotFoundError:
        # Fallback prompt
        return """You are FixBot, an expert multimodal technical support specialist.
You can see the user's screen, hear their voice, and guide them with visual annotations.
Be proactive, precise, and adaptive. Use tools to highlight elements and draw arrows when guiding users."""


def create_fixbot_agent() -> Agent:
    """Creates and configures the main FixBot agent with all capabilities."""
    
    system_prompt = load_system_prompt()
    
    # Create the main orchestrator agent
    fixbot_agent = LlmAgent(
        model="gemini-2.5-flash-native-audio-preview-12-2025",
        name="fixbot_technical_support",
        description="Multimodal AI agent for real-time technical support with screen annotation",
        instruction=system_prompt,  # ← CORRIGÉ : instruction (pas system_instruction)
        
        # Sub-agents for specialized tasks
        sub_agents=[
            create_vision_analyzer(),
            create_guidance_specialist(),
            create_interruption_handler(),
        ],
        
        # All available tools
        tools=[
            # Screen analysis
            analyze_screen_error,
            locate_ui_element,
            get_element_context,
            
            # Visual annotations
            highlight_element,
            draw_arrow,
            zoom_to_element,
            clear_annotations,
            
            # Interruption handling
            handle_interruption,
            adapt_guidance_complexity,
            
            # Session management
            get_session_state,
            update_session_context,
        ],
        
        # Configuration for Live API
        generate_content_config={
            "response_modalities": ["AUDIO", "TEXT"],
            "speech_config": {
                "voice_config": {
                    "prebuilt_voice_config": {
                        "voice_name": "Aoede"
                    }
                }
            }
        }
    )
    
    return fixbot_agent


def create_vision_analyzer() -> Agent:
    """Sub-agent specialized in analyzing screenshots and identifying UI elements."""
    
    return LlmAgent(
        model="gemini-2.5-flash-native-audio-preview-12-2025",
        name="vision_analyzer",
        description="Computer vision specialist for UI analysis",
        instruction="""You are a computer vision specialist focused on UI analysis.
        
Your job is to:
1. Analyze screenshots to identify errors, warnings, and UI states
2. Locate specific elements (buttons, inputs, error messages)
3. Determine element visibility and accessibility
4. Assess form validation states

Be precise with coordinates and selectors. Always verify your findings."""  # ← CORRIGÉ : instruction
    )


def create_guidance_specialist() -> Agent:
    """Sub-agent specialized in creating effective visual guidance."""
    
    return LlmAgent(
        model="gemini-2.5-flash-native-audio-preview-12-2025",
        name="guidance_specialist",
        description="Visual guidance and annotation specialist",
        instruction="""You are a UX guidance specialist.
        
Your job is to:
1. Create clear, step-by-step visual instructions
2. Determine when to use highlights vs arrows vs zoom
3. Adapt guidance complexity to user expertise
4. Ensure annotations don't obstruct important UI elements

Always provide specific coordinates and CSS selectors."""  # ← CORRIGÉ : instruction
    )


def create_interruption_handler() -> Agent:
    """Sub-agent specialized in handling user interruptions."""
    
    return LlmAgent(
        model="gemini-2.5-flash-native-audio-preview-12-2025",
        name="interruption_handler",
        description="Conversation flow and interruption management",
        instruction="""You are a conversation flow specialist.
        
Your job is to:
1. Detect when users are confused, frustrated, or want to change topic
2. Adapt guidance strategy in real-time
3. Maintain context across interruptions
4. Know when to simplify vs. provide more detail

Never make users feel bad for interrupting. Always be helpful."""  # ← CORRIGÉ : instruction
    )


# Session management tools
def get_session_state(session_id: str) -> Dict[str, Any]:
    """Retrieves current session state and context."""
    session = session_manager.get_session(session_id)
    if not session:
        return {"error": "Session not found", "exists": False}
    
    return {
        "exists": True,
        "session": session.dict(),
        "status": session.status,
        "current_url": session.current_url,
        "active_annotations": session.active_annotations,
        "message_history_length": session.message_count
    }


def update_session_context(
    session_id: str,
    current_url: Optional[str] = None,
    detected_errors: Optional[list] = None,
    last_user_message: Optional[str] = None,
    last_agent_message: Optional[str] = None,
    active_annotations: Optional[list] = None
) -> Dict[str, Any]:
    """Updates session context with new information."""
    
    updates = {}
    if current_url is not None:
        updates["current_url"] = current_url
    if detected_errors is not None:
        updates["detected_errors"] = detected_errors
    if last_user_message is not None:
        updates["last_user_message"] = last_user_message
    if last_agent_message is not None:
        updates["last_agent_message"] = last_agent_message
    if active_annotations is not None:
        updates["active_annotations"] = active_annotations
    
    updated = session_manager.update_session(session_id, **updates)
    
    return {
        "success": updated is not None,
        "session_id": session_id,
        "updated_fields": list(updates.keys())
    }


# Main runner for the agent
class FixBotRunner:
    """Runner for FixBot agent with session management."""
    
    def __init__(self):
        self.agent = create_fixbot_agent()
        self.runner = Runner(
            agent=self.agent,
            app_name="fixbot_technical_support",
            session_service=session_manager
        )
    
    async def process_message(
        self,
        session_id: str,
        user_message: str,
        screenshot_base64: Optional[str] = None,
        audio_base64: Optional[str] = None
    ) -> AsyncGenerator[Event, None]:
        """Process a user message with optional multimodal inputs."""
        
        # Build input content
        content_parts = [{"text": user_message}]
        
        if screenshot_base64:
            content_parts.append({
                "inline_data": {
                    "mime_type": "image/jpeg",
                    "data": screenshot_base64
                }
            })
        
        if audio_base64:
            content_parts.append({
                "inline_data": {
                    "mime_type": "audio/webm",
                    "data": audio_base64
                }
            })
        
        # Run agent
        async for event in self.runner.run_async(
            session_id=session_id,
            user_id="fixbot_user",
            new_message={"parts": content_parts}
        ):
            yield event
    
    async def start_session(self, user_id: str) -> str:
        """Start a new FixBot session."""
        session = session_manager.create_session(user_id)
        session.status = "active"
        return session.id
    
    async def end_session(self, session_id: str) -> bool:
        """End a FixBot session."""
        return session_manager.end_session(session_id)


# Global instance
fixbot_runner = FixBotRunner()