/******/ (() => { // webpackBootstrap
/******/ 	"use strict";
/******/ 	var __webpack_modules__ = ({

/***/ "./src/background/live-api-client.ts"
/*!*******************************************!*\
  !*** ./src/background/live-api-client.ts ***!
  \*******************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   LiveAPIClient: () => (/* binding */ LiveAPIClient)
/* harmony export */ });
class LiveAPIClient {
    ws = null;
    isConnected = false;
    onFunctionCall = null;
    sessionId;
    constructor() {
        this.sessionId = 'ext_' + Math.random().toString(36).substr(2, 9);
    }
    async connect(onFunctionCall) {
        this.onFunctionCall = onFunctionCall || null;
        const url = `ws://localhost:8000/ws/${this.sessionId}`;
        return new Promise((resolve, reject) => {
            console.log('🔌 Connecting to FixBot backend...');
            this.ws = new WebSocket(url);
            this.ws.onopen = () => {
                console.log('✅ Connected to FixBot backend');
                this.isConnected = true;
                resolve();
            };
            this.ws.onmessage = (event) => {
                try {
                    const data = JSON.parse(event.data);
                    this.handleBackendMessage(data);
                }
                catch (e) {
                    console.error('Parse error:', e);
                }
            };
            this.ws.onerror = (error) => {
                console.error('❌ WebSocket error:', error);
                reject(new Error('Connection failed. Is backend running?'));
            };
            this.ws.onclose = () => {
                console.log('👋 Connection closed');
                this.isConnected = false;
            };
        });
    }
    /**
     * 📸 Envoie une capture d'écran - CORRIGÉ pour matcher main.py
     */
    async sendFrame(base64Image) {
        if (!this.ws || !this.isConnected)
            return;
        // ✅ Match le format attendu par main.py: { type: "screen_frame", data: "..." }
        const message = {
            type: 'screen_frame',
            data: base64Image, // ← "data" pas "payload"
            timestamp: Date.now()
        };
        this.ws.send(JSON.stringify(message));
    }
    /**
     * 🎤 Envoie l'audio - CORRIGÉ pour matcher main.py
     */
    async sendAudio(audioBase64) {
        if (!this.ws || !this.isConnected)
            return;
        // ✅ Match le format: { type: "audio_chunk", data: "..." }
        const message = {
            type: 'audio_chunk', // ← "audio_chunk" pas "audio_input"
            data: audioBase64,
            timestamp: Date.now()
        };
        this.ws.send(JSON.stringify(message));
    }
    /**
     * 💬 Envoie du texte - CORRIGÉ pour matcher main.py
     */
    async sendText(text) {
        if (!this.ws || !this.isConnected)
            return;
        // ✅ Match le format: { type: "user_message", text: "..." }
        const message = {
            type: 'user_message', // ← "user_message" pas "user_text"
            text: text, // ← "text" direct, pas dans payload
            timestamp: Date.now()
        };
        this.ws.send(JSON.stringify(message));
    }
    /**
     * 📨 Gère les messages du backend
     */
    handleBackendMessage(data) {
        switch (data.type) {
            case 'agent_response':
                if (data.text) {
                    console.log('🤖 FixBot:', data.text);
                    this.speakText(data.text);
                }
                break;
            case 'annotation':
                console.log('🎨 Annotation:', data.action, data.args);
                if (this.onFunctionCall) {
                    this.onFunctionCall({
                        name: data.action,
                        args: data.args
                    });
                }
                // Envoie au content script
                chrome.runtime.sendMessage({
                    type: 'DRAW_ANNOTATION',
                    action: data.action,
                    args: data.args
                });
                break;
            case 'status':
                console.log('ℹ️ Status:', data.message);
                break;
            case 'error':
                console.error('❌ Error:', data.message);
                break;
            default:
                console.warn('Unknown message type:', data.type);
        }
    }
    speakText(text) {
        chrome.tts.speak(text, {
            rate: 1.0,
            pitch: 1.0,
            volume: 1.0,
            voiceName: 'Google US English',
            enqueue: true
        });
        chrome.runtime.sendMessage({
            type: 'AGENT_RESPONSE',
            payload: { text },
            timestamp: Date.now()
        });
    }
    disconnect() {
        this.ws?.close();
        this.isConnected = false;
    }
    isActive() {
        return this.isConnected;
    }
}
/* export class LiveAPIClient {
  private ws: WebSocket | null = null;
  private isConnected: boolean = false;
  private onFunctionCall: ((call: any) => void) | null = null;
  private apiKey: string;

  constructor(apiKey: string) {
    this.apiKey = apiKey;
  }

  async connect(onFunctionCall?: (call: any) => void): Promise<void> {
    this.onFunctionCall = onFunctionCall || null;

   // const url = `wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent?key=${this.apiKey}`;
    const url = `ws://localhost:8000/ws/fixbot-session`;

    return new Promise((resolve, reject) => {
      console.log('🔌 Connecting to Gemini Live API...');
      
      this.ws = new WebSocket(url);

      this.ws.onopen = () => {
        console.log('✅ Connected to Gemini Live API');
        this.isConnected = true;
        
        const setupMessage = {
          setup: {
            model: "models/gemini-2.5-flash-native-audio-preview-12-2025",
            generation_config: {
              response_modalities: ["AUDIO", "TEXT"],
              speech_config: {
                voice_config: {
                  prebuilt_voice_config: { voice_name: "Aoede" }
                }
              }
            },
            system_instruction: {
              parts: [{
                text: `You are FixBot, an expert technical support specialist. Be concise and helpful.`
              }]
            }
          }
        };
        
        this.ws!.send(JSON.stringify(setupMessage));
        resolve();
      };

      this.ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          this.handleMessage(data);
        } catch (e) {
          console.error('Parse error:', e);
        }
      };

      this.ws.onerror = (error) => {
        console.error('❌ WebSocket error:', error);
        reject(new Error('Connection failed. Check API key.'));
      };

      this.ws.onclose = () => {
        console.log('👋 Connection closed');
        this.isConnected = false;
      };
    });
  }

  async sendFrame(base64Image: string): Promise<void> {
    if (!this.ws || !this.isConnected) return;

    const message = {
      realtime_input: {
        media_chunks: [{
          mime_type: "image/jpeg",
          data: base64Image
        }]
      }
    };
    
    this.ws.send(JSON.stringify(message));
  }

  async sendAudio(audioBase64: string): Promise<void> {
    if (!this.ws || !this.isConnected) return;

    const message = {
      realtime_input: {
        media_chunks: [{
          mime_type: "audio/webm",
          data: audioBase64
        }]
      }
    };
    
    this.ws.send(JSON.stringify(message));
  }

  private handleMessage(data: any): void {
    if (data.serverContent?.modelTurn?.parts) {
      for (const part of data.serverContent.modelTurn.parts) {
        if (part.text) {
          console.log('🤖 FixBot:', part.text);
          this.speakText(part.text); // Use browser TTS instead of binary audio
        }
        
        if (part.functionCall && this.onFunctionCall) {
          this.onFunctionCall(part.functionCall);
        }
      }
    }
  }

  private speakText(text: string): void {
    // Use Chrome's text-to-speech (no eval, no atob)
    chrome.tts.speak(text, {
      rate: 1.0,
      pitch: 1.0,
      volume: 1.0,
      voiceName: 'Google US English',
      enqueue: true
    });

    // Also send to content script for display
    chrome.runtime.sendMessage({
      type: 'AGENT_RESPONSE',
      payload: { text },
      timestamp: Date.now()
    });
  }

  disconnect(): void {
    this.ws?.close();
    this.isConnected = false;
  }

  isActive(): boolean {
    return this.isConnected;
  }
} */ 


/***/ },

