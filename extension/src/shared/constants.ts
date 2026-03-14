// Session states
export const SESSION_STATES = {
  IDLE: 'idle',
  CONNECTING: 'connecting',
  ACTIVE: 'active',
  PAUSED: 'paused',
  ERROR: 'error'
} as const;

// Annotation defaults
export const ANNOTATION_DEFAULTS = {
  HIGHLIGHT_COLOR: '#FF6B35',
  HIGHLIGHT_DURATION: 10000,
  ARROW_COLOR: '#FF6B35',
  ANIMATION_STYLE: 'pulse',
  Z_INDEX: 2147483647
} as const;

// Timing
export const TIMING = {
  FRAME_INTERVAL: 1000, // Send frame every 1 second
  RECONNECT_DELAY: 3000,
  MAX_RECONNECT_ATTEMPTS: 5,
  INTERRUPTION_COOLDOWN: 500
} as const;

// Selectors (for common enterprise apps)
export const APP_SELECTORS = {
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
} as const;

// Audio
export const AUDIO_CONFIG = {
  SAMPLE_RATE: 16000,
  CHANNELS: 1,
  BUFFER_SIZE: 4096
} as const;

// Storage keys
export const STORAGE_KEYS = {
  SESSION_STATE: 'fixbot_session_state',
  USER_SETTINGS: 'fixbot_user_settings',
  API_KEY: 'fixbot_api_key'
} as const;