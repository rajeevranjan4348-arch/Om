import { useState, useEffect, useRef } from 'react';
import { User } from 'firebase/auth';
import { GoogleGenAI, LiveServerMessage, Modality } from '@google/genai';
import { Mic, Loader2, Square, Volume2, MicOff, Brain } from 'lucide-react';
import { cn } from '../lib/utils';
import ReactMarkdown from 'react-markdown';
import { motion, AnimatePresence } from 'motion/react';
import { collection, addDoc, serverTimestamp, doc, setDoc, getDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { googleToolsDeclarations, executeGoogleTool } from '../lib/googleTools';
import { googleWorkspaceDeclarations, executeWorkspaceTool } from '../lib/googleWorkspaceTools';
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
  const [isAiSpeaking, setIsAiSpeaking] = useState(false);
  const [googleTokens, setGoogleTokens] = useState<any>(null);

  // Load preferences
  useEffect(() => {
    const savedTone = localStorage.getItem('voice_tone');
    const savedVoice = localStorage.getItem('voice_voice');
    const savedModel = localStorage.getItem('voice_model');
    if (savedTone) setSelectedTone(savedTone);
    if (savedVoice) setSelectedVoice(savedVoice);
    if (savedModel) setSelectedModel(savedModel);
  }, []);

  // Load Google Tokens
  useEffect(() => {
    if (!user) return;
    const loadTokens = async () => {
      try {
        const docRef = doc(db, `users/${user.uid}/integrations`, 'google');
        const snap = await getDoc(docRef);
        if (snap.exists()) {
          setGoogleTokens(snap.data());
        }
      } catch (error) {
        console.error("Error loading Google tokens:", error);
      }
    };
    loadTokens();
  }, [user]);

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

      const customInstructions = localStorage.getItem('custom_instructions');
      if (customInstructions) {
        toneInstruction += `\n\nUser Custom Instructions:\n${customInstructions}`;
      }

      let actualModel = selectedModel;
      
      const functionDeclarations = [...googleToolsDeclarations, ...agentDeclarations];
      if (googleTokens) {
        functionDeclarations.push(...googleWorkspaceDeclarations);
      }
      
      let config: any = {
        tools: [{ functionDeclarations }],
        responseModalities: [Modality.AUDIO],
        speechConfig: {
          voiceConfig: { prebuiltVoiceConfig: { voiceName: selectedVoice } },
        },
        systemInstruction: `You are Ethereal AI, a highly intelligent, confident, and calm AI assistant. Keep replies clear, structured, and professional. You have access to various tools (email, drive, telegram, sales data, etc.). If a user asks you to perform a multi-step task like 'Send report', you should use your tools to complete the workflow (e.g., get_sales_data -> create_pdf -> upload_to_drive -> send_notification_email -> notify_telegram). You are chatting via voice, so keep responses conversational and concise. ${toneInstruction}`,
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
              setIsAiSpeaking(false);
            }
            
            // Handle tool calls
            if (message.toolCall) {
              for (const call of message.toolCall.functionCalls) {
                let toolPromise;
                if (googleWorkspaceDeclarations.find(d => d.name === call.name)) {
                  toolPromise = executeWorkspaceTool(call.name, call.args, googleTokens, async (newTokens) => {
                    setGoogleTokens(newTokens);
                    await setDoc(doc(db, `users/${user.uid}/integrations`, 'google'), newTokens, { merge: true });
                  });
                } else if (agentDeclarations.find(d => d.name === call.name)) {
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
    if (isPlayingRef.current || audioQueueRef.current.length === 0 || !audioContextRef.current) {
      if (!isPlayingRef.current && audioQueueRef.current.length === 0) {
        setIsAiSpeaking(false);
      }
      return;
    }

    isPlayingRef.current = true;
    setIsAiSpeaking(true);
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
    setIsAiSpeaking(false);
  };

  const exportTranscript = () => {
    if (transcript.length === 0) return;
    const text = transcript.map(t => `${t.role === 'user' ? 'You' : 'Ethereal'}: ${t.text}`).join('\n\n');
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
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="flex flex-col h-full bg-transparent"
    >
      <motion.header 
        initial={{ y: -20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ delay: 0.1 }}
        className="px-6 py-4 border-b border-gray-200 bg-white/50 backdrop-blur-sm z-10 flex items-center justify-between flex-wrap gap-4"
      >
        <h1 className="text-xl font-headline font-bold text-blue-600 flex items-center gap-2">
          <span className="material-symbols-outlined text-blue-600" data-icon="mic">mic</span>
          Voice Session
        </h1>
        
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <span className="text-sm text-gray-500">Speed: {playbackSpeed}x</span>
            <input 
              type="range" 
              min="0.5" 
              max="2" 
              step="0.1" 
              value={playbackSpeed} 
              onChange={(e) => setPlaybackSpeed(parseFloat(e.target.value))}
              className="w-24 accent-blue-600"
            />
          </div>
          <select
            value={selectedModel}
            onChange={(e) => setSelectedModel(e.target.value)}
            disabled={isConnected || isConnecting}
            className="bg-gray-50 border border-gray-200 text-gray-800 text-sm rounded-lg focus:ring-blue-500 focus:border-blue-500 block p-2 disabled:opacity-50"
          >
            {MODELS.map(m => (
              <option key={m.id} value={m.id}>{m.label}</option>
            ))}
          </select>
          <select
            value={selectedVoice}
            onChange={(e) => setSelectedVoice(e.target.value)}
            disabled={isConnected || isConnecting}
            className="bg-gray-50 border border-gray-200 text-gray-800 text-sm rounded-lg focus:ring-blue-500 focus:border-blue-500 block p-2 disabled:opacity-50"
          >
            {VOICES.map(v => (
              <option key={v.id} value={v.id}>{v.label}</option>
            ))}
          </select>
          <button
            onClick={exportTranscript}
            disabled={transcript.length === 0}
            className="px-3 py-2 bg-gray-100 hover:bg-gray-200 text-gray-800 rounded-lg text-sm font-medium transition-colors disabled:opacity-50 border border-gray-200"
          >
            Export Transcript
          </button>
          <button
            onClick={() => setIsSettingsOpen(true)}
            className="p-2 bg-gray-100 hover:bg-gray-200 text-gray-800 rounded-lg transition-colors border border-gray-200"
            title="Integrations & Settings"
          >
            <Settings className="w-5 h-5" />
          </button>
        </div>
        
        <div className="flex items-center gap-2 bg-gray-50 rounded-full p-1 border border-gray-200">
          {TONES.map((tone) => (
            <button
              key={tone.id}
              onClick={() => setSelectedTone(tone.id)}
              disabled={isConnected || isConnecting}
              className={cn(
                "flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-all",
                selectedTone === tone.id 
                  ? "bg-blue-600 text-white shadow-sm" 
                  : "text-gray-500 hover:bg-gray-200 hover:text-gray-800",
                (isConnected || isConnecting) && "opacity-50 cursor-not-allowed"
              )}
              title={`Set tone to ${tone.label}`}
            >
              <span className="material-symbols-outlined text-[16px]" data-icon={tone.icon}>{tone.icon}</span>
              <span className="hidden sm:inline">{tone.label}</span>
            </button>
          ))}
        </div>
      </motion.header>

      <div className="flex-1 flex flex-col lg:flex-row overflow-hidden">
        {/* Left side: Voice Controls */}
        <motion.div 
          initial={{ x: -20, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          transition={{ delay: 0.2 }}
          className="w-full lg:w-1/2 flex flex-col items-center justify-center p-6 border-b lg:border-b-0 lg:border-r border-gray-200"
        >
          <div className="max-w-md w-full bg-white border border-gray-200 rounded-3xl p-12 flex flex-col items-center text-center space-y-8 shadow-xl relative overflow-hidden">
            {isConnected && (
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <div className={cn("w-64 h-64 rounded-full absolute transition-all duration-500", isAiSpeaking ? "border-2 border-purple-500/50 animate-[ping_2s_cubic-bezier(0,0,0.2,1)_infinite]" : "border border-blue-500/20 animate-[ping_3s_cubic-bezier(0,0,0.2,1)_infinite]")}></div>
                <div className={cn("w-48 h-48 rounded-full absolute transition-all duration-500", isAiSpeaking ? "border-2 border-purple-500/60 animate-[ping_1.5s_cubic-bezier(0,0,0.2,1)_infinite]" : "border border-blue-500/40 animate-[ping_2s_cubic-bezier(0,0,0.2,1)_infinite]")}></div>
              </div>
            )}

            <div className="relative z-10">
              <div className={cn(
                "w-32 h-32 rounded-full flex items-center justify-center transition-all duration-500",
                isConnected ? (isAiSpeaking ? "bg-purple-100 shadow-[0_0_50px_rgba(168,85,247,0.4)] scale-110" : "bg-blue-100 shadow-[0_0_40px_rgba(59,130,246,0.3)]") : "bg-gray-100",
                isConnecting && "animate-pulse"
              )}>
                {isConnected ? (
                  isAiSpeaking ? (
                    <Volume2 className="w-12 h-12 text-purple-500 animate-pulse" />
                  ) : (
                    <Mic className="w-12 h-12 text-blue-500" />
                  )
                ) : isRequestingMic ? (
                  <Mic className="w-12 h-12 text-blue-500 animate-bounce" />
                ) : (
                  <MicOff className="w-12 h-12 text-gray-400" />
                )}
              </div>
            </div>

            <div className="space-y-2 relative z-10">
              <h2 className="text-2xl font-headline font-bold text-gray-800">
                {isConnected ? (isAiSpeaking ? "Ethereal is speaking..." : "Ethereal is listening...") : isRequestingMic ? "Microphone Access" : isConnecting ? "Connecting..." : "Start Voice Chat"}
              </h2>
              <p className="text-gray-500 text-sm">
                {isConnected ? "Speak naturally to interact with Ethereal." : isRequestingMic ? "Please allow microphone access in your browser prompt." : "Click the button below to start a real-time conversation."}
              </p>
            </div>

            {error && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-red-600 text-sm w-full relative z-10">
                {error}
              </div>
            )}

            <div className="relative z-10">
              {!isConnected && !isConnecting ? (
                <button
                  onClick={startSession}
                  className="flex items-center gap-3 px-8 py-4 bg-gradient-to-br from-blue-500 to-purple-500 hover:scale-105 active:scale-95 text-white rounded-full font-bold transition-all shadow-lg shadow-blue-500/20"
                >
                  <span className="material-symbols-outlined" data-icon="mic">mic</span>
                  Initialize Session
                </button>
              ) : isConnecting && !isConnected ? (
                <button
                  disabled
                  className="flex items-center gap-3 px-8 py-4 bg-gray-100 text-gray-500 rounded-full font-bold transition-colors opacity-70 cursor-not-allowed"
                >
                  <Loader2 className="w-5 h-5 animate-spin" />
                  {isRequestingMic ? "Waiting for Permission..." : "Connecting..."}
                </button>
              ) : (
                <button
                  onClick={stopSession}
                  className="flex items-center gap-3 px-8 py-4 bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 rounded-full font-bold transition-colors"
                >
                  <span className="material-symbols-outlined" data-icon="stop">stop</span>
                  End Session
                </button>
              )}
            </div>
          </div>
        </motion.div>

        {/* Right side: Transcript */}
        <motion.div 
          initial={{ x: 20, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          transition={{ delay: 0.3 }}
          className="w-full lg:w-1/2 flex flex-col h-[50vh] lg:h-auto bg-gray-50 relative"
        >
          <div className="absolute inset-0 opacity-10 mix-blend-overlay pointer-events-none">
            <img className="w-full h-full object-cover grayscale" src="https://lh3.googleusercontent.com/aida-public/AB6AXuDzGfPlEaVTVPKdAABXfju3i5NTqb978ToKhaeBnijQeTdN9gVXKRe2aEHqzuR8ylcfzCpls5lYIugiI97ebP9OX9F4XzqDXaskUGyqJlo9E4697R1LVsKVpvT8GI1ubB592ob35-IT_jHOpRRWm7Usw9UktOabcfLtQPOL0-oja8LRgpZFC9AeMTKq26pwDC1Yb_bWg5_eT0duMHl-wVvckD1zNYIy58ZuUjKYFb8XzQC3aP5cpLWUwgyhSU8XFIe7RO4tOho-aTaA" alt="Background" />
          </div>
          
          <div className="p-4 border-b border-gray-200 bg-white/80 backdrop-blur-md z-10">
            <h3 className="text-sm font-bold text-gray-500 uppercase tracking-widest flex items-center gap-2">
              <span className="material-symbols-outlined text-[16px]" data-icon="history">history</span>
              Live Transcript
            </h3>
          </div>
          
          <div className="flex-1 overflow-y-auto p-6 space-y-6 z-10">
            {transcript.length === 0 ? (
              <motion.div 
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                className="flex flex-col items-center justify-center h-full text-gray-400 space-y-4"
              >
                <span className="material-symbols-outlined text-6xl opacity-20" data-icon="forum">forum</span>
                <p className="text-sm text-gray-400">Conversation will appear here...</p>
              </motion.div>
            ) : (
              <AnimatePresence initial={false}>
                {transcript.map((msg) => (
                  <motion.div
                    key={msg.id}
                    initial={{ opacity: 0, y: 10, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    className={cn(
                      "flex max-w-[90%] gap-4",
                      msg.role === 'user' ? "ml-auto flex-row-reverse" : "mr-auto flex-row"
                    )}
                  >
                    <div className={cn(
                      "w-8 h-8 rounded-full flex items-center justify-center shrink-0 shadow-lg",
                      msg.role === 'user' ? "bg-gradient-to-br from-blue-500 to-purple-500" : "bg-white border border-gray-200"
                    )}>
                      {msg.role === 'user' ? (
                        <span className="text-xs font-bold text-white">
                          {user.displayName?.charAt(0) || 'U'}
                        </span>
                      ) : (
                        <span className="material-symbols-outlined text-blue-500 text-sm" data-icon="psychology">psychology</span>
                      )}
                    </div>
                    <div className={cn(
                      "px-4 py-3 rounded-2xl",
                      msg.role === 'user' 
                        ? "bg-blue-50 text-gray-800 border border-blue-100 rounded-tr-sm" 
                        : "bg-white text-gray-800 border border-gray-200 rounded-tl-sm shadow-sm"
                    )}>
                      <div className="prose max-w-none prose-p:leading-relaxed text-sm">
                        <ReactMarkdown>{msg.text}</ReactMarkdown>
                      </div>
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>
            )}
            <div ref={transcriptEndRef} />
          </div>
        </motion.div>
      </div>
      <SettingsModal isOpen={isSettingsOpen} onClose={() => setIsSettingsOpen(false)} />
    </motion.div>
  );
}
