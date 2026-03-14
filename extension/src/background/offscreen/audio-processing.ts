// Audio playback in isolated offscreen document (CSP compliant)
chrome.runtime.onMessage.addListener((message) => {
  if (message.type === 'PLAY_AUDIO' && message.payload?.audioData) {
    playAudio(message.payload.audioData);
  }
});

async function playAudio(base64Data: string): Promise<void> {
  try {
    // Convert base64 to ArrayBuffer
    const binaryString = atob(base64Data);
    const bytes = new Uint8Array(binaryString.length);
    for (let i = 0; i < binaryString.length; i++) {
      bytes[i] = binaryString.charCodeAt(i);
    }

    const audioContext = new AudioContext();
    const arrayBuffer = bytes.buffer;
    
    const audioBuffer = await audioContext.decodeAudioData(arrayBuffer);
    const source = audioContext.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(audioContext.destination);
    source.start(0);
    
    console.log('🔊 Audio playing in offscreen document');
  } catch (error) {
    console.error('Error playing audio:', error);
  }
}