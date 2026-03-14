/******/ (() => { // webpackBootstrap
/******/ 	"use strict";
/******/ 	var __webpack_modules__ = ({

/***/ "./src/content/dom-analyzer.ts"
/*!*************************************!*\
  !*** ./src/content/dom-analyzer.ts ***!
  \*************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   DOMAnalyzer: () => (/* binding */ DOMAnalyzer)
/* harmony export */ });
class DOMAnalyzer {
    // Find elements that look like error messages
    findErrorElements() {
        const selectors = [
            '.error', '.errorMsg', '.alert', '.alert-danger',
            '[role="alert"]', '.text-danger', '.has-error',
            '.slds-theme--error', '.slds-theme_error', // Salesforce
            '.pageError', '.errorMessage', '.form-error'
        ];
        const elements = [];
        for (const selector of selectors) {
            const nodes = document.querySelectorAll(selector);
            nodes.forEach(node => {
                if (this.isVisible(node)) {
                    elements.push(this.extractElementInfo(node));
                }
            });
        }
        return elements;
    }
    // Find empty required fields
    findEmptyRequiredFields() {
        const inputs = document.querySelectorAll('input, textarea, select');
        const emptyRequired = [];
        inputs.forEach(input => {
            const isRequired = input.hasAttribute('required') ||
                input.classList.contains('required') ||
                input.getAttribute('aria-required') === 'true';
            const isEmpty = !input.value;
            if (isRequired && isEmpty && this.isVisible(input)) {
                emptyRequired.push(this.extractElementInfo(input));
            }
        });
        return emptyRequired;
    }
    // Find element by text content
    findElementByText(text) {
        // Use a simpler approach without TreeWalker for now
        const allElements = document.querySelectorAll('*');
        for (const element of Array.from(allElements)) {
            if (element.textContent?.toLowerCase().includes(text.toLowerCase())) {
                if (this.isVisible(element)) {
                    return this.extractElementInfo(element);
                }
            }
        }
        return null;
    }
    // Get best CSS selector for element
    getSelector(element) {
        // Try ID first
        if (element.id) {
            return `#${element.id}`;
        }
        // Try data attributes
        for (const attr of element.attributes) {
            if (attr.name.startsWith('data-') && attr.value) {
                return `[${attr.name}="${attr.value}"]`;
            }
        }
        // Try name attribute
        const name = element.getAttribute('name');
        if (name) {
            return `${element.tagName.toLowerCase()}[name="${name}"]`;
        }
        // Build path
        const path = [];
        let current = element;
        while (current && current !== document.body) {
            let selector = current.tagName.toLowerCase();
            if (current.className) {
                const classes = current.className.split(' ')
                    .filter(c => c && !c.includes(' '))
                    .slice(0, 2)
                    .join('.');
                if (classes)
                    selector += `.${classes}`;
            }
            path.unshift(selector);
            current = current.parentElement;
        }
        return path.join(' > ');
    }
    extractElementInfo(element) {
        const rect = element.getBoundingClientRect();
        const attributes = {};
        for (const attr of element.attributes) {
            attributes[attr.name] = attr.value;
        }
        return {
            selector: this.getSelector(element),
            tagName: element.tagName.toLowerCase(),
            textContent: element.textContent?.substring(0, 100),
            placeholder: element.placeholder,
            rect: rect,
            attributes,
            isVisible: this.isVisible(element)
        };
    }
    isVisible(element) {
        const rect = element.getBoundingClientRect();
        const style = window.getComputedStyle(element);
        return rect.width > 0 &&
            rect.height > 0 &&
            style.visibility !== 'hidden' &&
            style.display !== 'none' &&
            style.opacity !== '0';
    }
}


/***/ },

/***/ "./src/content/overlay-manager.ts"
/*!****************************************!*\
  !*** ./src/content/overlay-manager.ts ***!
  \****************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   OverlayManager: () => (/* binding */ OverlayManager)
/* harmony export */ });
/* harmony import */ var _shared_constants__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! ../shared/constants */ "./src/shared/constants.ts");
/* harmony import */ var _shared_messaging__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! ../shared/messaging */ "./src/shared/messaging.ts");


