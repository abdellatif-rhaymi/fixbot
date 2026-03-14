export class LiveAPIClient {
  private ws: WebSocket | null = null;
  private isConnected: boolean = false;
  private onFunctionCall: ((call: any) => void) | null = null;
  private sessionId: string;

  constructor() {
    this.sessionId = 'ext_' + Math.random().toString(36).substr(2, 9);
  }

  async connect(onFunctionCall?: (call: any) => void): Promise<void> {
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
        } catch (e) {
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
  async sendFrame(base64Image: string): Promise<void> {
    if (!this.ws || !this.isConnected) return;

    // ✅ Match le format attendu par main.py: { type: "screen_frame", data: "..." }
    const message = {
      type: 'screen_frame',
      data: base64Image,  // ← "data" pas "payload"
      timestamp: Date.now()
    };
    
    this.ws.send(JSON.stringify(message));
  }

  /**
   * 🎤 Envoie l'audio - CORRIGÉ pour matcher main.py
   */
  async sendAudio(audioBase64: string): Promise<void> {
    if (!this.ws || !this.isConnected) return;

    // ✅ Match le format: { type: "audio_chunk", data: "..." }
    const message = {
      type: 'audio_chunk',  // ← "audio_chunk" pas "audio_input"
      data: audioBase64,
      timestamp: Date.now()
    };
    
    this.ws.send(JSON.stringify(message));
  }

  /**
   * 💬 Envoie du texte - CORRIGÉ pour matcher main.py
   */
  async sendText(text: string): Promise<void> {
    if (!this.ws || !this.isConnected) return;

    // ✅ Match le format: { type: "user_message", text: "..." }
    const message = {
      type: 'user_message',  // ← "user_message" pas "user_text"
      text: text,  // ← "text" direct, pas dans payload
      timestamp: Date.now()
    };
    
    this.ws.send(JSON.stringify(message));
  }

  /**
   * 📨 Gère les messages du backend
   */
  private handleBackendMessage(data: any): void {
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

  private speakText(text: string): void {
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

  disconnect(): void {
    this.ws?.close();
    this.isConnected = false;
  }

  isActive(): boolean {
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