/***/ "./src/background/session-manager.ts"
/*!*******************************************!*\
  !*** ./src/background/session-manager.ts ***!
  \*******************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   SessionManager: () => (/* binding */ SessionManager)
/* harmony export */ });
/* harmony import */ var _shared_storage__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! ../shared/storage */ "./src/shared/storage.ts");

class SessionManager {
    currentSession = null;
    async createSession() {
        const session = {
            id: `session-${Date.now()}`,
            status: 'connecting',
            startTime: Date.now()
        };
        this.currentSession = session;
        await _shared_storage__WEBPACK_IMPORTED_MODULE_0__.FixBotStorage.setSessionState(session);
        return session;
    }
    async updateSession(updates) {
        if (!this.currentSession)
            return;
        this.currentSession = { ...this.currentSession, ...updates };
        await _shared_storage__WEBPACK_IMPORTED_MODULE_0__.FixBotStorage.setSessionState(this.currentSession);
    }
    async endSession() {
        if (this.currentSession) {
            this.currentSession.status = 'idle';
            this.currentSession.endTime = Date.now();
            await _shared_storage__WEBPACK_IMPORTED_MODULE_0__.FixBotStorage.setSessionState(this.currentSession);
        }
        this.currentSession = null;
    }
    getSession() {
        return this.currentSession;
    }
    getSessionId() {
        return this.currentSession?.id || null;
    }
    isActive() {
        return this.currentSession?.status === 'active';
    }
}


