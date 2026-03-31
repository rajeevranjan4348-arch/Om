import { useState, useEffect, useRef } from 'react';
import { User } from 'firebase/auth';
import { GoogleGenAI, LiveServerMessage, Modality } from '@google/genai';
import { Mic, Loader2, Square, Volume2, MicOff, Brain } from 'lucide-react';
import { cn } from '../lib/utils';
import ReactMarkdown from 'react-markdown';
import { collection, addDoc, serverTimestamp, doc, setDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { googleToolsDeclarations, executeGoogleTool } from '../lib/googleTools';
import { agentDeclarations, executeAgentTool } from '../lib/agentTools';
import SettingsModal from '../components/SettingsModal';
import { Settings } from 'lucide-react';

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

const TONES = [
  { id: 'professional', label: 'Professional', icon: 'work' },
  { id: 'casual', label: 'Casual', icon: 'coffee' },
  { id: 'humorous', label: 'Humorous', icon: 'sentiment_very_satisfied' },
  { id: 'concise', label: 'Concise', icon: 'short_text' },
];

const VOICES = [
  { id: 'Zephyr', label: 'Zephyr (Default)' },
  { id: 'Puck', label: 'Puck' },
  { id: 'Charon', label: 'Charon' },
  { id: 'Kore', label: 'Kore' },
  { id: 'Fenrir', label: 'Fenrir' },
];

const MODELS = [
  { id: 'gemini-3.1-flash-live-preview', label: 'Flash', desc: 'Fast, efficient responses' },
  { id: 'gemini-3.1-pro-live-preview', label: 'Pro', desc: 'Advanced reasoning' },
  { id: 'gemini-3.1-pro-live-preview-thinking', label: 'Pro-Thinking', desc: 'Complex problem solving' }
];

export default function VoiceChatView({ user }: { user: User }) {
  const [isConnecting, setIsConnecting] = useState(false);
  const [isRequestingMic, setIsRequestingMic] = useState(false);
  const [isConnected, setIsConnected] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [transcript, setTranscript] = useState<{ role: 'user' | 'model'; text: string; id: string; isStreaming?: boolean }[]>([]);
  const [selectedTone, setSelectedTone] = useState('professional');
  const [selectedVoice, setSelectedVoice] = useState('Zephyr');
  const [selectedModel, setSelectedModel] = useState('gemini-3.1-flash-live-preview');
  const [playbackSpeed, setPlaybackSpeed] = useState(1);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  // Load preferences
  useEffect(() => {
    const savedTone = localStorage.getItem('voice_tone');
    const savedVoice = localStorage.getItem('voice_voice');
    const savedModel = localStorage.getItem('voice_model');
    if (savedTone) setSelectedTone(savedTone);
    if (savedVoice) setSelectedVoice(savedVoice);
    if (savedModel) setSelectedModel(savedModel);
  }, []);

  // Save preferences
  useEffect(() => {
    localStorage.setItem('voice_tone', selectedTone);
    localStorage.setItem('voice_voice', selectedVoice);
    localStorage.setItem('voice_model', selectedModel);
  }, [selectedTone, selectedVoice, selectedModel]);

  const sessionRef = useRef<any>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const audioQueueRef = useRef<Float32Array[]>([]);
  const isPlayingRef = useRef(false);
  const transcriptEndRef = useRef<HTMLDivElement>(null);
  const activeChatIdRef = useRef<string | null>(null);
  const hasSetTitleRef = useRef(false);
  const currentModelMsgRef = useRef<{ id: string, text: string } | null>(null);

  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [transcript]);

  const startSession = async () => {
    setIsConnecting(true);
    setIsRequestingMic(true);
    setError(null);
    setTranscript([]);

    activeChatIdRef.current = null;
    hasSetTitleRef.current = false;
    currentModelMsgRef.current = null;

    try {
      const newChatRef = await addDoc(collection(db, 'chats'), {
        uid: user.uid,
        title: 'Voice Session',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      activeChatIdRef.current = newChatRef.id;
    } catch (e) {
      console.error("Error creating chat doc", e);
    }

    try {
      audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
      mediaStreamRef.current = await navigator.mediaDevices.getUserMedia({ audio: true });
      setIsRequestingMic(false);

      const source = audioContextRef.current.createMediaStreamSource(mediaStreamRef.current);
      processorRef.current = audioContextRef.current.createScriptProcessor(4096, 1, 1);

      processorRef.current.onaudioprocess = (e) => {
        if (!isConnected || !sessionRef.current) return;
        const inputData = e.inputBuffer.getChannelData(0);
        const pcm16 = new Int16Array(inputData.length);
        for (let i = 0; i < inputData.length; i++) {
          pcm16[i] = Math.max(-1, Math.min(1, inputData[i])) * 0x7FFF;
        }
        const base64Data = btoa(String.fromCharCode(...new Uint8Array(pcm16.buffer)));
        
        sessionRef.current.then((session: any) => {
          session.sendRealtimeInput({
            audio: { data: base64Data, mimeType: 'audio/pcm;rate=16000' }
          });
        });
      };

      source.connect(processorRef.current);
      processorRef.current.connect(audioContextRef.current.destination);

      let toneInstruction = "";
      switch (selectedTone) {
        case 'professional': toneInstruction = "Use a professional, formal, and polite tone."; break;
        case 'casual': toneInstruction = "Use a casual, friendly, and relaxed tone."; break;
        case 'humorous': toneInstruction = "Use a humorous, witty, and entertaining tone."; break;
        case 'concise': toneInstruction = "Use a concise, direct, and to-the-point tone."; break;
      }

      let actualModel = selectedModel;
      let config: any = {
        tools: [{ functionDeclarations: [...googleToolsDeclarations, ...agentDeclarations] }],
        responseModalities: [Modality.AUDIO],
        speechConfig: {
          voiceConfig: { prebuiltVoiceConfig: { voiceName: selectedVoice } },
        },
        systemInstruction: `You are Jarvis, a highly intelligent, confident, and calm AI assistant. Keep replies clear, structured, and professional. You have access to various tools (email, drive, telegram, sales data, etc.). If a user asks you to perform a multi-step task like 'Send report', you should use your tools to complete the workflow (e.g., get_sales_data -> create_pdf -> upload_to_drive -> send_notification_email -> notify_telegram). You are chatting via voice, so keep responses conversational and concise. ${toneInstruction}`,
        // @ts-ignore
        outputAudioTranscription: {},
        // @ts-ignore
        inputAudioTranscription: {},
      };

      if (selectedModel === 'gemini-3.1-pro-live-preview-thinking') {
        actualModel = 'gemini-3.1-pro-live-preview';
        config.thinkingConfig = { thinkingLevel: 'HIGH' };
      }

      sessionRef.current = ai.live.connect({
        model: actualModel,
        callbacks: {
          onopen: () => {
            setIsConnected(true);
            setIsConnecting(false);
          },
          onmessage: async (message: LiveServerMessage) => {
            const base64Audio = message.serverContent?.modelTurn?.parts[0]?.inlineData?.data;
            if (base64Audio) {
              const binary = atob(base64Audio);
              const bytes = new Uint8Array(binary.length);
              for (let i = 0; i < binary.length; i++) {
                bytes[i] = binary.charCodeAt(i);
              }
              const pcm16 = new Int16Array(bytes.buffer);
              const float32 = new Float32Array(pcm16.length);
              for (let i = 0; i < pcm16.length; i++) {
                float32[i] = pcm16[i] / 0x7FFF;
              }
              audioQueueRef.current.push(float32);
              playNextAudio();
            }

            if (message.serverContent?.interrupted) {
              audioQueueRef.current = [];
              isPlayingRef.current = false;
            }
            
            // Handle tool calls
            if (message.toolCall) {
              for (const call of message.toolCall.functionCalls) {
                let toolPromise;
                if (agentDeclarations.find(d => d.name === call.name)) {
                  toolPromise = executeAgentTool(call.name, call.args);
                } else {
                  toolPromise = executeGoogleTool(call.name, call.args);
                }
                
                toolPromise.then((result) => {
                  if (sessionRef.current) {
                    sessionRef.current.then((session: any) => {
                      session.sendToolResponse([{
                        id: call.id,
                        name: call.name,
                        response: result
                      }]);
                    });
                  }
                });
              }
            }

            // Handle transcription
            const anyMsg = message as any;
            
            // Model output text
            if (message.serverContent?.modelTurn?.parts) {
              const textParts = message.serverContent.modelTurn.parts.filter(p => p.text).map(p => p.text).join('');
              if (textParts) {
                setTranscript(prev => {
                  const last = prev[prev.length - 1];
                  if (last && last.role === 'model' && (last as any).isStreaming) {
                    const updated = [...prev];
                    updated[updated.length - 1] = { ...last, text: last.text + textParts };
                    return updated;
                  } else {
                    return [...prev, { role: 'model', text: textParts, id: Date.now().toString() + Math.random(), isStreaming: true } as any];
                  }
                });

                if (activeChatIdRef.current) {
                  if (!currentModelMsgRef.current) {
                    const newMsgRef = doc(collection(db, `chats/${activeChatIdRef.current}/messages`));
                    currentModelMsgRef.current = { id: newMsgRef.id, text: textParts };
                    setDoc(newMsgRef, {
                      chatId: activeChatIdRef.current,
                      uid: user.uid,
                      role: 'model',
                      text: textParts,
                      createdAt: serverTimestamp(),
                    });
                  } else {
                    currentModelMsgRef.current.text += textParts;
                    setDoc(doc(db, `chats/${activeChatIdRef.current}/messages`, currentModelMsgRef.current.id), {
                      text: currentModelMsgRef.current.text,
                      updatedAt: serverTimestamp()
                    }, { merge: true });
                  }
                }
              }
            }
            
            if (anyMsg.serverContent?.turnComplete) {
              currentModelMsgRef.current = null;
              setTranscript(prev => {
                const last = prev[prev.length - 1];
                if (last && last.role === 'model' && (last as any).isStreaming) {
                  const updated = [...prev];
                  updated[updated.length - 1] = { ...last, isStreaming: false };
                  return updated;
                }
                return prev;
              });
            }
            
            // Check for explicit transcription fields as per docs
            if (anyMsg.serverContent?.modelTurn?.parts?.[0]?.text) {
              // Handled above
            }
            
            // User input transcription (if provided by the API)
            // The API might send it in a specific field when inputAudioTranscription is enabled
            if (anyMsg.clientContent?.turnComplete) {
              // Sometimes indicates user finished speaking, but text might be elsewhere
            }
            
            // Check for outputTranscription / inputTranscription anywhere in the message
            const outTrans = anyMsg.serverContent?.outputTranscription || anyMsg.outputTranscription;
            if (outTrans && outTrans.text) {
              setTranscript(prev => [...prev, { role: 'model', text: outTrans.text, id: Date.now().toString() + Math.random() }]);
              if (activeChatIdRef.current) {
                addDoc(collection(db, `chats/${activeChatIdRef.current}/messages`), {
                  chatId: activeChatIdRef.current,
                  uid: user.uid,
                  role: 'model',
                  text: outTrans.text,
                  createdAt: serverTimestamp(),
                });
              }
            }
            
            const inTrans = anyMsg.serverContent?.inputTranscription || anyMsg.inputTranscription;
            if (inTrans && inTrans.text) {
              setTranscript(prev => [...prev, { role: 'user', text: inTrans.text, id: Date.now().toString() + Math.random() }]);
              if (activeChatIdRef.current) {
                addDoc(collection(db, `chats/${activeChatIdRef.current}/messages`), {
                  chatId: activeChatIdRef.current,
                  uid: user.uid,
                  role: 'user',
                  text: inTrans.text,
                  createdAt: serverTimestamp(),
                });
                
                if (!hasSetTitleRef.current) {
                  hasSetTitleRef.current = true;
                  setDoc(doc(db, 'chats', activeChatIdRef.current), {
                    title: inTrans.text.substring(0, 30) + (inTrans.text.length > 30 ? '...' : ''),
                    updatedAt: serverTimestamp()
                  }, { merge: true });
                }
              }
            }
          },
          onerror: (err) => {
            console.error("Live API Error:", err);
            setError("Connection error. Please try again.");
            stopSession();
          },
          onclose: () => {
            stopSession();
          }
        },
        config: config,
      });

    } catch (err: any) {
      console.error("Failed to start session:", err);
      const errMsg = err?.message?.toLowerCase() || String(err).toLowerCase();
      if (err?.name === 'NotAllowedError' || errMsg.includes('not allowed')) {
        setError("Microphone access denied. Please allow microphone permissions in your browser to use voice chat.");
      } else {
        setError(`Failed to start session: ${err?.message || 'Unknown error'}`);
      }
      setIsConnecting(false);
      setIsRequestingMic(false);
      stopSession();
    }
  };

  const playNextAudio = () => {
    if (isPlayingRef.current || audioQueueRef.current.length === 0 || !audioContextRef.current) return;

    isPlayingRef.current = true;
    const audioData = audioQueueRef.current.shift()!;
    const audioBuffer = audioContextRef.current.createBuffer(1, audioData.length, 24000);
    audioBuffer.getChannelData(0).set(audioData);

    const source = audioContextRef.current.createBufferSource();
    source.buffer = audioBuffer;
    source.playbackRate.value = playbackSpeed;
    source.connect(audioContextRef.current.destination);
    source.onended = () => {
      isPlayingRef.current = false;
      playNextAudio();
    };
    source.start();
  };

  const stopSession = () => {
    if (processorRef.current) {
      processorRef.current.disconnect();
      processorRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach(track => track.stop());
      mediaStreamRef.current = null;
    }
    if (audioContextRef.current) {
      audioContextRef.current.close();
      audioContextRef.current = null;
    }
    if (sessionRef.current) {
      sessionRef.current.then((session: any) => session.close());
      sessionRef.current = null;
    }
    setIsConnected(false);
    setIsConnecting(false);
    setIsRequestingMic(false);
    audioQueueRef.current = [];
    isPlayingRef.current = false;
  };

  const exportTranscript = () => {
    if (transcript.length === 0) return;
    const text = transcript.map(t => `${t.role === 'user' ? 'You' : 'Jarvis'}: ${t.text}`).join('\n\n');
    const blob = new Blob([text], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `voice-transcript-${new Date().toISOString().split('T')[0]}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  useEffect(() => {
    return () => {
      stopSession();
    };
  }, []);

  return (
    <div className="flex flex-col h-full bg-background">
      <header className="px-6 py-4 border-b border-outline-variant/10 bg-surface/50 backdrop-blur-sm z-10 flex items-center justify-between flex-wrap gap-4">
        <h1 className="text-xl font-headline font-bold text-primary flex items-center gap-2">
          <span className="material-symbols-outlined text-primary" data-icon="mic">mic</span>
          Voice Session
        </h1>
        
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <span className="text-sm text-on-surface-variant">Speed: {playbackSpeed}x</span>
            <input 
              type="range" 
              min="0.5" 
              max="2" 
              step="0.1" 
              value={playbackSpeed} 
              onChange={(e) => setPlaybackSpeed(parseFloat(e.target.value))}
              className="w-24 accent-primary"
            />
          </div>
          <select
            value={selectedModel}
            onChange={(e) => setSelectedModel(e.target.value)}
            disabled={isConnected || isConnecting}
            className="bg-surface-container-high border border-outline-variant/10 text-on-surface text-sm rounded-lg focus:ring-primary focus:border-primary block p-2 disabled:opacity-50"
          >
            {MODELS.map(m => (
              <option key={m.id} value={m.id}>{m.label}</option>
            ))}
          </select>
          <select
            value={selectedVoice}
            onChange={(e) => setSelectedVoice(e.target.value)}
            disabled={isConnected || isConnecting}
            className="bg-surface-container-high border border-outline-variant/10 text-on-surface text-sm rounded-lg focus:ring-primary focus:border-primary block p-2 disabled:opacity-50"
          >
            {VOICES.map(v => (
              <option key={v.id} value={v.id}>{v.label}</option>
            ))}
          </select>
          <button
            onClick={exportTranscript}
            disabled={transcript.length === 0}
            className="px-3 py-2 bg-surface-container-high hover:bg-surface-variant text-on-surface rounded-lg text-sm font-medium transition-colors disabled:opacity-50 border border-outline-variant/10"
          >
            Export Transcript
          </button>
          <button
            onClick={() => setIsSettingsOpen(true)}
            className="p-2 bg-surface-container-high hover:bg-surface-variant text-on-surface rounded-lg transition-colors border border-outline-variant/10"
            title="Integrations & Settings"
          >
            <Settings className="w-5 h-5" />
          </button>
        </div>
        
        <div className="flex items-center gap-2 bg-surface-container-high rounded-full p-1 border border-outline-variant/10">
          {TONES.map((tone) => (
            <button
              key={tone.id}
              onClick={() => setSelectedTone(tone.id)}
              disabled={isConnected || isConnecting}
              className={cn(
                "flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-all",
                selectedTone === tone.id 
                  ? "bg-primary text-on-primary shadow-sm" 
                  : "text-on-surface-variant hover:bg-surface-container-highest hover:text-on-surface",
                (isConnected || isConnecting) && "opacity-50 cursor-not-allowed"
              )}
              title={`Set tone to ${tone.label}`}
            >
              <span className="material-symbols-outlined text-[16px]" data-icon={tone.icon}>{tone.icon}</span>
              <span className="hidden sm:inline">{tone.label}</span>
            </button>
          ))}
        </div>
      </header>

      <div className="flex-1 flex flex-col lg:flex-row overflow-hidden">
        {/* Left side: Voice Controls */}
        <div className="w-full lg:w-1/2 flex flex-col items-center justify-center p-6 border-b lg:border-b-0 lg:border-r border-outline-variant/10">
          <div className="max-w-md w-full bg-surface-container border border-outline-variant/10 rounded-3xl p-12 flex flex-col items-center text-center space-y-8 shadow-2xl relative overflow-hidden">
            {isConnected && (
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <div className="w-64 h-64 border border-primary/20 rounded-full animate-[ping_3s_cubic-bezier(0,0,0.2,1)_infinite]"></div>
                <div className="w-48 h-48 border border-primary/40 rounded-full animate-[ping_2s_cubic-bezier(0,0,0.2,1)_infinite] absolute"></div>
              </div>
            )}

            <div className="relative z-10">
              <div className={cn(
                "w-32 h-32 rounded-full flex items-center justify-center transition-all duration-500",
                isConnected ? "bg-primary/20 shadow-[0_0_40px_rgba(144,171,255,0.3)]" : "bg-surface-container-high",
                isConnecting && "animate-pulse"
              )}>
                {isConnected ? (
                  <span className="material-symbols-outlined text-primary text-5xl" data-icon="volume_up">volume_up</span>
                ) : isRequestingMic ? (
                  <span className="material-symbols-outlined text-primary text-5xl animate-bounce" data-icon="mic">mic</span>
                ) : (
                  <span className="material-symbols-outlined text-on-surface-variant text-5xl" data-icon="mic_off">mic_off</span>
                )}
              </div>
            </div>

            <div className="space-y-2 relative z-10">
              <h2 className="text-2xl font-headline font-bold text-on-surface">
                {isConnected ? "Jarvis is listening..." : isRequestingMic ? "Microphone Access" : isConnecting ? "Connecting..." : "Start Voice Chat"}
              </h2>
              <p className="text-on-surface-variant text-sm">
                {isConnected ? "Speak naturally to interact with Jarvis." : isRequestingMic ? "Please allow microphone access in your browser prompt." : "Click the button below to start a real-time conversation."}
              </p>
            </div>

            {error && (
              <div className="p-3 bg-error/10 border border-error/20 rounded-lg text-error text-sm w-full relative z-10">
                {error}
              </div>
            )}

            <div className="relative z-10">
              {!isConnected && !isConnecting ? (
                <button
                  onClick={startSession}
                  className="flex items-center gap-3 px-8 py-4 bg-gradient-to-br from-primary to-secondary hover:scale-105 active:scale-95 text-white rounded-full font-bold transition-all shadow-lg shadow-primary/20"
                >
                  <span className="material-symbols-outlined" data-icon="mic">mic</span>
                  Initialize Session
                </button>
              ) : isConnecting && !isConnected ? (
                <button
                  disabled
                  className="flex items-center gap-3 px-8 py-4 bg-surface-container-highest text-on-surface-variant rounded-full font-bold transition-colors opacity-70 cursor-not-allowed"
                >
                  <Loader2 className="w-5 h-5 animate-spin" />
                  {isRequestingMic ? "Waiting for Permission..." : "Connecting..."}
                </button>
              ) : (
                <button
                  onClick={stopSession}
                  className="flex items-center gap-3 px-8 py-4 bg-error/10 hover:bg-error/20 text-error border border-error/20 rounded-full font-bold transition-colors"
                >
                  <span className="material-symbols-outlined" data-icon="stop">stop</span>
                  End Session
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Right side: Transcript */}
        <div className="w-full lg:w-1/2 flex flex-col h-[50vh] lg:h-auto bg-surface-container-low relative">
          <div className="absolute inset-0 opacity-10 mix-blend-overlay pointer-events-none">
            <img className="w-full h-full object-cover grayscale" src="https://lh3.googleusercontent.com/aida-public/AB6AXuDzGfPlEaVTVPKdAABXfju3i5NTqb978ToKhaeBnijQeTdN9gVXKRe2aEHqzuR8ylcfzCpls5lYIugiI97ebP9OX9F4XzqDXaskUGyqJlo9E4697R1LVsKVpvT8GI1ubB592ob35-IT_jHOpRRWm7Usw9UktOabcfLtQPOL0-oja8LRgpZFC9AeMTKq26pwDC1Yb_bWg5_eT0duMHl-wVvckD1zNYIy58ZuUjKYFb8XzQC3aP5cpLWUwgyhSU8XFIe7RO4tOho-aTaA" alt="Background" />
          </div>
          
          <div className="p-4 border-b border-outline-variant/10 bg-surface/80 backdrop-blur-md z-10">
            <h3 className="text-sm font-bold text-on-surface-variant uppercase tracking-widest flex items-center gap-2">
              <span className="material-symbols-outlined text-[16px]" data-icon="history">history</span>
              Live Transcript
            </h3>
          </div>
          
          <div className="flex-1 overflow-y-auto p-6 space-y-6 z-10">
            {transcript.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full text-on-surface-variant/50 space-y-4">
                <span className="material-symbols-outlined text-6xl opacity-20" data-icon="forum">forum</span>
                <p className="text-sm">Conversation will appear here...</p>
              </div>
            ) : (
              transcript.map((msg) => (
                <div
                  key={msg.id}
                  className={cn(
                    "flex max-w-[90%] gap-4",
                    msg.role === 'user' ? "ml-auto flex-row-reverse" : "mr-auto flex-row"
                  )}
                >
                  <div className={cn(
                    "w-8 h-8 rounded-full flex items-center justify-center shrink-0 shadow-lg",
                    msg.role === 'user' ? "bg-gradient-to-br from-primary to-secondary" : "bg-surface-container-high border border-outline-variant/20"
                  )}>
                    {msg.role === 'user' ? (
                      <span className="text-xs font-bold text-white">
                        {user.displayName?.charAt(0) || 'U'}
                      </span>
                    ) : (
                      <span className="material-symbols-outlined text-primary text-sm" data-icon="psychology">psychology</span>
                    )}
                  </div>
                  <div className={cn(
                    "px-4 py-3 rounded-2xl",
                    msg.role === 'user' 
                      ? "bg-primary/10 text-on-surface border border-primary/20 rounded-tr-sm" 
                      : "bg-surface-container text-on-surface border border-outline-variant/10 rounded-tl-sm"
                  )}>
                    <div className="prose prose-invert max-w-none prose-p:leading-relaxed text-sm">
                      <ReactMarkdown>{msg.text}</ReactMarkdown>
                    </div>
                  </div>
                </div>
              ))
            )}
            <div ref={transcriptEndRef} />
          </div>
        </div>
      </div>
      <SettingsModal isOpen={isSettingsOpen} onClose={() => setIsSettingsOpen(false)} />
    </div>
  );
}
