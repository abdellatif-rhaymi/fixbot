import { OverlayManager } from './overlay-manager';
import { DOMAnalyzer } from './dom-analyzer';
import { WebRTCHandler } from './webrtc-handler';
import { MESSAGE_TYPES } from '../shared/messaging';

console.log('✅ FixBot: Content script loaded');

const overlayManager = new OverlayManager();
const domAnalyzer = new DOMAnalyzer();
const webrtcHandler = new WebRTCHandler();

// Listen for messages
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  handleMessage(message, sender, sendResponse);
  return true;
});

async function handleMessage(message: any, sender: any, sendResponse: (response: any) => void) {
  console.log('📨 Message received:', message.type);

  try {
    switch (message.type) {
      case 'PING':
        sendResponse({ success: true, pong: true });
        break;

      case MESSAGE_TYPES.START_SESSION:
        await overlayManager.injectOverlay();
        overlayManager.showToast('Click "Share Screen" to start');
        sendResponse({ success: true });
        break;

      case MESSAGE_TYPES.START_SCREEN_SHARE:
        try {
          // Start screen capture (this triggers browser's native picker)
          const stream = await webrtcHandler.startScreenCapture(async (base64Frame) => {
            // Send frame to background
            chrome.runtime.sendMessage({
              type: MESSAGE_TYPES.SCREEN_FRAME,
              payload: { frame: base64Frame },
              timestamp: Date.now()
            });
          });
          
          // Try to start audio (optional)
          try {
            await webrtcHandler.startAudioCapture();
          } catch (audioErr) {
            console.warn('Audio not available:', audioErr);
          }
          
          overlayManager.showToast('✅ FixBot is watching! Speak to start.');
          overlayManager.showListeningIndicator();
          
          sendResponse({ 
            success: true, 
            message: 'Capture started',
            tracks: stream.getVideoTracks().length 
          });
        } catch (err) {
          console.error('Capture failed:', err);
          overlayManager.showToast('❌ ' + (err as Error).message);
          sendResponse({ 
            success: false, 
            error: (err as Error).message 
          });
        }
        break;

      case MESSAGE_TYPES.STOP_SCREEN_SHARE:
        webrtcHandler.stopAll();
        overlayManager.hideListeningIndicator();
        overlayManager.showToast('Session ended');
        sendResponse({ success: true });
        break;

      case MESSAGE_TYPES.HIGHLIGHT_ELEMENT:
        await overlayManager.highlightElement(
          message.payload?.selector,
          message.payload?.coordinates,
          message.payload?.label
        );
        sendResponse({ success: true });
        break;

      case MESSAGE_TYPES.DRAW_ARROW:
        await overlayManager.drawArrow(
          message.payload?.from,
          message.payload?.to
        );
        sendResponse({ success: true });
        break;

      case MESSAGE_TYPES.CLEAR_ANNOTATIONS:
        overlayManager.clearAnnotations();
        sendResponse({ success: true });
        break;

      case MESSAGE_TYPES.AGENT_RESPONSE:
        // Display agent text response
        if (message.payload?.text) {
          overlayManager.showToast(message.payload.text, 5000);
        }
        sendResponse({ success: true });
        break;

      default:
        sendResponse({ success: false, error: 'Unknown type' });
    }
  } catch (error) {
    console.error('Error:', error);
    sendResponse({ success: false, error: (error as Error).message });
  }
}

// Notify background we're ready
chrome.runtime.sendMessage({ 
  type: 'CONTENT_SCRIPT_READY', 
  url: window.location.href,
  timestamp: Date.now()
});