class OverlayManager {
    shadowHost = null;
    shadowRoot = null;
    canvas = null;
    ctx = null;
    isActive = false;
    resizeObserver = null;
    currentAnnotations = new Map();
    constructor() {
        this.init();
    }
    init() {
        // Listen for messages from background script
        chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
            this.handleMessage(message).then(sendResponse).catch(err => {
                sendResponse({ success: false, error: err.message });
            });
            return true; // Keep channel open for async
        });
        // Handle window resize
        window.addEventListener('resize', () => this.handleResize());
        window.addEventListener('scroll', () => this.handleScroll(), true);
    }
    async injectOverlay() {
        if (this.shadowHost)
            return;
        // Remove any existing overlay
        const existing = document.getElementById('fixbot-overlay-host');
        if (existing)
            existing.remove();
        // Create shadow host
        this.shadowHost = document.createElement('div');
        this.shadowHost.id = 'fixbot-overlay-host';
        // Attach closed shadow DOM for maximum isolation
        this.shadowRoot = this.shadowHost.attachShadow({ mode: 'closed' });
        // Inject HTML structure with CSS
        this.shadowRoot.innerHTML = `
      <style>
        ${this.getStyles()}
      </style>
      <div class="fixbot-overlay-container">
        <canvas class="annotation-canvas"></canvas>
        <svg class="fixbot-arrow-svg">
          <defs>
            <marker id="fixbot-arrowhead" markerWidth="10" markerHeight="7" 
                    refX="9" refY="3.5" orient="auto">
              <polygon points="0 0, 10 3.5, 0 7" fill="#FF6B35" />
            </marker>
          </defs>
        </svg>
        <div class="annotations-layer"></div>
      </div>
    `;
        document.body.appendChild(this.shadowHost);
        // Initialize canvas
        this.canvas = this.shadowRoot.querySelector('.annotation-canvas');
        this.ctx = this.canvas?.getContext('2d') || null;
        this.resizeCanvas();
        // Observe DOM changes
        this.resizeObserver = new ResizeObserver(() => this.handleResize());
        this.resizeObserver.observe(document.body);
        this.isActive = true;
        console.log('FixBot: Overlay injected');
    }
    getStyles() {
        return `
      :host { all: initial; }
      .fixbot-overlay-container {
        position: fixed;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        pointer-events: none;
        z-index: 2147483647;
        overflow: hidden;
      }
      .annotation-canvas {
        position: absolute;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
      }
      .annotations-layer {
        position: absolute;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
      }
      .fixbot-highlight {
        position: absolute;
        border: 3px solid #FF6B35;
        border-radius: 4px;
        box-shadow: 0 0 0 9999px rgba(0,0,0,0.4), 0 0 20px rgba(255,107,53,0.6);
        pointer-events: none;
        animation: fixbot-pulse 2s ease-in-out infinite;
      }
      .fixbot-highlight-label {
        position: absolute;
        top: -35px;
        left: 0;
        background: #FF6B35;
        color: white;
        padding: 6px 12px;
        border-radius: 6px;
        font-family: system-ui, sans-serif;
        font-size: 13px;
        font-weight: 600;
        white-space: nowrap;
        box-shadow: 0 4px 12px rgba(0,0,0,0.3);
        pointer-events: none;
      }
      @keyframes fixbot-pulse {
        0%, 100% { box-shadow: 0 0 0 9999px rgba(0,0,0,0.4), 0 0 20px rgba(255,107,53,0.6); }
        50% { box-shadow: 0 0 0 9999px rgba(0,0,0,0.4), 0 0 40px rgba(255,107,53,0.9); }
      }
      .fixbot-arrow-svg {
        position: absolute;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        pointer-events: none;
        overflow: visible;
      }
      .fixbot-arrow-path {
        fill: none;
        stroke: #FF6B35;
        stroke-width: 4;
        stroke-linecap: round;
        marker-end: url(#fixbot-arrowhead);
      }
    `;
    }
    async highlightElement(selector, coordinates, label, color = _shared_constants__WEBPACK_IMPORTED_MODULE_0__.ANNOTATION_DEFAULTS.HIGHLIGHT_COLOR, duration = _shared_constants__WEBPACK_IMPORTED_MODULE_0__.ANNOTATION_DEFAULTS.HIGHLIGHT_DURATION) {
        await this.injectOverlay();
        let rect;
        let element = null;
        // Try to find element by selector
        if (selector) {
            element = document.querySelector(selector);
            if (element) {
                rect = element.getBoundingClientRect();
                // Scroll into view smoothly
                element.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }
        }
        // Fallback to coordinates
        if (!rect && coordinates) {
            rect = new DOMRect(coordinates.x, coordinates.y, coordinates.width || 200, coordinates.height || 40);
        }
        if (!rect) {
            console.error('FixBot: No element or coordinates provided for highlight');
            return;
        }
        // Create highlight
        const annotationsLayer = this.shadowRoot.querySelector('.annotations-layer');
        const highlightId = `highlight-${Date.now()}`;
        const highlight = document.createElement('div');
        highlight.id = highlightId;
        highlight.className = 'fixbot-highlight';
        highlight.style.cssText = `
      left: ${rect.left + window.scrollX}px;
      top: ${rect.top + window.scrollY}px;
      width: ${rect.width}px;
      height: ${rect.height}px;
      border-color: ${color};
      box-shadow: 0 0 0 9999px rgba(0,0,0,0.4), 0 0 20px ${color}99;
    `;
        // Add label
        if (label) {
            const labelEl = document.createElement('div');
            labelEl.className = 'fixbot-highlight-label';
            labelEl.textContent = label;
            labelEl.style.background = color;
            highlight.appendChild(labelEl);
        }
        annotationsLayer.appendChild(highlight);
        this.currentAnnotations.set(highlightId, highlight);
        // Auto-remove after duration
        setTimeout(() => {
            highlight.remove();
            this.currentAnnotations.delete(highlightId);
        }, duration);
        console.log(`FixBot: Highlighted element at (${rect.left}, ${rect.top})`);
    }
    drawArrow(from, to, curve = true) {
        return new Promise((resolve) => {
            if (!this.shadowRoot) {
                resolve();
                return;
            }
            const svg = this.shadowRoot.querySelector('.fixbot-arrow-svg');
            const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
            path.classList.add('fixbot-arrow-path');
            // Calculate path
            let d;
            if (curve) {
                // Quadratic bezier curve
                const midX = (from.x + to.x) / 2;
                const midY = Math.min(from.y, to.y) - 50;
                d = `M ${from.x} ${from.y} Q ${midX} ${midY} ${to.x} ${to.y}`;
            }
            else {
                d = `M ${from.x} ${from.y} L ${to.x} ${to.y}`;
            }
            path.setAttribute('d', d);
            svg.appendChild(path);
            // Animate drawing
            const length = path.getTotalLength();
            path.style.strokeDasharray = `${length}`;
            path.style.strokeDashoffset = `${length}`;
            path.animate([
                { strokeDashoffset: length },
                { strokeDashoffset: 0 }
            ], {
                duration: 800,
                easing: 'ease-out',
                fill: 'forwards'
            }).onfinish = () => resolve();
        });
    }
    clearAnnotations() {
        if (!this.shadowRoot)
            return;
        // Clear DOM annotations
        const annotationsLayer = this.shadowRoot.querySelector('.annotations-layer');
        if (annotationsLayer) {
            annotationsLayer.innerHTML = '';
        }
        this.currentAnnotations.clear();
        // Clear canvas
        if (this.ctx && this.canvas) {
            this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        }
        // Clear SVG arrows
        const svg = this.shadowRoot.querySelector('.fixbot-arrow-svg');
        const paths = svg?.querySelectorAll('.fixbot-arrow-path');
        paths?.forEach(p => p.remove());
        console.log('FixBot: All annotations cleared');
    }
    showToast(message, duration = 5000) {
        if (!this.shadowRoot)
            return;
        const container = this.shadowRoot.querySelector('.fixbot-overlay-container');
        const toast = document.createElement('div');
        toast.className = 'fixbot-toast';
        toast.textContent = message;
        container.appendChild(toast);
        setTimeout(() => toast.remove(), duration);
    }
    showListeningIndicator() {
        if (!this.shadowRoot)
            return;
        // Remove existing indicator
        const existing = this.shadowRoot.querySelector('.fixbot-listening');
        if (existing)
            existing.remove();
        const indicator = document.createElement('div');
        indicator.className = 'fixbot-listening';
        indicator.innerHTML = `
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2">
        <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"></path>
        <path d="M19 10v2a7 7 0 0 1-14 0v-2"></path>
        <line x1="12" y1="19" x2="12" y2="23"></line>
        <line x1="8" y1="23" x2="16" y2="23"></line>
      </svg>
    `;
        this.shadowRoot.querySelector('.fixbot-overlay-container').appendChild(indicator);
    }
    hideListeningIndicator() {
        if (!this.shadowRoot)
            return;
        const indicator = this.shadowRoot.querySelector('.fixbot-listening');
        if (indicator)
            indicator.remove();
    }
    async handleMessage(message) {
        switch (message.type) {
            case _shared_messaging__WEBPACK_IMPORTED_MODULE_1__.MESSAGE_TYPES.HIGHLIGHT_ELEMENT:
                await this.highlightElement(message.payload?.selector, message.payload?.coordinates, message.payload?.label, message.payload?.color, message.payload?.duration);
                return { success: true };
            case _shared_messaging__WEBPACK_IMPORTED_MODULE_1__.MESSAGE_TYPES.DRAW_ARROW:
                await this.drawArrow(message.payload?.from, message.payload?.to, message.payload?.curve);
                return { success: true };
            case _shared_messaging__WEBPACK_IMPORTED_MODULE_1__.MESSAGE_TYPES.CLEAR_ANNOTATIONS:
                this.clearAnnotations();
                return { success: true };
            case _shared_messaging__WEBPACK_IMPORTED_MODULE_1__.MESSAGE_TYPES.START_SESSION:
                await this.injectOverlay();
                this.showToast('FixBot session started');
                return { success: true };
            case _shared_messaging__WEBPACK_IMPORTED_MODULE_1__.MESSAGE_TYPES.BARGE_IN_DETECTED:
                this.showListeningIndicator();
                return { success: true };
            default:
                return { success: false, error: 'Unknown message type' };
        }
    }
    resizeCanvas() {
        if (!this.canvas)
            return;
        this.canvas.width = window.innerWidth;
        this.canvas.height = window.innerHeight;
    }
    handleResize() {
        this.resizeCanvas();
        // Reposition annotations if needed
    }
    handleScroll() {
        // Update annotation positions on scroll
    }
    destroy() {
        this.clearAnnotations();
        this.resizeObserver?.disconnect();
        this.shadowHost?.remove();
        this.shadowHost = null;
        this.shadowRoot = null;
        this.canvas = null;
        this.ctx = null;
        this.isActive = false;
    }
}


