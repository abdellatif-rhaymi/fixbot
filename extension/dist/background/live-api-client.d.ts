export declare class LiveAPIClient {
    private ws;
    private isConnected;
    private onFunctionCall;
    private sessionId;
    constructor();
    connect(onFunctionCall?: (call: any) => void): Promise<void>;
    /**
     * 📸 Envoie une capture d'écran - CORRIGÉ pour matcher main.py
     */
    sendFrame(base64Image: string): Promise<void>;
    /**
     * 🎤 Envoie l'audio - CORRIGÉ pour matcher main.py
     */
    sendAudio(audioBase64: string): Promise<void>;
    /**
     * 💬 Envoie du texte - CORRIGÉ pour matcher main.py
     */
    sendText(text: string): Promise<void>;
    /**
     * 📨 Gère les messages du backend
     */
    private handleBackendMessage;
    private speakText;
    disconnect(): void;
    isActive(): boolean;
}
//# sourceMappingURL=live-api-client.d.ts.map