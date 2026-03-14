export declare const SESSION_STATES: {
    readonly IDLE: "idle";
    readonly CONNECTING: "connecting";
    readonly ACTIVE: "active";
    readonly PAUSED: "paused";
    readonly ERROR: "error";
};
export declare const ANNOTATION_DEFAULTS: {
    readonly HIGHLIGHT_COLOR: "#FF6B35";
    readonly HIGHLIGHT_DURATION: 10000;
    readonly ARROW_COLOR: "#FF6B35";
    readonly ANIMATION_STYLE: "pulse";
    readonly Z_INDEX: 2147483647;
};
export declare const TIMING: {
    readonly FRAME_INTERVAL: 1000;
    readonly RECONNECT_DELAY: 3000;
    readonly MAX_RECONNECT_ATTEMPTS: 5;
    readonly INTERRUPTION_COOLDOWN: 500;
};
export declare const APP_SELECTORS: {
    readonly SALESFORCE: {
        readonly ERROR_MESSAGES: ".errorMsg, .pageError, [data-component-id=\"error\"]";
        readonly INPUT_FIELDS: "input, textarea, select";
        readonly SAVE_BUTTON: "input[name=\"save\"], button[name=\"save\"]";
    };
    readonly GENERIC: {
        readonly ERROR_MESSAGES: ".error, .alert, [role=\"alert\"]";
        readonly REQUIRED_FIELDS: "[required], .required";
        readonly SUBMIT_BUTTONS: "button[type=\"submit\"], input[type=\"submit\"]";
    };
};
export declare const AUDIO_CONFIG: {
    readonly SAMPLE_RATE: 16000;
    readonly CHANNELS: 1;
    readonly BUFFER_SIZE: 4096;
};
export declare const STORAGE_KEYS: {
    readonly SESSION_STATE: "fixbot_session_state";
    readonly USER_SETTINGS: "fixbot_user_settings";
    readonly API_KEY: "fixbot_api_key";
};
//# sourceMappingURL=constants.d.ts.map