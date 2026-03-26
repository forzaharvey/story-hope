import { useState, useEffect } from 'react';
import Head from 'next/head';
import FunASRWebSocketClient from './api/speech-client';
import AudioRecorder from './api/audio-recorder';

export default function Home() {
  const [currentSession, setCurrentSession] = useState(null);
  const [textInput, setTextInput] = useState('');
  const [error, setError] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [websocketClient, setWebsocketClient] = useState(null);
  const [audioRecorder, setAudioRecorder] = useState(null);

  // Initialize user ID
  useEffect(() => {
    let userId = localStorage.getItem('storyCreatorUserId');
    if (!userId) {
      userId = `user_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      localStorage.setItem('storyCreatorUserId', userId);
    }
  }, []);

  // Load existing sessions
  useEffect(() => {
    const loadData = () => {
      try {
        const savedData = localStorage.getItem('storyCreatorData');
        if (savedData) {
          const data = JSON.parse(savedData);
          if (data.sessions?.length > 0) {
            setCurrentSession(data.sessions[0]);
          }
        }
      } catch (err) {
        console.error('Failed to load data:', err);
      }
    };
    
    loadData();
  }, []);

  const saveData = (sessions) => {
    try {
      localStorage.setItem('storyCreatorData', JSON.stringify({ sessions }));
    } catch (err) {
      console.error('Failed to save data:', err);
    }
  };

  const createNewSession = () => {
    const newSession = {
      id: Date.now().toString(),
      title: `我的故事 ${new Date().toLocaleDateString('zh-CN')}`,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      fragments: []
    };
    
    setCurrentSession(newSession);
    saveData([newSession]);
  };

  const addFragment = async (content, inputMethod) => {
    if (!content.trim()) return;
    
    if (!currentSession) {
      createNewSession();
      return;
    }
    
    setIsLoading(true);
    
    try {
      const newFragment = {
        id: Date.now().toString(),
        content: content.trim(),
        inputMethod,
        timestamp: Date.now(),
        order: currentSession.fragments.length
      };
      
      const updatedSession = {
        ...currentSession,
        fragments: [...currentSession.fragments, newFragment],
        updatedAt: Date.now()
      };
      
      // Process story with AI (optional)
      let processedContent = content;
      if (inputMethod === 'voice') {
        try {
          const fullStory = updatedSession.fragments.map(f => f.content).join('\n\n');
          // In a real implementation, this would call the story processing API
          // For now, we'll just use the original content
        } catch (aiError) {
          console.warn('AI processing failed, using original content:', aiError);
        }
      }
      
      setCurrentSession(updatedSession);
      saveData([updatedSession]);
      
      if (inputMethod === 'text') {
        setTextInput('');
      }
    } catch (err) {
      console.error('添加片段失败:', err);
      setError('无法保存故事片段');
    } finally {
      setIsLoading(false);
    }
  };

  // Initialize WebSocket client and audio recorder
  const initializeSpeechRecognition = () => {
    try {
      // Get API key from environment or use fallback
      const apiKey = process.env.NEXT_PUBLIC_DASHSCOPE_API_KEY || 
                    localStorage.getItem('dashscopeApiKey') || 
                    'sk-sp-9334866007af4e51ba603eeb2172c6c6';
      
      const client = new FunASRWebSocketClient(apiKey);
      const recorder = new AudioRecorder();
      
      setWebsocketClient(client);
      setAudioRecorder(recorder);
      
      return { client, recorder };
    } catch (error) {
      console.error('Failed to initialize speech recognition:', error);
      setError('语音识别初始化失败');
      return null;
    }
  };

  // Start recording and WebSocket connection
  const startRecording = async () => {
    setIsLoading(true);
    
    try {
      // Initialize components if not already done
      let client = websocketClient;
      let recorder = audioRecorder;
      
      if (!client || !recorder) {
        const initResult = initializeSpeechRecognition();
        if (!initResult) return;
        
        client = initResult.client;
        recorder = initResult.recorder;
      }
      
      // Connect to WebSocket server
      await client.connect();
      
      // Set up callbacks
      client.setCallbacks(
        (result) => {
          // Handle real-time recognition results
          console.log('Recognition result:', result);
          // In a real implementation, you might update UI in real-time
        },
        (errorMessage) => {
          console.error('Speech recognition error:', errorMessage);
          setError(`语音识别失败: ${errorMessage}`);
          setIsRecording(false);
          setIsLoading(false);
        },
        () => {
          // Task completed
          setIsRecording(false);
          setIsLoading(false);
        }
      );
      
      // Start ASR task
      client.startTask();
      
      // Set up audio recorder callbacks
      recorder.setOnAudioData((audioData) => {
        // Send audio data to WebSocket server
        client.sendAudioData(audioData);
      });
      
      recorder.setOnStop(() => {
        // Finish ASR task when recording stops
        client.finishTask();
      });
      
      // Start recording
      await recorder.startRecording();
      setIsRecording(true);
      setIsLoading(false);
      
    } catch (error) {
      console.error('录音启动失败:', error);
      setError('无法启动录音，请检查麦克风权限');
      setIsLoading(false);
    }
  };

  const stopRecording = () => {
    if (audioRecorder && isRecording) {
      audioRecorder.stopRecording();
      setIsRecording(false);
    }
  };

  const handleTextSubmit = (e) => {
    e.preventDefault();
    if (textInput.trim()) {
      addFragment(textInput, 'text');
    }
  };

  return (
    <>
      <Head>
        <title>小作家的故事天地</title>
        <meta name="description" content="为二年级小女生设计的故事创作助手" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
      </Head>

      <div className="app">
        <header className="app-header">
          <h1>✨ 小作家的故事天地 ✨</h1>
          <button 
            onClick={createNewSession} 
            className="new-session-btn"
            disabled={isLoading}
          >
            📝 新故事
          </button>
        </header>

        {error && (
          <div className="error-message">
            {error}
            <button onClick={() => setError(null)}>×</button>
          </div>
        )}

        <main className="main-content">
          <div className="input-section">
            <button 
              onClick={isRecording ? stopRecording : startRecording}
              className={`voice-button ${isRecording ? 'listening' : ''}`}
              disabled={isLoading}
            >
              {isRecording ? '🎤 停止录音' : '🎤 开始说话'}
            </button>
            
            {isRecording && <div className="listening-indicator">正在录音...</div>}
            
            <form onSubmit={handleTextSubmit} className="text-input-form">
              <textarea
                value={textInput}
                onChange={(e) => setTextInput(e.target.value)}
                placeholder="或者在这里输入你的故事..."
                className="text-input"
                disabled={isLoading}
              />
              <button type="submit" className="submit-btn" disabled={isLoading}>
                📤 添加到故事
              </button>
            </form>
          </div>

          {currentSession ? (
            <div className="story-display">
              <h2>{currentSession.title}</h2>
              <div className="fragments-list">
                {currentSession.fragments.map((fragment) => (
                  <div key={fragment.id} className={`fragment ${fragment.inputMethod}`}>
                    <div className="fragment-content">{fragment.content}</div>
                    <div className="fragment-meta">
                      {fragment.inputMethod === 'voice' ? '🎤' : '✍️'} 
                      {new Date(fragment.timestamp).toLocaleTimeString('zh-CN')}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="story-display">
              <h2>点击"新故事"开始创作吧！</h2>
              <p className="upgrade-info">
                🌟 升级版支持全平台语音输入和智能故事分析！
              </p>
            </div>
          )}
        </main>
      </div>
    </>
  );
}