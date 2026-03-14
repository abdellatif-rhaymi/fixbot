export class WebRTCHandler {
  private screenStream: MediaStream | null = null;
  private audioStream: MediaStream | null = null;
  private onFrame: ((frame: string) => void) | null = null;
  private videoElement: HTMLVideoElement | null = null;
  private canvas: HTMLCanvasElement | null = null;
  private isCapturing: boolean = false;
  private frameInterval: number | null = null;

  async startScreenCapture(onFrame: (frameBase64: string) => void): Promise<MediaStream> {
    if (this.isCapturing) {
      throw new Error('Already capturing screen. Stop current session first.');
    }

    this.onFrame = onFrame;

    try {
      console.log('🔴 FixBot: Requesting screen share...');
      
      // Use standard getDisplayMedia (no special permissions needed in manifest)
      this.screenStream = await navigator.mediaDevices.getDisplayMedia({
        video: {
          width: { max: 1280 },  // Lower resolution for API
          height: { max: 720 },
          frameRate: { max: 1 }  // 1 FPS to save bandwidth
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
    } catch (error) {
      this.isCapturing = false;
      console.error('❌ Screen capture failed:', error);
      throw error;
    }
  }

  async startAudioCapture(): Promise<MediaStream> {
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
    } catch (error) {
      console.warn('⚠️ Microphone access denied:', error);
      // Don't throw - audio is optional
      return Promise.reject(error);
    }
  }

  private startFrameLoop(): void {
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
        const canvasWidth = this.canvas!.width;
        const canvasHeight = this.canvas!.height;

        // Draw video to canvas
        ctx.drawImage(this.videoElement, 0, 0, canvasWidth, canvasHeight);
        
        // Safely convert to JPEG base64
        const canvasElement = this.canvas!;
        const base64 = canvasElement.toDataURL('image/jpeg', 0.7).split(',')[1];
        
        // Send to callback
        if (this.onFrame) {
          this.onFrame(base64);
        }
      } catch (err) {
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

  private recordAudio(): void {
    if (!this.audioStream) return;

    // Use MediaRecorder (modern API)
    const mediaRecorder = new MediaRecorder(this.audioStream, {
      mimeType: 'audio/webm;codecs=opus',
      audioBitsPerSecond: 16000
    });

    const chunks: Blob[] = [];

    mediaRecorder.ondataavailable = (e) => {
      if (e.data.size > 0) {
        chunks.push(e.data);
        
        // Convert to base64 and send
        const reader = new FileReader();
        reader.onloadend = () => {
          const base64 = (reader.result as string).split(',')[1];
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

  stopScreenCapture(): void {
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

  stopAudioCapture(): void {
    console.log('🛑 Stopping audio capture...');
    this.audioStream?.getTracks().forEach(track => track.stop());
    this.audioStream = null;
  }

  stopAll(): void {
    this.stopScreenCapture();
    this.stopAudioCapture();
  }

  isActive(): boolean {
    return this.isCapturing;
  }
}