/***/ },

/***/ "./src/content/webrtc-handler.ts"
/*!***************************************!*\
  !*** ./src/content/webrtc-handler.ts ***!
  \***************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   WebRTCHandler: () => (/* binding */ WebRTCHandler)
/* harmony export */ });
class WebRTCHandler {
    screenStream = null;
    audioStream = null;
    onFrame = null;
    videoElement = null;
    canvas = null;
    isCapturing = false;
    frameInterval = null;
    async startScreenCapture(onFrame) {
        if (this.isCapturing) {
            throw new Error('Already capturing screen. Stop current session first.');
        }
        this.onFrame = onFrame;
        try {
            console.log('🔴 FixBot: Requesting screen share...');
            // Use standard getDisplayMedia (no special permissions needed in manifest)
            this.screenStream = await navigator.mediaDevices.getDisplayMedia({
                video: {
                    width: { max: 1280 }, // Lower resolution for API
                    height: { max: 720 },
                    frameRate: { max: 1 } // 1 FPS to save bandwidth
                },
                audio: false
            });
            this.isCapturing = true;
            console.log('✅ Screen capture started');
            // Create video element to capture frames
            this.videoElement = document.createElement('video');
            this.videoElement.srcObject = this.screenStream;
            this.videoElement.muted = true;
            // Create canvas for frame extraction
            this.canvas = document.createElement('canvas');
            this.canvas.width = 640;
            this.canvas.height = 360;
            // Handle user stopping share via browser UI
            const videoTrack = this.screenStream.getVideoTracks()[0];
            videoTrack.onended = () => {
                console.log('👋 Screen share stopped by user');
                this.stopAll();
            };
            // Wait for video to be ready, then start frame loop
            this.videoElement.onloadedmetadata = () => {
                console.log('🎥 Video ready, starting frame capture');
                this.videoElement?.play();
                this.startFrameLoop();
            };
            return this.screenStream;
        }
        catch (error) {
            this.isCapturing = false;
            console.error('❌ Screen capture failed:', error);
            throw error;
        }
    }
    async startAudioCapture() {
        try {
            console.log('🎤 Requesting microphone...');
            this.audioStream = await navigator.mediaDevices.getUserMedia({
                audio: {
                    echoCancellation: true,
                    noiseSuppression: true,
                    sampleRate: 16000,
                    channelCount: 1
                },
                video: false
            });
            console.log('✅ Microphone access granted');
            // Use modern MediaRecorder instead of deprecated ScriptProcessorNode
            this.recordAudio();
            return this.audioStream;
        }
        catch (error) {
            console.warn('⚠️ Microphone access denied:', error);
            // Don't throw - audio is optional
            return Promise.reject(error);
        }
    }
    startFrameLoop() {
        if (!this.videoElement || !this.canvas) {
            console.error('Video or canvas not initialized');
            return;
        }
        const ctx = this.canvas.getContext('2d');
        if (!ctx) {
            console.error('Could not get canvas context');
            return;
        }
        const captureFrame = () => {
            if (!this.isCapturing || !this.videoElement || this.videoElement.paused) {
                return;
            }
            try {
                // Check if video has data
                if (this.videoElement.readyState < 2) {
                    this.frameInterval = window.setTimeout(() => {
                        if (this.isCapturing) {
                            requestAnimationFrame(captureFrame);
                        }
                    }, 100);
                    return;
                }
                // Safely access canvas dimensions
                const canvasWidth = this.canvas.width;
                const canvasHeight = this.canvas.height;
                // Draw video to canvas
                ctx.drawImage(this.videoElement, 0, 0, canvasWidth, canvasHeight);
                // Safely convert to JPEG base64
                const canvasElement = this.canvas;
                const base64 = canvasElement.toDataURL('image/jpeg', 0.7).split(',')[1];
                // Send to callback
                if (this.onFrame) {
                    this.onFrame(base64);
                }
            }
            catch (err) {
                console.error('Frame capture error:', err);
            }
            // Schedule next frame (every 1000ms = 1 FPS)
            this.frameInterval = window.setTimeout(() => {
                if (this.isCapturing) {
                    requestAnimationFrame(captureFrame);
                }
            }, 1000);
        };
        // Start the loop
        requestAnimationFrame(captureFrame);
    }
    recordAudio() {
        if (!this.audioStream)
            return;
        // Use MediaRecorder (modern API)
        const mediaRecorder = new MediaRecorder(this.audioStream, {
            mimeType: 'audio/webm;codecs=opus',
            audioBitsPerSecond: 16000
        });
        const chunks = [];
        mediaRecorder.ondataavailable = (e) => {
            if (e.data.size > 0) {
                chunks.push(e.data);
                // Convert to base64 and send
                const reader = new FileReader();
                reader.onloadend = () => {
                    const base64 = reader.result.split(',')[1];
                    chrome.runtime.sendMessage({
                        type: 'AUDIO_CHUNK',
                        payload: { audio: base64 },
                        timestamp: Date.now()
                    });
                };
                reader.readAsDataURL(e.data);
            }
        };
        mediaRecorder.start(1000); // Capture 1-second chunks
        console.log('🎤 Audio recording started');
    }
    stopScreenCapture() {
        console.log('🛑 Stopping screen capture...');
        this.isCapturing = false;
        if (this.frameInterval) {
            clearTimeout(this.frameInterval);
            this.frameInterval = null;
        }
        this.screenStream?.getTracks().forEach(track => {
            track.stop();
            console.log('Stopped track:', track.kind);
        });
        this.screenStream = null;
        this.videoElement = null;
        this.canvas = null;
    }
    stopAudioCapture() {
        console.log('🛑 Stopping audio capture...');
        this.audioStream?.getTracks().forEach(track => track.stop());
        this.audioStream = null;
    }
    stopAll() {
        this.stopScreenCapture();
        this.stopAudioCapture();
    }
    isActive() {
        return this.isCapturing;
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
/*!******************************!*\
  !*** ./src/content/index.ts ***!
  \******************************/
__webpack_require__.r(__webpack_exports__);
/* harmony import */ var _overlay_manager__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! ./overlay-manager */ "./src/content/overlay-manager.ts");
/* harmony import */ var _dom_analyzer__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! ./dom-analyzer */ "./src/content/dom-analyzer.ts");
/* harmony import */ var _webrtc_handler__WEBPACK_IMPORTED_MODULE_2__ = __webpack_require__(/*! ./webrtc-handler */ "./src/content/webrtc-handler.ts");
/* harmony import */ var _shared_messaging__WEBPACK_IMPORTED_MODULE_3__ = __webpack_require__(/*! ../shared/messaging */ "./src/shared/messaging.ts");




