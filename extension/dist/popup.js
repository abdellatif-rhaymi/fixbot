/******/ (() => { // webpackBootstrap
/******/ 	"use strict";
/******/ 	var __webpack_modules__ = ({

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
/*!****************************!*\
  !*** ./src/popup/index.ts ***!
  \****************************/
__webpack_require__.r(__webpack_exports__);
/* harmony import */ var _shared_messaging__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! ../shared/messaging */ "./src/shared/messaging.ts");
/* harmony import */ var _shared_storage__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! ../shared/storage */ "./src/shared/storage.ts");


const startBtn = document.getElementById('start-btn');
const stopBtn = document.getElementById('stop-btn');
const statusDot = document.getElementById('status-dot');
const statusText = document.getElementById('status-text');
const sessionInfo = document.getElementById('session-info');
const sessionId = document.getElementById('session-id');
const apiKeyInput = document.getElementById('api-key');
const toggleApiBtn = document.getElementById('toggle-api');
const errorDisplay = document.getElementById('error-display');
let isSessionActive = false;
async function init() {
    const savedKey = await _shared_storage__WEBPACK_IMPORTED_MODULE_1__.FixBotStorage.get('fixbot_api_key');
    if (savedKey)
        apiKeyInput.value = savedKey;
    const session = await _shared_storage__WEBPACK_IMPORTED_MODULE_1__.FixBotStorage.getSessionState();
    if (session && session.status === 'active') {
        updateUIForActiveSession(session.id);
    }
    startBtn.addEventListener('click', startSession);
    stopBtn.addEventListener('click', stopSession);
    toggleApiBtn.addEventListener('click', toggleApiKey);
    apiKeyInput.addEventListener('change', saveApiKey);
}
async function startSession() {
    try {
        const apiKey = apiKeyInput.value.trim();
        if (!apiKey) {
            showError('Please enter your Gemini API Key');
            apiKeyInput.classList.remove('hidden');
            return;
        }
        await _shared_storage__WEBPACK_IMPORTED_MODULE_1__.FixBotStorage.set('fixbot_api_key', apiKey);
        // Update UI
        startBtn.disabled = true;
        startBtn.textContent = 'Initializing...';
        statusDot.className = 'status-dot active';
        statusText.textContent = 'Connecting to FixBot...';
        // Get current tab
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
        if (!tab?.id) {
            throw new Error('No active tab found');
        }
        // Check if we're on a valid page
        if (!tab.url?.startsWith('http')) {
            throw new Error('Please navigate to a website (not a browser page) to use FixBot');
        }
        // Step 1: Start session (injects content script)
        const sessionResponse = await chrome.runtime.sendMessage({
            type: _shared_messaging__WEBPACK_IMPORTED_MODULE_0__.MESSAGE_TYPES.START_SESSION,
            timestamp: Date.now()
        });
        if (!sessionResponse.success) {
            throw new Error(sessionResponse.error || 'Failed to start session');
        }
        // Step 2: Start screen share (triggers permission dialog)
        startBtn.textContent = 'Select screen to share...';
        const screenResponse = await chrome.tabs.sendMessage(tab.id, {
            type: _shared_messaging__WEBPACK_IMPORTED_MODULE_0__.MESSAGE_TYPES.START_SCREEN_SHARE,
            timestamp: Date.now()
        });
        if (!screenResponse.success) {
            if (screenResponse.needsUserAction) {
                // User cancelled permission - allow retry
                startBtn.disabled = false;
                startBtn.textContent = 'Retry Screen Share';
                statusText.textContent = 'Permission needed - click Retry';
                showError('Please allow screen sharing when prompted');
                return;
            }
            throw new Error(screenResponse.error || 'Screen share failed');
        }
        // Success!
        updateUIForActiveSession(sessionResponse.sessionId);
        clearError();
    }
    catch (error) {
        showError(error.message);
        resetUI();
    }
}
async function stopSession() {
    try {
        stopBtn.disabled = true;
        stopBtn.textContent = 'Stopping...';
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
        if (tab?.id) {
            await chrome.tabs.sendMessage(tab.id, {
                type: _shared_messaging__WEBPACK_IMPORTED_MODULE_0__.MESSAGE_TYPES.STOP_SCREEN_SHARE,
                timestamp: Date.now()
            });
        }
        await chrome.runtime.sendMessage({
            type: _shared_messaging__WEBPACK_IMPORTED_MODULE_0__.MESSAGE_TYPES.STOP_SESSION,
            timestamp: Date.now()
        });
        resetUI();
    }
    catch (error) {
        showError(error.message);
    }
}
function updateUIForActiveSession(id) {
    isSessionActive = true;
    startBtn.classList.add('hidden');
    stopBtn.classList.remove('hidden');
    stopBtn.disabled = false;
    stopBtn.textContent = 'Stop Session';
    statusDot.className = 'status-dot active';
    statusText.textContent = '✅ FixBot is watching your screen';
    sessionInfo.classList.remove('hidden');
    sessionId.textContent = id.substring(0, 8) + '...';
}
function resetUI() {
    isSessionActive = false;
    startBtn.classList.remove('hidden');
    startBtn.disabled = false;
    startBtn.textContent = 'Start FixBot Session';
    stopBtn.classList.add('hidden');
    statusDot.className = 'status-dot';
    statusText.textContent = 'Ready to start';
    sessionInfo.classList.add('hidden');
}
function toggleApiKey() {
    apiKeyInput.classList.toggle('hidden');
}
async function saveApiKey() {
    const key = apiKeyInput.value.trim();
    if (key)
        await _shared_storage__WEBPACK_IMPORTED_MODULE_1__.FixBotStorage.set('fixbot_api_key', key);
}
function showError(message) {
    errorDisplay.textContent = message;
    errorDisplay.classList.remove('hidden');
}
function clearError() {
    errorDisplay.classList.add('hidden');
}
document.addEventListener('DOMContentLoaded', init);

})();

/******/ })()
;
//# sourceMappingURL=popup.js.map