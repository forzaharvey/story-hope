// Audio recorder and processor for Fun-ASR
class AudioRecorder {
  constructor() {
    this.mediaRecorder = null;
    this.audioChunks = [];
    this.onAudioData = null;
    this.onStop = null;
  }

  // Start recording audio
  async startRecording() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      
      // Create MediaRecorder with WAV format (16kHz)
      const options = {
        mimeType: 'audio/wav',
        audioBitsPerSecond: 128000
      };
      
      this.mediaRecorder = new MediaRecorder(stream, options);
      this.audioChunks = [];
      
      this.mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          this.audioChunks.push(event.data);
          
          // Send audio data immediately for real-time processing
          if (this.onAudioData) {
            this.onAudioData(event.data);
          }
        }
      };
      
      this.mediaRecorder.onstop = () => {
        // Clean up stream
        stream.getTracks().forEach(track => track.stop());
        
        if (this.onStop) {
          this.onStop();
        }
      };
      
      this.mediaRecorder.start(100); // Send data every 100ms
      
    } catch (error) {
      console.error('Error starting recording:', error);
      throw error;
    }
  }

  // Stop recording
  stopRecording() {
    if (this.mediaRecorder && this.mediaRecorder.state === 'recording') {
      this.mediaRecorder.stop();
    }
  }

  // Set callback for audio data
  setOnAudioData(callback) {
    this.onAudioData = callback;
  }

  // Set callback for stop event
  setOnStop(callback) {
    this.onStop = callback;
  }
}

export default AudioRecorder;