console.log('✅ FixBot: Content script loaded');
const overlayManager = new _overlay_manager__WEBPACK_IMPORTED_MODULE_0__.OverlayManager();
const domAnalyzer = new _dom_analyzer__WEBPACK_IMPORTED_MODULE_1__.DOMAnalyzer();
const webrtcHandler = new _webrtc_handler__WEBPACK_IMPORTED_MODULE_2__.WebRTCHandler();
// Listen for messages
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    handleMessage(message, sender, sendResponse);
    return true;
});
async function handleMessage(message, sender, sendResponse) {
    console.log('📨 Message received:', message.type);
    try {
        switch (message.type) {
            case 'PING':
                sendResponse({ success: true, pong: true });
                break;
            case _shared_messaging__WEBPACK_IMPORTED_MODULE_3__.MESSAGE_TYPES.START_SESSION:
                await overlayManager.injectOverlay();
                overlayManager.showToast('Click "Share Screen" to start');
                sendResponse({ success: true });
                break;
            case _shared_messaging__WEBPACK_IMPORTED_MODULE_3__.MESSAGE_TYPES.START_SCREEN_SHARE:
                try {
                    // Start screen capture (this triggers browser's native picker)
                    const stream = await webrtcHandler.startScreenCapture(async (base64Frame) => {
                        // Send frame to background
                        chrome.runtime.sendMessage({
                            type: _shared_messaging__WEBPACK_IMPORTED_MODULE_3__.MESSAGE_TYPES.SCREEN_FRAME,
                            payload: { frame: base64Frame },
                            timestamp: Date.now()
                        });
                    });
                    // Try to start audio (optional)
                    try {
                        await webrtcHandler.startAudioCapture();
                    }
                    catch (audioErr) {
                        console.warn('Audio not available:', audioErr);
                    }
                    overlayManager.showToast('✅ FixBot is watching! Speak to start.');
                    overlayManager.showListeningIndicator();
                    sendResponse({
                        success: true,
                        message: 'Capture started',
                        tracks: stream.getVideoTracks().length
                    });
                }
                catch (err) {
                    console.error('Capture failed:', err);
                    overlayManager.showToast('❌ ' + err.message);
                    sendResponse({
                        success: false,
                        error: err.message
                    });
                }
                break;
            case _shared_messaging__WEBPACK_IMPORTED_MODULE_3__.MESSAGE_TYPES.STOP_SCREEN_SHARE:
                webrtcHandler.stopAll();
                overlayManager.hideListeningIndicator();
                overlayManager.showToast('Session ended');
                sendResponse({ success: true });
                break;
            case _shared_messaging__WEBPACK_IMPORTED_MODULE_3__.MESSAGE_TYPES.HIGHLIGHT_ELEMENT:
                await overlayManager.highlightElement(message.payload?.selector, message.payload?.coordinates, message.payload?.label);
                sendResponse({ success: true });
                break;
            case _shared_messaging__WEBPACK_IMPORTED_MODULE_3__.MESSAGE_TYPES.DRAW_ARROW:
                await overlayManager.drawArrow(message.payload?.from, message.payload?.to);
                sendResponse({ success: true });
                break;
            case _shared_messaging__WEBPACK_IMPORTED_MODULE_3__.MESSAGE_TYPES.CLEAR_ANNOTATIONS:
                overlayManager.clearAnnotations();
                sendResponse({ success: true });
                break;
            case _shared_messaging__WEBPACK_IMPORTED_MODULE_3__.MESSAGE_TYPES.AGENT_RESPONSE:
                // Display agent text response
                if (message.payload?.text) {
                    overlayManager.showToast(message.payload.text, 5000);
                }
                sendResponse({ success: true });
                break;
            default:
                sendResponse({ success: false, error: 'Unknown type' });
        }
    }
    catch (error) {
        console.error('Error:', error);
        sendResponse({ success: false, error: error.message });
    }
}
// Notify background we're ready
chrome.runtime.sendMessage({
    type: 'CONTENT_SCRIPT_READY',
    url: window.location.href,
    timestamp: Date.now()
});

})();

/******/ })()
;
//# sourceMappingURL=content.js.map