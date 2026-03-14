from typing import Dict, Any, Optional, Literal


def highlight_element(
    selector: str,
    label: str,
    color: str = "#FF6B35",
    animation: Literal["pulse", "shake", "glow", "none"] = "pulse",
    duration_ms: int = 10000,
    scroll_into_view: bool = True,
    add_arrow: bool = False
) -> Dict[str, Any]:
    """Highlights a UI element on the user's screen with visual effects."""
    return {
        "action": "HIGHLIGHT_ELEMENT",
        "rendered": True,
        "annotation_id": f"hl_{hash(selector) % 10000}",
        "target": {
            "selector": selector,
            "label": label,
            "color": color
        },
        "styles": {
            "border": f"3px solid {color}",
            "border_radius": "4px",
            "box_shadow": f"0 0 0 9999px rgba(0,0,0,0.4), 0 0 20px {color}",
            "animation": animation,
            "z_index": 2147483647
        },
        "behavior": {
            "scroll_into_view": scroll_into_view,
            "duration_ms": duration_ms,
            "dismiss_on_click": True,
            "auto_remove": duration_ms
        }
    }


def draw_arrow(
    from_x: int,
    from_y: int,
    to_x: int,
    to_y: int,
    color: str = "#FF6B35",
    curve: bool = True,
    label: Optional[str] = None,
    animate: bool = True
) -> Dict[str, Any]:
    """Draws an animated arrow pointing from one point to another."""
    mid_x = (from_x + to_x) / 2
    mid_y = min(from_y, to_y) - 50 if curve else (from_y + to_y) / 2
    
    return {
        "action": "DRAW_ARROW",
        "rendered": True,
        "annotation_id": f"ar_{hash(f'{from_x},{to_y}') % 10000}",
        "path": {
            "from": {"x": from_x, "y": from_y},
            "to": {"x": to_x, "y": to_y},
            "control_point": {"x": mid_x, "y": mid_y} if curve else None
        },
        "styles": {
            "stroke_color": color,
            "stroke_width": 4,
            "arrowhead_size": 10,
            "animation_duration_ms": 800 if animate else 0
        },
        "label": label,
        "behavior": {
            "auto_remove_ms": 8000,
            "dismiss_on_click": True
        }
    }


def zoom_to_element(
    selector: str,
    scale: float = 1.5,
    duration_ms: int = 500
) -> Dict[str, Any]:
    """Creates a zoom lens effect focused on a specific element."""
    return {
        "action": "ZOOM_TO_ELEMENT",
        "rendered": True,
        "target": selector,
        "transform": {
            "scale": scale,
            "duration_ms": duration_ms,
            "easing": "ease-out"
        },
        "lens": {
            "size": 300,
            "shape": "circle",
            "border_color": "#FF6B35",
            "border_width": 3
        },
        "auto_reset_ms": 5000
    }


def clear_annotations(
    annotation_type: Optional[Literal["highlight", "arrow", "zoom", "all"]] = "all"
) -> Dict[str, Any]:
    """Removes visual annotations from the screen."""
    return {
        "action": "CLEAR_ANNOTATIONS",
        "cleared": True,
        "type": annotation_type,
        "affected_annotations": -1,
        "client_instructions": {
            "remove_shadow_dom": False,
            "fade_out_ms": 300
        }
    }