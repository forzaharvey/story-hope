// WebSocket client for Fun-ASR real-time speech recognition
class FunASRWebSocketClient {
  constructor(apiKey) {
    this.apiKey = apiKey;
    this.ws = null;
    this.taskId = null;
    this.onResult = null;
    this.onError = null;
    this.onComplete = null;
  }

  // Generate UUID for task ID
  generateUUID() {
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
      const r = Math.random() * 16 | 0;
      const v = c == 'x' ? r : (r & 0x3 | 0x8);
      return v.toString(16);
    });
  }

  // Connect to Fun-ASR WebSocket server - CORRECT ENDPOINT
  connect() {
    return new Promise((resolve, reject) => {
      try {
        // Correct WebSocket endpoint for Fun-ASR
        this.ws = new WebSocket('wss://dashscope.aliyuncs.com/api-ws/v1/inference');
        
        this.ws.onopen = () => {
          console.log('WebSocket connected to Fun-ASR');
          resolve();
        };
        
        this.ws.onerror = (error) => {
          console.error('WebSocket error:', error);
          reject(new Error('WebSocket connection failed'));
        };
        
        this.ws.onclose = () => {
          console.log('WebSocket closed');
        };
        
        this.ws.onmessage = (event) => {
          this.handleMessage(event.data);
        };
      } catch (error) {
        reject(error);
      }
    });
  }

  // Send run-task command to start ASR task
  startTask() {
    this.taskId = this.generateUUID();
    
    const runTaskMessage = {
      header: {
        action: 'run-task',
        task_id: this.taskId,
        streaming: 'duplex'
      },
      payload: {
        task_group: 'audio',
        task: 'asr',
        function: 'recognition',
        model: 'fun-asr-realtime',
        parameters: {
          sample_rate: 16000,
          format: 'wav'
        },
        input: {}
      }
    };
    
    this.ws.send(JSON.stringify(runTaskMessage));
  }

  // Handle incoming messages from server
  handleMessage(messageData) {
    try {
      const message = JSON.parse(messageData);
      
      switch (message.header.event) {
        case 'task-started':
          console.log('Fun-ASR task started');
          break;
          
        case 'result-generated':
          if (message.payload.output?.sentence?.text) {
            const result = message.payload.output.sentence.text;
            if (this.onResult) {
              this.onResult(result);
            }
          }
          break;
          
        case 'task-finished':
          console.log('Fun-ASR task finished');
          if (this.onComplete) {
            this.onComplete();
          }
          break;
          
        case 'task-failed':
          console.error('Fun-ASR task failed:', message.header.error_message);
          if (this.onError) {
            this.onError(message.header.error_message);
          }
          break;
          
        default:
          console.log('Unknown event:', message.header.event);
      }
    } catch (error) {
      console.error('Error parsing message:', error);
    }
  }

  // Send audio data to server
  sendAudioData(audioBuffer) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(audioBuffer);
    }
  }

  // Finish the ASR task
  finishTask() {
    const finishTaskMessage = {
      header: {
        action: 'finish-task',
        task_id: this.taskId,
        streaming: 'duplex'
      },
      payload: {
        input: {}
      }
    };
    
    this.ws.send(JSON.stringify(finishTaskMessage));
  }

  // Close WebSocket connection
  close() {
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
  }

  // Set callback functions
  setCallbacks(onResult, onError, onComplete) {
    this.onResult = onResult;
    this.onError = onError;
    this.onComplete = onComplete;
  }
}

export default FunASRWebSocketClient;