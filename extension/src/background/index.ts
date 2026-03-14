import { LiveAPIClient } from './live-api-client';
import { SessionManager } from './session-manager';
import { MESSAGE_TYPES, sendToContent } from '../shared/messaging';
import { FixBotStorage } from '../shared/storage';

const sessionManager = new SessionManager();
let liveClient: LiveAPIClient | null = null;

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

async function ensureContentScriptInjected(tabId: number): Promise<boolean> {
  try {
    // Try to ping content script
    await chrome.tabs.sendMessage(tabId, { type: 'PING' });
    return true;
  } catch (e) {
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
    } catch (injectError) {
      console.error('Failed to inject content script:', injectError);
      return false;
    }
  }
}

async function handleMessage(message: any, sender: chrome.runtime.MessageSender, sendResponse: (response: any) => void) {
  const tabId = sender.tab?.id || (await chrome.tabs.query({ active: true, currentWindow: true }))[0]?.id;

  try {
    switch (message.type) {
      case 'CONTENT_SCRIPT_READY':
        console.log(`FixBot: Content script ready on ${message.url}`);
        sendResponse({ success: true });
        break;

      case MESSAGE_TYPES.START_SESSION:
        if (!tabId) {
          throw new Error('No active tab found');
        }

        // Ensure content script is injected
        const injected = await ensureContentScriptInjected(tabId);
        if (!injected) {
          throw new Error('Could not inject content script. Make sure you are on a regular web page (not chrome:// or edge://)');
        }

        await sessionManager.createSession();
        await sendToContent(tabId, MESSAGE_TYPES.START_SESSION);
        
        sendResponse({ success: true, sessionId: sessionManager.getSessionId() });
        break;

      case MESSAGE_TYPES.START_SCREEN_SHARE:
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
          liveClient = new LiveAPIClient(); // ← Plus de paramètre !
          
          // ✅ AJOUTÉ: Configure le callback pour les annotations AVANT connect()
          await liveClient.connect((funcCall) => {
            console.log('🎨 Function call from backend:', funcCall);
            
            // Envoie l'annotation au content script pour dessiner
            if (tabId) {
              sendToContent(tabId, MESSAGE_TYPES.HIGHLIGHT_ELEMENT, {
                action: funcCall.name,
                args: funcCall.args
              });
            }
          });
        }

        // Start screen share in content script
        const response = await sendToContent(tabId, MESSAGE_TYPES.START_SCREEN_SHARE);
        sendResponse(response);
        break;

      case MESSAGE_TYPES.SCREEN_FRAME:
        if (liveClient && message.payload?.frame) {
          await liveClient.sendFrame(message.payload.frame);
        }
        sendResponse({ success: true });
        break;

      case MESSAGE_TYPES.AUDIO_CHUNK:
        if (liveClient && message.payload?.audio) {
          await liveClient.sendAudio(message.payload.audio);
        }
        sendResponse({ success: true });
        break;

      case MESSAGE_TYPES.STOP_SESSION:
        liveClient?.disconnect();
        liveClient = null;
        await sessionManager.endSession();
        sendResponse({ success: true });
        break;

      case MESSAGE_TYPES.HIGHLIGHT_ELEMENT:
      case MESSAGE_TYPES.DRAW_ARROW:
      case MESSAGE_TYPES.CLEAR_ANNOTATIONS:
        if (tabId) {
          const response = await sendToContent(tabId, message.type, message.payload);
          sendResponse(response);
        }
        break;

      default:
        sendResponse({ success: false, error: 'Unknown message type' });
    }
  } catch (error) {
    console.error('FixBot Background: Error', error);
    sendResponse({ success: false, error: (error as Error).message });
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