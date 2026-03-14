import { ExtensionMessage } from './types';
export declare const MESSAGE_TYPES: {
    readonly START_SESSION: "START_SESSION";
    readonly STOP_SESSION: "STOP_SESSION";
    readonly PAUSE_SESSION: "PAUSE_SESSION";
    readonly RESUME_SESSION: "RESUME_SESSION";
    readonly START_SCREEN_SHARE: "START_SCREEN_SHARE";
    readonly STOP_SCREEN_SHARE: "STOP_SCREEN_SHARE";
    readonly SCREEN_FRAME: "SCREEN_FRAME";
    readonly START_AUDIO_CAPTURE: "START_AUDIO_CAPTURE";
    readonly STOP_AUDIO_CAPTURE: "STOP_AUDIO_CAPTURE";
    readonly AUDIO_CHUNK: "AUDIO_CHUNK";
    readonly PLAY_AUDIO: "PLAY_AUDIO";
    readonly HIGHLIGHT_ELEMENT: "HIGHLIGHT_ELEMENT";
    readonly DRAW_ARROW: "DRAW_ARROW";
    readonly CLEAR_ANNOTATIONS: "CLEAR_ANNOTATIONS";
    readonly ZOOM_TO_ELEMENT: "ZOOM_TO_ELEMENT";
    readonly ANALYZE_DOM: "ANALYZE_DOM";
    readonly BARGE_IN_DETECTED: "BARGE_IN_DETECTED";
    readonly ADAPT_GUIDANCE: "ADAPT_GUIDANCE";
    readonly SESSION_STATUS_CHANGED: "SESSION_STATUS_CHANGED";
    readonly CONNECTION_ERROR: "CONNECTION_ERROR";
    readonly AGENT_RESPONSE: "AGENT_RESPONSE";
};
export declare function createMessage(type: string, payload?: any): Omit<ExtensionMessage, 'source'>;
export declare function sendToBackground(type: string, payload?: any): Promise<any>;
export declare function sendToContent(tabId: number, type: string, payload?: any): Promise<any>;
export declare function sendToPopup(type: string, payload?: any): Promise<any>;
//# sourceMappingURL=messaging.d.ts.map