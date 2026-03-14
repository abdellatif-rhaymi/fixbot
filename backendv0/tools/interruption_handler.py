from typing import Dict, Any, Literal


def handle_interruption(
    interruption_type: Literal["barge_in", "confusion", "request_repeat", "acknowledgment"],
    user_transcript: str,
    current_step: int,
    total_steps: int,
    context_summary: str
) -> Dict[str, Any]:
    """Handles user interruption during guidance flow."""
    strategies = {
        "barge_in": {
            "response": "I understand. Let me pause and help you with that specific point.",
            "action": "pause_and_clarify",
            "maintain_context": True,
            "visual_adaptation": "enhance_highlight",
            "zoom_level": 1.5,
            "simplify_next_instruction": True
        },
        "confusion": {
            "response": "No problem, let me explain that differently. I'll zoom in to make it clearer.",
            "action": "simplify_and_zoom",
            "maintain_context": True,
            "visual_adaptation": "zoom_and_slow",
            "zoom_level": 2.0,
            "break_into_smaller_steps": True
        },
        "request_repeat": {
            "response": "Of course. Let me go through that step again, slower this time.",
            "action": "repeat_step",
            "step_to_repeat": current_step,
            "slower_pace": True,
            "add_more_detail": True
        },
        "acknowledgment": {
            "response": "Got it. Continuing with the next step...",
            "action": "continue",
            "maintain_context": True,
            "proceed_to_step": current_step + 1
        }
    }
    
    strategy = strategies.get(interruption_type, strategies["acknowledgment"])
    
    return {
        "interruption_handled": True,
        "type": interruption_type,
        "strategy": strategy,
        "conversation_state": {
            "previous_step": current_step,
            "context_preserved": True,
            "user_frustration_level": "low" if interruption_type == "acknowledgment" else "medium"
        }
    }


def adapt_guidance_complexity(
    user_expertise_level: Literal["beginner", "intermediate", "expert"],
    task_complexity: Literal["simple", "moderate", "complex"],
    previous_success_rate: float
) -> Dict[str, Any]:
    """Adjusts guidance detail level based on user expertise and success rate."""
    if user_expertise_level == "expert" or previous_success_rate > 0.8:
        verbosity = "minimal"
        show_shortcuts = True
        detail_level = "high_level_only"
    elif user_expertise_level == "beginner" or previous_success_rate < 0.5:
        verbosity = "detailed"
        show_shortcuts = False
        detail_level = "step_by_step_with_explanations"
    else:
        verbosity = "moderate"
        show_shortcuts = task_complexity != "simple"
        detail_level = "standard"
    
    return {
        "adaptation": {
            "verbosity": verbosity,
            "detail_level": detail_level,
            "show_keyboard_shortcuts": show_shortcuts,
            "assume_prior_knowledge": user_expertise_level != "beginner",
            "offer_advanced_options": user_expertise_level == "expert"
        },
        "visual_guidance": {
            "highlight_duration_ms": 15000 if user_expertise_level == "beginner" else 8000,
            "auto_advance": user_expertise_level == "expert",
            "confirm_each_step": user_expertise_level == "beginner"
        }
    }