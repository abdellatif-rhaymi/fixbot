export declare class WebRTCHandler {
    private screenStream;
    private audioStream;
    private onFrame;
    private videoElement;
    private canvas;
    private isCapturing;
    private frameInterval;
    startScreenCapture(onFrame: (frameBase64: string) => void): Promise<MediaStream>;
    startAudioCapture(): Promise<MediaStream>;
    private startFrameLoop;
    private recordAudio;
    stopScreenCapture(): void;
    stopAudioCapture(): void;
    stopAll(): void;
    isActive(): boolean;
}
//# sourceMappingURL=webrtc-handler.d.ts.map