/***/ },

/***/ "./src/shared/constants.ts"
/*!*********************************!*\
  !*** ./src/shared/constants.ts ***!
  \*********************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   ANNOTATION_DEFAULTS: () => (/* binding */ ANNOTATION_DEFAULTS),
/* harmony export */   APP_SELECTORS: () => (/* binding */ APP_SELECTORS),
/* harmony export */   AUDIO_CONFIG: () => (/* binding */ AUDIO_CONFIG),
/* harmony export */   SESSION_STATES: () => (/* binding */ SESSION_STATES),
/* harmony export */   STORAGE_KEYS: () => (/* binding */ STORAGE_KEYS),
/* harmony export */   TIMING: () => (/* binding */ TIMING)
/* harmony export */ });
// Session states
const SESSION_STATES = {
    IDLE: 'idle',
    CONNECTING: 'connecting',
    ACTIVE: 'active',
    PAUSED: 'paused',
    ERROR: 'error'
};
// Annotation defaults
const ANNOTATION_DEFAULTS = {
    HIGHLIGHT_COLOR: '#FF6B35',
    HIGHLIGHT_DURATION: 10000,
    ARROW_COLOR: '#FF6B35',
    ANIMATION_STYLE: 'pulse',
    Z_INDEX: 2147483647
};
// Timing
const TIMING = {
    FRAME_INTERVAL: 1000, // Send frame every 1 second
    RECONNECT_DELAY: 3000,
    MAX_RECONNECT_ATTEMPTS: 5,
    INTERRUPTION_COOLDOWN: 500
};
// Selectors (for common enterprise apps)
const APP_SELECTORS = {
    SALESFORCE: {
        ERROR_MESSAGES: '.errorMsg, .pageError, [data-component-id="error"]',
        INPUT_FIELDS: 'input, textarea, select',
        SAVE_BUTTON: 'input[name=\"save\"], button[name=\"save\"]'
    },
    GENERIC: {
        ERROR_MESSAGES: '.error, .alert, [role=\"alert\"]',
        REQUIRED_FIELDS: '[required], .required',
        SUBMIT_BUTTONS: 'button[type=\"submit\"], input[type=\"submit\"]'
    }
};
// Audio
const AUDIO_CONFIG = {
    SAMPLE_RATE: 16000,
    CHANNELS: 1,
    BUFFER_SIZE: 4096
};
// Storage keys
const STORAGE_KEYS = {
    SESSION_STATE: 'fixbot_session_state',
    USER_SETTINGS: 'fixbot_user_settings',
    API_KEY: 'fixbot_api_key'
};


/***/ },

