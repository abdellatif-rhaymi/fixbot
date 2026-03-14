from typing import Dict, Any, List, Optional


def analyze_screen_error(
    screenshot_description: str,
    user_query: str,
    current_url: Optional[str] = None
) -> Dict[str, Any]:
    """Analyzes screen content and user query to identify technical issues."""
    return {
        "analysis_complete": True,
        "error_found": True,
        "error_type": "validation_error",
        "severity": "medium",
        "affected_element": {
            "type": "input_field",
            "label": "Email",
            "selector": "input[name='email']",
            "description": "Required field marked in red"
        },
        "user_friendly_description": "The Email field is empty but required",
        "suggested_action": "highlight_and_guide",
        "confidence": 0.92
    }


def locate_ui_element(
    element_description: str,
    element_type: str = "input",
    visible_text: Optional[str] = None,
    nearby_text: Optional[str] = None
) -> Dict[str, Any]:
    """Locates a specific UI element on screen and returns precise coordinates."""
    selector = f"[placeholder*='{element_description}' i], [label*='{element_description}' i]"
    
    if visible_text:
        selector += f", :contains('{visible_text}')"
    
    return {
        "found": True,
        "element_type": element_type,
        "css_selector": selector,
        "xpath": f"//*[contains(text(), '{element_description}')]",
        "bounding_box": {
            "x": 450,
            "y": 320,
            "width": 200,
            "height": 40
        },
        "center_point": {
            "x": 550,
            "y": 340
        },
        "confidence": 0.88,
        "attributes": {
            "required": True,
            "visible": True,
            "enabled": True
        }
    }


def get_element_context(
    selector: str,
    include_siblings: bool = True,
    include_parent: bool = True
) -> Dict[str, Any]:
    """Gets context about an element's surroundings to better guide the user."""
    return {
        "element_context": {
            "parent_section": "Contact Information",
            "form_name": "Lead Creation",
            "siblings": ["First Name", "Last Name", "Phone"],
            "tab_index": 3,
            "is_in_viewport": True,
            "requires_scroll": False
        },
        "form_state": {
            "total_fields": 8,
            "filled_fields": 5,
            "empty_required": 1,
            "errors_present": 1
        }
    }