import { MESSAGE_TYPES } from '../shared/messaging';
import { FixBotStorage } from '../shared/storage';

const startBtn = document.getElementById('start-btn') as HTMLButtonElement;
const stopBtn = document.getElementById('stop-btn') as HTMLButtonElement;
const statusDot = document.getElementById('status-dot') as HTMLDivElement;
const statusText = document.getElementById('status-text') as HTMLSpanElement;
const sessionInfo = document.getElementById('session-info') as HTMLDivElement;
const sessionId = document.getElementById('session-id') as HTMLSpanElement;
const apiKeyInput = document.getElementById('api-key') as HTMLInputElement;
const toggleApiBtn = document.getElementById('toggle-api') as HTMLButtonElement;
const errorDisplay = document.getElementById('error-display') as HTMLDivElement;

let isSessionActive = false;

async function init() {
  const savedKey = await FixBotStorage.get<string>('fixbot_api_key');
  if (savedKey) apiKeyInput.value = savedKey;

  const session = await FixBotStorage.getSessionState();
  if (session && (session as any).status === 'active') {
    updateUIForActiveSession((session as any).id);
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

    await FixBotStorage.set('fixbot_api_key', apiKey);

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
      type: MESSAGE_TYPES.START_SESSION,
      timestamp: Date.now()
    });

    if (!sessionResponse.success) {
      throw new Error(sessionResponse.error || 'Failed to start session');
    }

    // Step 2: Start screen share (triggers permission dialog)
    startBtn.textContent = 'Select screen to share...';
    
    const screenResponse = await chrome.tabs.sendMessage(tab.id, {
      type: MESSAGE_TYPES.START_SCREEN_SHARE,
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

  } catch (error) {
    showError((error as Error).message);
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
        type: MESSAGE_TYPES.STOP_SCREEN_SHARE,
        timestamp: Date.now()
      });
    }

    await chrome.runtime.sendMessage({
      type: MESSAGE_TYPES.STOP_SESSION,
      timestamp: Date.now()
    });

    resetUI();
  } catch (error) {
    showError((error as Error).message);
  }
}

function updateUIForActiveSession(id: string) {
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
  if (key) await FixBotStorage.set('fixbot_api_key', key);
}

function showError(message: string) {
  errorDisplay.textContent = message;
  errorDisplay.classList.remove('hidden');
}

function clearError() {
  errorDisplay.classList.add('hidden');
}

document.addEventListener('DOMContentLoaded', init);