/***/ "./src/shared/messaging.ts"
/*!*********************************!*\
  !*** ./src/shared/messaging.ts ***!
  \*********************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   MESSAGE_TYPES: () => (/* binding */ MESSAGE_TYPES),
/* harmony export */   createMessage: () => (/* binding */ createMessage),
/* harmony export */   sendToBackground: () => (/* binding */ sendToBackground),
/* harmony export */   sendToContent: () => (/* binding */ sendToContent),
/* harmony export */   sendToPopup: () => (/* binding */ sendToPopup)
/* harmony export */ });
// Message types for internal communication
const MESSAGE_TYPES = {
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
};
// Create a proper message with timestamp
function createMessage(type, payload) {
    return {
        type,
        payload,
        timestamp: Date.now()
    };
}
// Send message to background script
async function sendToBackground(type, payload) {
    return chrome.runtime.sendMessage({
        type,
        payload,
        timestamp: Date.now(),
        source: 'content'
    });
}
// Send message to content script
async function sendToContent(tabId, type, payload) {
    return chrome.tabs.sendMessage(tabId, {
        type,
        payload,
        timestamp: Date.now(),
        source: 'background'
    });
}
// Send message to popup
async function sendToPopup(type, payload) {
    return chrome.runtime.sendMessage({
        type,
        payload,
        timestamp: Date.now(),
        source: 'background'
    });
}


/***/ },

/***/ "./src/shared/storage.ts"
/*!*******************************!*\
  !*** ./src/shared/storage.ts ***!
  \*******************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   FixBotStorage: () => (/* binding */ FixBotStorage)
/* harmony export */ });
/* harmony import */ var _constants__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! ./constants */ "./src/shared/constants.ts");

class FixBotStorage {
    static async get(key) {
        const result = await chrome.storage.local.get(key);
        return result[key];
    }
    static async set(key, value) {
        await chrome.storage.local.set({ [key]: value });
    }
    static async remove(key) {
        await chrome.storage.local.remove(key);
    }
    static async getSessionState() {
        return this.get(_constants__WEBPACK_IMPORTED_MODULE_0__.STORAGE_KEYS.SESSION_STATE);
    }
    static async setSessionState(state) {
        return this.set(_constants__WEBPACK_IMPORTED_MODULE_0__.STORAGE_KEYS.SESSION_STATE, state);
    }
    static async clearSession() {
        await this.remove(_constants__WEBPACK_IMPORTED_MODULE_0__.STORAGE_KEYS.SESSION_STATE);
    }
}


/***/ }

