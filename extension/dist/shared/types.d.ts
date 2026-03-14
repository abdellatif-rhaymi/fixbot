export interface FixBotSession {
    id: string;
    status: 'idle' | 'connecting' | 'active' | 'paused' | 'error';
    startTime?: number;
    endTime?: number;
    screenStream?: MediaStream;
    audioStream?: MediaStream;
}
export interface Annotation {
    id: string;
    type: 'highlight' | 'arrow' | 'text' | 'zoom';
    coordinates: Coordinates;
    styles?: AnnotationStyles;
    metadata?: any;
    timestamp: number;
}
export interface Coordinates {
    x: number;
    y: number;
    width?: number;
    height?: number;
}
export interface AnnotationStyles {
    borderColor?: string;
    borderWidth?: string;
    backgroundColor?: string;
    animation?: 'pulse' | 'shake' | 'glow' | 'none';
    duration?: number;
    zIndex?: number;
}
export interface LiveAPIMessage {
    type: 'SCREEN_FRAME' | 'AUDIO_CHUNK' | 'FUNCTION_CALL' | 'AGENT_RESPONSE';
    payload: any;
    timestamp: number;
    sessionId: string;
}
export interface FunctionCall {
    name: 'HIGHLIGHT_ELEMENT' | 'DRAW_ARROW' | 'CLEAR_ANNOTATIONS' | 'ZOOM_TO_ELEMENT';
    args: any;
}
export interface ElementInfo {
    selector: string;
    tagName: string;
    textContent?: string;
    placeholder?: string;
    rect: DOMRect;
    attributes: Record<string, string>;
    isVisible: boolean;
}
export interface InterruptionEvent {
    type: 'barge_in' | 'pause' | 'resume';
    transcript?: string;
    timestamp: number;
}
export interface ExtensionMessage {
    type: string;
    payload?: any;
    source: 'background' | 'content' | 'popup' | 'offscreen';
    timestamp: number;
}
//# sourceMappingURL=types.d.ts.map