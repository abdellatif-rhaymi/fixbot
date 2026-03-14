import { ExtensionMessage } from './types';

// Message types for internal communication
export const MESSAGE_TYPES = {
  // Session control
  START_SESSION: 'START_SESSION',
  STOP_SESSION: 'STOP_SESSION',
  PAUSE_SESSION: 'PAUSE_SESSION',
  RESUME_SESSION: 'RESUME_SESSION',
  
  // Screen capture
  START_SCREEN_SHARE: 'START_SCREEN_SHARE',
  STOP_SCREEN_SHARE: 'STOP_SCREEN_SHARE',
  SCREEN_FRAME: 'SCREEN_FRAME',
  
  // Audio
  START_AUDIO_CAPTURE: 'START_AUDIO_CAPTURE',
  STOP_AUDIO_CAPTURE: 'STOP_AUDIO_CAPTURE',
  AUDIO_CHUNK: 'AUDIO_CHUNK',
  PLAY_AUDIO: 'PLAY_AUDIO',
  
  // Annotations
  HIGHLIGHT_ELEMENT: 'HIGHLIGHT_ELEMENT',
  DRAW_ARROW: 'DRAW_ARROW',
  CLEAR_ANNOTATIONS: 'CLEAR_ANNOTATIONS',
  ZOOM_TO_ELEMENT: 'ZOOM_TO_ELEMENT',
  
  // DOM Analysis
  ANALYZE_DOM: 'ANALYZE_DOM',
  
  // Interruptions
  BARGE_IN_DETECTED: 'BARGE_IN_DETECTED',
  ADAPT_GUIDANCE: 'ADAPT_GUIDANCE',
  
  // Status
  SESSION_STATUS_CHANGED: 'SESSION_STATUS_CHANGED',
  CONNECTION_ERROR: 'CONNECTION_ERROR',
  AGENT_RESPONSE: 'AGENT_RESPONSE'
} as const;

// Create a proper message with timestamp
export function createMessage(type: string, payload?: any): Omit<ExtensionMessage, 'source'> {
  return {
    type,
    payload,
    timestamp: Date.now()
  };
}

// Send message to background script
export async function sendToBackground(type: string, payload?: any): Promise<any> {
  return chrome.runtime.sendMessage({
    type,
    payload,
    timestamp: Date.now(),
    source: 'content'
  });
}

// Send message to content script
export async function sendToContent(tabId: number, type: string, payload?: any): Promise<any> {
  return chrome.tabs.sendMessage(tabId, {
    type,
    payload,
    timestamp: Date.now(),
    source: 'background'
  });
}

// Send message to popup
export async function sendToPopup(type: string, payload?: any): Promise<any> {
  return chrome.runtime.sendMessage({
    type,
    payload,
    timestamp: Date.now(),
    source: 'background'
  });
}