/******/ 	});
/************************************************************************/
/******/ 	// The module cache
/******/ 	var __webpack_module_cache__ = {};
/******/ 	
/******/ 	// The require function
/******/ 	function __webpack_require__(moduleId) {
/******/ 		// Check if module is in cache
/******/ 		var cachedModule = __webpack_module_cache__[moduleId];
/******/ 		if (cachedModule !== undefined) {
/******/ 			return cachedModule.exports;
/******/ 		}
/******/ 		// Create a new module (and put it into the cache)
/******/ 		var module = __webpack_module_cache__[moduleId] = {
/******/ 			// no module.id needed
/******/ 			// no module.loaded needed
/******/ 			exports: {}
/******/ 		};
/******/ 	
/******/ 		// Execute the module function
/******/ 		if (!(moduleId in __webpack_modules__)) {
/******/ 			delete __webpack_module_cache__[moduleId];
/******/ 			var e = new Error("Cannot find module '" + moduleId + "'");
/******/ 			e.code = 'MODULE_NOT_FOUND';
/******/ 			throw e;
/******/ 		}
/******/ 		__webpack_modules__[moduleId](module, module.exports, __webpack_require__);
/******/ 	
/******/ 		// Return the exports of the module
/******/ 		return module.exports;
/******/ 	}
/******/ 	
/************************************************************************/
/******/ 	/* webpack/runtime/define property getters */
/******/ 	(() => {
/******/ 		// define getter functions for harmony exports
/******/ 		__webpack_require__.d = (exports, definition) => {
/******/ 			for(var key in definition) {
/******/ 				if(__webpack_require__.o(definition, key) && !__webpack_require__.o(exports, key)) {
/******/ 					Object.defineProperty(exports, key, { enumerable: true, get: definition[key] });
/******/ 				}
/******/ 			}
/******/ 		};
/******/ 	})();
/******/ 	
/******/ 	/* webpack/runtime/hasOwnProperty shorthand */
/******/ 	(() => {
/******/ 		__webpack_require__.o = (obj, prop) => (Object.prototype.hasOwnProperty.call(obj, prop))
/******/ 	})();
/******/ 	
/******/ 	/* webpack/runtime/make namespace object */
/******/ 	(() => {
/******/ 		// define __esModule on exports
/******/ 		__webpack_require__.r = (exports) => {
/******/ 			if(typeof Symbol !== 'undefined' && Symbol.toStringTag) {
/******/ 				Object.defineProperty(exports, Symbol.toStringTag, { value: 'Module' });
/******/ 			}
/******/ 			Object.defineProperty(exports, '__esModule', { value: true });
/******/ 		};
/******/ 	})();
/******/ 	
/************************************************************************/
var __webpack_exports__ = {};
// This entry needs to be wrapped in an IIFE because it needs to be isolated against other modules in the chunk.
(() => {
/*!*********************************!*\
  !*** ./src/background/index.ts ***!
  \*********************************/
__webpack_require__.r(__webpack_exports__);
/* harmony import */ var _live_api_client__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! ./live-api-client */ "./src/background/live-api-client.ts");
/* harmony import */ var _session_manager__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! ./session-manager */ "./src/background/session-manager.ts");
/* harmony import */ var _shared_messaging__WEBPACK_IMPORTED_MODULE_2__ = __webpack_require__(/*! ../shared/messaging */ "./src/shared/messaging.ts");



const sessionManager = new _session_manager__WEBPACK_IMPORTED_MODULE_1__.SessionManager();
let liveClient = null;
console.log('FixBot: Background service worker started');
chrome.runtime.onInstalled.addListener((details) => {
    console.log('FixBot: Extension installed', details.reason);
    chrome.storage.local.set({
        fixbot_settings: { autoStart: false, highlightColor: '#FF6B35', audioEnabled: true }
    });
});
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    handleMessage(message, sender, sendResponse);
    return true;
});
async function ensureContentScriptInjected(tabId) {
    try {
        // Try to ping content script
        await chrome.tabs.sendMessage(tabId, { type: 'PING' });
        return true;
    }
    catch (e) {
        // Content script not loaded, inject it manually
        try {
            await chrome.scripting.executeScript({
                target: { tabId },
                files: ['content.js']
            });
            await chrome.scripting.insertCSS({
                target: { tabId },
                files: ['content.css']
            });
            // Wait a bit for script to initialize
            await new Promise(resolve => setTimeout(resolve, 500));
            return true;
        }
        catch (injectError) {
            console.error('Failed to inject content script:', injectError);
            return false;
        }
    }
}
async function handleMessage(message, sender, sendResponse) {
    const tabId = sender.tab?.id || (await chrome.tabs.query({ active: true, currentWindow: true }))[0]?.id;
    try {
        switch (message.type) {
            case 'CONTENT_SCRIPT_READY':
                console.log(`FixBot: Content script ready on ${message.url}`);
                sendResponse({ success: true });
                break;
            case _shared_messaging__WEBPACK_IMPORTED_MODULE_2__.MESSAGE_TYPES.START_SESSION:
                if (!tabId) {
                    throw new Error('No active tab found');
                }
                // Ensure content script is injected
                const injected = await ensureContentScriptInjected(tabId);
                if (!injected) {
                    throw new Error('Could not inject content script. Make sure you are on a regular web page (not chrome:// or edge://)');
                }
                await sessionManager.createSession();
                await (0,_shared_messaging__WEBPACK_IMPORTED_MODULE_2__.sendToContent)(tabId, _shared_messaging__WEBPACK_IMPORTED_MODULE_2__.MESSAGE_TYPES.START_SESSION);
                sendResponse({ success: true, sessionId: sessionManager.getSessionId() });
                break;
            case _shared_messaging__WEBPACK_IMPORTED_MODULE_2__.MESSAGE_TYPES.START_SCREEN_SHARE:
                if (!tabId) {
                    throw new Error('No active tab found');
                }
                // Check if we have permission to access the tab
                const tab = await chrome.tabs.get(tabId);
                if (!tab.url?.startsWith('http')) {
                    throw new Error('Cannot access this page type. Please navigate to a regular website.');
                }
                // ✅ CORRIGÉ: Initialise LiveAPIClient SANS apiKey
                if (!liveClient) {
                    liveClient = new _live_api_client__WEBPACK_IMPORTED_MODULE_0__.LiveAPIClient(); // ← Plus de paramètre !
                    // ✅ AJOUTÉ: Configure le callback pour les annotations AVANT connect()
                    await liveClient.connect((funcCall) => {
                        console.log('🎨 Function call from backend:', funcCall);
                        // Envoie l'annotation au content script pour dessiner
                        if (tabId) {
                            (0,_shared_messaging__WEBPACK_IMPORTED_MODULE_2__.sendToContent)(tabId, _shared_messaging__WEBPACK_IMPORTED_MODULE_2__.MESSAGE_TYPES.HIGHLIGHT_ELEMENT, {
                                action: funcCall.name,
                                args: funcCall.args
                            });
                        }
                    });
                }
                // Start screen share in content script
                const response = await (0,_shared_messaging__WEBPACK_IMPORTED_MODULE_2__.sendToContent)(tabId, _shared_messaging__WEBPACK_IMPORTED_MODULE_2__.MESSAGE_TYPES.START_SCREEN_SHARE);
                sendResponse(response);
                break;
            case _shared_messaging__WEBPACK_IMPORTED_MODULE_2__.MESSAGE_TYPES.SCREEN_FRAME:
                if (liveClient && message.payload?.frame) {
                    await liveClient.sendFrame(message.payload.frame);
                }
                sendResponse({ success: true });
                break;
            case _shared_messaging__WEBPACK_IMPORTED_MODULE_2__.MESSAGE_TYPES.AUDIO_CHUNK:
                if (liveClient && message.payload?.audio) {
                    await liveClient.sendAudio(message.payload.audio);
                }
                sendResponse({ success: true });
                break;
            case _shared_messaging__WEBPACK_IMPORTED_MODULE_2__.MESSAGE_TYPES.STOP_SESSION:
                liveClient?.disconnect();
                liveClient = null;
                await sessionManager.endSession();
                sendResponse({ success: true });
                break;
            case _shared_messaging__WEBPACK_IMPORTED_MODULE_2__.MESSAGE_TYPES.HIGHLIGHT_ELEMENT:
            case _shared_messaging__WEBPACK_IMPORTED_MODULE_2__.MESSAGE_TYPES.DRAW_ARROW:
            case _shared_messaging__WEBPACK_IMPORTED_MODULE_2__.MESSAGE_TYPES.CLEAR_ANNOTATIONS:
                if (tabId) {
                    const response = await (0,_shared_messaging__WEBPACK_IMPORTED_MODULE_2__.sendToContent)(tabId, message.type, message.payload);
                    sendResponse(response);
                }
                break;
            default:
                sendResponse({ success: false, error: 'Unknown message type' });
        }
    }
    catch (error) {
        console.error('FixBot Background: Error', error);
        sendResponse({ success: false, error: error.message });
    }
}
// Handle tab changes
chrome.tabs.onActivated.addListener(async (activeInfo) => {
    // Optional: Pause/resume session based on tab
});
// Keep service worker alive
setInterval(() => {
    console.log('FixBot: Keep alive');
}, 20000);

})();

/******/ })()
;
//# sourceMappingURL=background.js.map