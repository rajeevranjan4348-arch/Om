import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router';
import { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { collection, query, orderBy, onSnapshot, addDoc, serverTimestamp, doc, setDoc, getDoc } from 'firebase/firestore';
import { GoogleGenAI, Modality } from '@google/genai';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { vscDarkPlus } from 'react-syntax-highlighter/dist/esm/styles/prism';
import { motion, AnimatePresence } from 'motion/react';
import { Send, Image as ImageIcon, Mic, MapPin, Search, Brain, Loader2, Volume2, StopCircle, Paperclip, X, Headphones, Settings, Plus, AudioLines, Settings2, FileText, Camera, Folder, Database, BookOpen, Sparkles, Video, Music, LayoutTemplate, Search as SearchIcon, GraduationCap, Check, Grid, Mail } from 'lucide-react';
import { cn } from '../lib/utils';
import { googleToolsDeclarations, executeGoogleTool } from '../lib/googleTools';
import { googleWorkspaceDeclarations, executeWorkspaceTool } from '../lib/googleWorkspaceTools';
import { agentDeclarations, executeAgentTool } from '../lib/agentTools';
import SettingsModal from '../components/SettingsModal';
import Bytez from 'bytez.js';

import { signInWithGoogle } from '../firebase';

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

type ModelType = 'flash-lite' | 'flash' | 'pro' | 'pro-thinking' | 'gpt-4o-mini';
type ToneType = 'Professional' | 'Casual' | 'Humorous' | 'Concise';

export default function ChatView({ user }: { user: User }) {
  const { chatId } = useParams();
  const navigate = useNavigate();
  const [messages, setMessages] = useState<any[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [model, setModel] = useState<ModelType>('flash-lite');
  const [tone, setTone] = useState<ToneType>('Professional');
  const [useSearch, setUseSearch] = useState(true);
  const [useMaps, setUseMaps] = useState(false);
  const [attachments, setAttachments] = useState<{ file: File, preview: string, type: string }[]>([]);
  const [streamingMessage, setStreamingMessage] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const [playingAudio, setPlayingAudio] = useState<HTMLAudioElement | null>(null);
  const [playingMessageId, setPlayingMessageId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [shouldAutoSend, setShouldAutoSend] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const originalInputRef = useRef('');

  const [micError, setMicError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [googleTokens, setGoogleTokens] = useState<any>(null);

  // Menus state
  const [showAttachMenu, setShowAttachMenu] = useState(false);
  const [showActionMenu, setShowActionMenu] = useState(false);
  const [showModelMenu, setShowModelMenu] = useState(false);
  const [showToneMenu, setShowToneMenu] = useState(false);

  // Load preferences
  useEffect(() => {
    const savedModel = localStorage.getItem('chat_model');
    const savedTone = localStorage.getItem('chat_tone');
    if (savedModel) setModel(savedModel as ModelType);
    if (savedTone) setTone(savedTone as ToneType);
  }, []);

  // Save preferences
  useEffect(() => {
    localStorage.setItem('chat_model', model);
    localStorage.setItem('chat_tone', tone);
  }, [model, tone]);

  // Close menus when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!target.closest('.menu-container')) {
        setShowAttachMenu(false);
        setShowActionMenu(false);
        setShowModelMenu(false);
        setShowToneMenu(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    const handler = setTimeout(() => {
      window.dispatchEvent(new CustomEvent('search-chats', { detail: searchQuery }));
    }, 300);
    return () => clearTimeout(handler);
  }, [searchQuery]);

  useEffect(() => {
    if (shouldAutoSend && !isRecording && !loading) {
      if (input.trim()) {
        handleSend();
      }
      setShouldAutoSend(false);
    }
  }, [shouldAutoSend, isRecording, input, loading]);

  useEffect(() => {
    if (!chatId) {
      setMessages([]);
      return;
    }

    const q = query(
      collection(db, `chats/${chatId}/messages`),
      orderBy('createdAt', 'asc')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const msgs = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setMessages(msgs);
      setTimeout(() => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 100);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, `chats/${chatId}/messages`);
    });

    return () => unsubscribe();
  }, [chatId]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ctrl+P for attaching files
      if (e.ctrlKey && e.key.toLowerCase() === 'p') {
        e.preventDefault();
        fileInputRef.current?.click();
      }
      // Ctrl+S for toggling settings
      if (e.ctrlKey && e.key.toLowerCase() === 's') {
        e.preventDefault();
        setIsSettingsOpen(prev => !prev);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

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

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const newAttachments = Array.from(e.target.files).map(file => {
        const type = file.type.startsWith('image/') ? 'image' : 
                     file.type.startsWith('video/') ? 'video' : 
                     file.type.startsWith('audio/') ? 'audio' : 'unknown';
        return {
          file,
          preview: URL.createObjectURL(file),
          type
        };
      }).filter(a => a.type !== 'unknown');
      
      setAttachments(prev => [...prev, ...newAttachments]);
      setShowAttachMenu(false);
    }
  };

  const removeAttachment = (index: number) => {
    setAttachments(prev => {
      const newAtt = [...prev];
      URL.revokeObjectURL(newAtt[index].preview);
      newAtt.splice(index, 1);
      return newAtt;
    });
  };

  const toggleRecording = async () => {
    setMicError(null);
    if (isRecording) {
      mediaRecorderRef.current?.stop();
      setIsRecording(false);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) {
          audioChunksRef.current.push(e.data);
        }
      };

      mediaRecorder.onstop = async () => {
        const mimeType = mediaRecorder.mimeType || 'audio/webm';
        const audioBlob = new Blob(audioChunksRef.current, { type: mimeType });
        stream.getTracks().forEach(track => track.stop());
        
        const reader = new FileReader();
        reader.readAsDataURL(audioBlob);
        reader.onloadend = async () => {
          const base64data = (reader.result as string).split(',')[1];
          
          try {
            setLoading(true);
            const response = await ai.models.generateContent({
              model: 'gemini-3.1-flash-preview',
              contents: [
                {
                  role: 'user',
                  parts: [
                    { inlineData: { data: base64data, mimeType } },
                    { text: 'Transcribe this audio accurately. Only output the transcription, nothing else.' }
                  ]
                }
              ]
            });
            
            const transcript = response.text?.trim();
            if (transcript) {
              setInput(prev => prev + (prev ? ' ' : '') + transcript);
              setShouldAutoSend(true);
            }
          } catch (err) {
            console.error("Transcription error:", err);
            setMicError("Failed to transcribe audio.");
          } finally {
            setLoading(false);
          }
        };
      };

      mediaRecorder.start();
      setIsRecording(true);
      setShouldAutoSend(false);
    } catch (err) {
      console.error("Microphone access error:", err);
      setMicError("Microphone access denied. Please allow microphone permissions in your browser.");
    }
  };

  const handleSend = async () => {
    if (isRecording) {
      mediaRecorderRef.current?.stop();
      setIsRecording(false);
    }

    if ((!input.trim() && attachments.length === 0) || loading) return;

    const userText = input;
    const currentAttachments = [...attachments];
    setInput('');
    setAttachments([]);
    setLoading(true);
    setStreamingMessage('');

    let activeChatId = chatId;

    try {
      if (!activeChatId) {
        const newChatRef = await addDoc(collection(db, 'chats'), {
          uid: user.uid,
          title: userText ? userText.substring(0, 30) + (userText.length > 30 ? '...' : '') : 'Media Analysis',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        activeChatId = newChatRef.id;
        navigate(`/chat/${activeChatId}`, { replace: true });
      }

      // Prepare parts for the user message
      const userParts: any[] = [];
      const dbAttachments: any[] = [];

      for (const att of currentAttachments) {
        const buffer = await att.file.arrayBuffer();
        const base64Data = btoa(new Uint8Array(buffer).reduce((data, byte) => data + String.fromCharCode(byte), ''));
        
        userParts.push({
          inlineData: {
            data: base64Data,
            mimeType: att.file.type
          }
        });

        // For DB, we just store metadata to avoid 1MB limit issues
        dbAttachments.push({
          type: att.type,
          name: att.file.name,
          mimeType: att.file.type
        });
      }

      if (userText) {
        userParts.push({ text: userText });
      }

      // Save user message
      await addDoc(collection(db, `chats/${activeChatId}/messages`), {
        chatId: activeChatId,
        uid: user.uid,
        role: 'user',
        text: userText,
        attachments: dbAttachments,
        createdAt: serverTimestamp(),
      });

      // Prepare history for Gemini (last 10 turns = 20 messages)
      const history = messages.slice(-20).map(m => ({
        role: m.role === 'user' ? 'user' : 'model',
        parts: [{ text: m.text }]
      }));

      let modelName = 'gemini-3-flash-preview';
      let systemInstruction = "You are Ethereal AI, a highly intelligent, confident, and calm AI assistant. Keep replies clear, structured, and professional. You have access to various tools (email, drive, telegram, sales data, etc.). If a user asks you to perform a multi-step task like 'Send report', you should use your tools to complete the workflow (e.g., get_sales_data -> create_pdf -> upload_to_drive -> send_notification_email -> notify_telegram). Provide complete, optimized code in a single block unless separation is required. Never expose internal logic.";

      if (tone === 'Casual') {
        systemInstruction = "You are Ethereal AI, a friendly, helpful, and casual AI assistant. Speak naturally and conversationally, like a knowledgeable friend.";
      } else if (tone === 'Humorous') {
        systemInstruction = "You are Ethereal AI, a witty and humorous AI assistant. Provide accurate answers but infuse them with clever jokes, puns, and a playful tone.";
      } else if (tone === 'Concise') {
        systemInstruction = "You are Ethereal AI, a highly efficient AI assistant. Provide extremely concise, direct, and to-the-point answers without any fluff or unnecessary pleasantries.";
      }

      const customInstructions = localStorage.getItem('custom_instructions');
      if (customInstructions) {
        systemInstruction += `\n\nUser Custom Instructions:\n${customInstructions}`;
      }

      let config: any = {
        systemInstruction,
      };

      if (model === 'flash-lite') modelName = 'gemini-3.1-flash-lite-preview';
      if (model === 'pro') modelName = 'gemini-3.1-pro-preview';
      if (model === 'pro-thinking') {
        modelName = 'gemini-3.1-pro-preview';
        config.thinkingConfig = { thinkingLevel: 'HIGH' };
      }

      const tools: any[] = [{ functionDeclarations: [...googleToolsDeclarations, ...agentDeclarations] }];
      if (googleTokens) {
        tools[0].functionDeclarations.push(...googleWorkspaceDeclarations);
      }
      if (useSearch) tools.push({ googleSearch: {} });
      
      let userLocation: any = null;
      if (useMaps) {
        tools.push({ googleMaps: {} });
        try {
          userLocation = await new Promise((resolve) => {
            navigator.geolocation.getCurrentPosition(
              (position) => resolve({
                latitude: position.coords.latitude,
                longitude: position.coords.longitude
              }),
              () => resolve(null),
              { timeout: 5000 }
            );
          });
        } catch (e) {
          // Ignore
        }
      }
      
      if (tools.length > 0) {
        config.tools = tools;
        config.toolConfig = { includeServerSideToolInvocations: true };
        if (userLocation) {
          config.toolConfig.retrievalConfig = {
            latLng: userLocation
          };
        }
      }

      let currentContents: any[] = [...history, { role: 'user', parts: userParts }];
      let finalResponseText = '';
      
      if (model === 'gpt-4o-mini') {
        const sdk = new Bytez("0c88eae92984e856c4d3b59daf98456b");
        const bytezModel = sdk.model("openai/gpt-4o-mini");
        
        const bytezHistory = messages.slice(-20).map(m => ({
          role: m.role === 'user' ? 'user' : 'assistant',
          content: m.text
        }));
        
        // Add system instruction as first message
        bytezHistory.unshift({ role: 'system', content: systemInstruction });
        
        // Add current user message
        bytezHistory.push({ role: 'user', content: userText || "Here is an attachment." });

        const { error, output } = await bytezModel.run(bytezHistory);
        
        if (error) {
          finalResponseText = `Error from Bytez: ${error}`;
        } else {
          finalResponseText = output;
        }
      } else {
        let functionCallsHandled = 0;

        while (functionCallsHandled < 5) {
          const responseStream = await ai.models.generateContentStream({
            model: modelName,
            contents: currentContents,
            config,
          });

          let currentText = '';
          let functionCalls: any[] = [];
          let groundingChunks: any[] = [];

          for await (const chunk of responseStream) {
            if (chunk.functionCalls) {
              functionCalls.push(...chunk.functionCalls);
            }
            if (chunk.text) {
              currentText += chunk.text;
              setStreamingMessage(currentText);
            }
            if (chunk.candidates?.[0]?.groundingMetadata?.groundingChunks) {
              groundingChunks = chunk.candidates[0].groundingMetadata.groundingChunks;
            }
          }

          if (functionCalls && functionCalls.length > 0) {
            const functionResponses = [];
            for (const call of functionCalls) {
              let result;
              if (googleWorkspaceDeclarations.find(d => d.name === call.name)) {
                result = await executeWorkspaceTool(call.name, call.args, googleTokens, async (newTokens) => {
                  setGoogleTokens(newTokens);
                  await setDoc(doc(db, `users/${user.uid}/integrations`, 'google'), newTokens, { merge: true });
                });
              } else if (agentDeclarations.find(d => d.name === call.name)) {
                result = await executeAgentTool(call.name, call.args);
              } else {
                result = await executeGoogleTool(call.name, call.args);
              }
              
              functionResponses.push({
                functionResponse: {
                  name: call.name,
                  response: result
                }
              });
            }
            currentContents.push({ role: 'model', parts: [{ functionCalls }] });
            currentContents.push({ role: 'user', parts: functionResponses });
            functionCallsHandled++;
          } else {
            if (groundingChunks && groundingChunks.length > 0) {
              currentText += "\n\n**Sources:**\n";
              groundingChunks.forEach((chunk: any) => {
                if (chunk.web?.uri) {
                  currentText += `- [${chunk.web.title || chunk.web.uri}](${chunk.web.uri})\n`;
                }
                if (chunk.maps?.uri) {
                  currentText += `- [Google Maps](${chunk.maps.uri})\n`;
                }
                if (chunk.maps?.placeAnswerSources?.reviewSnippets) {
                  chunk.maps.placeAnswerSources.reviewSnippets.forEach((snippet: any) => {
                    if (snippet.uri) {
                      currentText += `- [Review](${snippet.uri})\n`;
                    }
                  });
                }
              });
            }
            finalResponseText = currentText || "I couldn't generate a response.";
            break;
          }
        }
      }

      await addDoc(collection(db, `chats/${activeChatId}/messages`), {
        chatId: activeChatId,
        uid: user.uid,
        role: 'model',
        text: finalResponseText,
        createdAt: serverTimestamp(),
      });

      await setDoc(doc(db, 'chats', activeChatId), {
        updatedAt: serverTimestamp(),
      }, { merge: true });

    } catch (error) {
      console.error("Error generating response:", error);
      if (activeChatId) {
        await addDoc(collection(db, `chats/${activeChatId}/messages`), {
          chatId: activeChatId,
          uid: user.uid,
          role: 'model',
          text: "I encountered an error processing your request. Please try again.",
          createdAt: serverTimestamp(),
        });
      }
    } finally {
      setLoading(false);
      setStreamingMessage('');
    }
  };

  const playTTS = async (text: string, messageId: string) => {
    if (playingAudio) {
      playingAudio.pause();
      setPlayingAudio(null);
      setPlayingMessageId(null);
      if (playingMessageId === messageId) return;
    }

    try {
      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash-preview-tts",
        contents: [{ parts: [{ text }] }],
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: 'Zephyr' },
            },
          },
        },
      });

      const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (base64Audio) {
        const binary = atob(base64Audio);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) {
          bytes[i] = binary.charCodeAt(i);
        }
        const blob = new Blob([bytes], { type: 'audio/wav' });
        const url = URL.createObjectURL(blob);
        const audio = new Audio(url);
        audio.onended = () => {
          setPlayingAudio(null);
          setPlayingMessageId(null);
        };
        audio.play();
        setPlayingAudio(audio);
        setPlayingMessageId(messageId);
      }
    } catch (error) {
      console.error("TTS Error:", error);
    }
  };

  const MenuButton = ({ icon, label, onClick, badge }: { icon: React.ReactNode, label: string, onClick?: () => void, badge?: string }) => (
    <button 
      onClick={onClick}
      className="w-full flex items-center justify-between px-4 py-3 hover:bg-gray-50 transition-colors text-gray-800"
    >
      <div className="flex items-center gap-4">
        <div className="text-gray-500">{icon}</div>
        <span className="text-[15px] font-medium">{label}</span>
      </div>
      {badge && (
        <span className="bg-blue-600 text-white text-[10px] font-bold px-2 py-0.5 rounded-full">
          {badge}
        </span>
      )}
    </button>
  );

  const ModelOption = ({ title, desc, selected, onClick }: { title: string, desc: string, selected: boolean, onClick: () => void }) => (
    <button 
      onClick={onClick}
      className="w-full flex items-center justify-between px-4 py-3 hover:bg-gray-50 transition-colors text-left"
    >
      <div>
        <div className="text-[15px] font-medium text-gray-800">{title}</div>
        <div className="text-xs text-gray-500">{desc}</div>
      </div>
      {selected && <Check className="w-5 h-5 text-blue-600" />}
    </button>
  );

  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="flex flex-col h-full bg-transparent"
    >
      {/* Mobile Header */}
      <motion.div 
        initial={{ y: -20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ delay: 0.1 }}
        className="lg:hidden flex items-center justify-between p-4"
      >
        <button className="w-10 h-10 rounded-full bg-white shadow-sm flex items-center justify-center text-gray-800 hover:bg-gray-50 transition-colors border border-gray-100">
          <span className="material-symbols-outlined text-[20px]">menu</span>
        </button>
        <div className="flex items-center gap-2 bg-white shadow-sm rounded-full p-1 border border-gray-100">
          <button onClick={() => navigate('/profile')} className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center overflow-hidden hover:ring-2 hover:ring-blue-500/50 transition-all">
            <img alt="User profile" className="w-full h-full object-cover" src={user.photoURL || `https://ui-avatars.com/api/?name=${user.displayName || 'User'}`} referrerPolicy="no-referrer" />
          </button>
          <button onClick={() => navigate('/chat')} className="w-8 h-8 rounded-full flex items-center justify-center text-gray-600 hover:bg-gray-50 transition-colors">
            <span className="material-symbols-outlined text-[18px]">add_comment</span>
          </button>
        </div>
      </motion.div>
      
      <div className="flex-1 overflow-y-auto p-6 space-y-6 bg-transparent">
        {messages.length === 0 ? (
          <motion.div 
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5, ease: "easeOut" }}
            className="flex flex-col items-center justify-center h-full space-y-6 pb-20"
          >
            <motion.div 
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.1 }}
              className="w-20 h-20 rounded-3xl bg-gradient-to-br from-blue-100 to-purple-100 flex items-center justify-center mb-4 shadow-inner"
            >
              <Sparkles className="w-10 h-10 text-blue-500" />
            </motion.div>
            <motion.h1 
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.2 }}
              className="text-4xl md:text-5xl font-bold text-gray-800 tracking-tight text-center"
            >
              What can I help with?
            </motion.h1>
            <motion.div 
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.3 }}
              className="flex flex-wrap items-center justify-center gap-3"
            >
              <button onClick={() => navigate('/apps')} className="flex items-center gap-2 px-5 py-2.5 rounded-full border border-gray-200 bg-white/50 hover:bg-white transition-colors text-[15px] font-medium text-gray-700 shadow-sm">
                <Grid className="w-5 h-5 text-purple-500" />
                Open all Apps
              </button>
              <button onClick={() => setIsSettingsOpen(true)} className="flex items-center gap-2 px-5 py-2.5 rounded-full border border-gray-200 bg-white/50 hover:bg-white transition-colors text-[15px] font-medium text-gray-700 shadow-sm">
                <Mail className="w-5 h-5 text-red-500" />
                Connect Google Apps
              </button>
              <button onClick={() => navigate('/image')} className="flex items-center gap-2 px-5 py-2.5 rounded-full border border-gray-200 bg-white/50 hover:bg-white transition-colors text-[15px] font-medium text-gray-700 shadow-sm">
                <ImageIcon className="w-5 h-5 text-green-500" />
                Create image
              </button>
              <button onClick={() => setInput('Summarize this text: ')} className="flex items-center gap-2 px-5 py-2.5 rounded-full border border-gray-200 bg-white/50 hover:bg-white transition-colors text-[15px] font-medium text-gray-700 shadow-sm">
                <FileText className="w-5 h-5 text-orange-400" />
                Summarize text
              </button>
              <button onClick={() => navigate('/voice')} className="flex items-center gap-2 px-5 py-2.5 rounded-full border border-gray-200 bg-white/50 hover:bg-white transition-colors text-[15px] font-medium text-gray-700 shadow-sm">
                <Headphones className="w-5 h-5 text-blue-500" />
                Voice chat
              </button>
            </motion.div>
          </motion.div>
        ) : (
          <AnimatePresence initial={false}>
            {messages.map((msg) => (
              <motion.div
                key={msg.id}
                initial={{ opacity: 0, y: 10, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                className={cn(
                  "flex max-w-3xl mx-auto gap-4",
                  msg.role === 'user' ? "flex-row-reverse" : "flex-row"
                )}
              >
                <div className={cn(
                  "w-8 h-8 rounded-full flex items-center justify-center shrink-0 shadow-sm",
                  msg.role === 'user' ? "bg-blue-600" : "bg-white border border-gray-100"
                )}>
                  {msg.role === 'user' ? (
                    <span className="text-xs font-medium text-white">
                      {user.displayName?.charAt(0) || 'U'}
                    </span>
                  ) : (
                    <span className="text-xs font-medium text-blue-600">E</span>
                  )}
                </div>
                <div className={cn(
                  "px-5 py-3.5 max-w-[80%]",
                  msg.role === 'user' 
                    ? "bg-blue-600 text-white rounded-[2rem] rounded-tr-sm shadow-md" 
                    : "bg-white text-gray-800 rounded-[2rem] rounded-tl-sm shadow-sm border border-gray-100"
                )}>
                  {msg.attachments && msg.attachments.length > 0 && (
                    <div className="flex flex-wrap gap-2 mb-2">
                      {msg.attachments.map((att: any, i: number) => (
                        <div key={i} className="flex items-center gap-2 bg-black/10 px-3 py-1.5 rounded-full text-xs font-medium">
                          <Paperclip className="w-3 h-3" />
                          <span className="truncate max-w-[150px]">{att.name}</span>
                        </div>
                      ))}
                    </div>
                  )}
                  <div className={cn("prose max-w-none prose-p:leading-relaxed prose-pre:border prose-pre:border-gray-200", msg.role === 'user' ? "prose-invert" : "")}>
                    <ReactMarkdown
                      remarkPlugins={[remarkGfm]}
                      components={{
                        code({node, inline, className, children, ...props}: any) {
                          const match = /language-(\w+)/.exec(className || '')
                          return !inline && match ? (
                            <SyntaxHighlighter
                              {...props}
                              children={String(children).replace(/\n$/, '')}
                              style={vscDarkPlus as any}
                              language={match[1]}
                              PreTag="div"
                            />
                          ) : (
                            <code {...props} className={className}>
                              {children}
                            </code>
                          )
                        }
                      }}
                    >
                      {msg.text}
                    </ReactMarkdown>
                  </div>
                  {msg.role === 'model' && (
                    <div className="mt-2 flex justify-end">
                      <button
                        onClick={() => playTTS(msg.text, msg.id)}
                        className="text-gray-400 hover:text-gray-600 transition-colors"
                        title="Read aloud"
                      >
                        {playingMessageId === msg.id ? <StopCircle className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                      </button>
                    </div>
                  )}
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        )}
        {loading && (
          <div className="flex max-w-3xl mx-auto gap-4">
            <div className="w-8 h-8 rounded-full bg-white border border-gray-100 shadow-sm flex items-center justify-center shrink-0">
              <span className="text-xs font-medium text-blue-600">E</span>
            </div>
            <div className="px-5 py-3.5 rounded-2xl bg-white text-gray-800 rounded-tl-sm flex items-center gap-2 shadow-sm border border-gray-100">
              {streamingMessage ? (
                <div className="prose max-w-none prose-p:leading-relaxed prose-pre:border prose-pre:border-gray-200">
                  <ReactMarkdown
                    remarkPlugins={[remarkGfm]}
                    components={{
                      code({node, inline, className, children, ...props}: any) {
                        const match = /language-(\w+)/.exec(className || '')
                        return !inline && match ? (
                          <SyntaxHighlighter
                            {...props}
                            children={String(children).replace(/\n$/, '')}
                            style={vscDarkPlus as any}
                            language={match[1]}
                            PreTag="div"
                          />
                        ) : (
                          <code {...props} className={className}>
                            {children}
                          </code>
                        )
                      }
                    }}
                  >
                    {streamingMessage}
                  </ReactMarkdown>
                  <span className="inline-block w-2 h-4 ml-1 bg-blue-600 animate-pulse align-middle"></span>
                </div>
              ) : (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-gray-500" />
                  <span className="text-sm text-gray-500">Thinking...</span>
                </>
              )}
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      <motion.div 
        initial={{ y: 20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ delay: 0.4 }}
        className="p-4 bg-transparent"
      >
        <div className="max-w-3xl mx-auto relative menu-container">
          
          {/* Attachments Preview */}
          {attachments.length > 0 && (
            <div className="flex flex-wrap gap-2 mb-3 p-2 bg-white/80 backdrop-blur-md rounded-2xl border border-gray-200 shadow-sm">
              {attachments.map((att, index) => (
                <div key={index} className="relative group bg-gray-100 rounded-xl overflow-hidden flex items-center">
                  {att.type === 'image' ? (
                    <img src={att.preview} alt="preview" className="h-14 w-14 object-cover" />
                  ) : (
                    <div className="h-14 px-3 flex items-center gap-2 text-xs text-gray-700">
                      <Paperclip className="w-4 h-4" />
                      <span className="truncate max-w-[100px]">{att.file.name}</span>
                    </div>
                  )}
                  <button
                    onClick={() => removeAttachment(index)}
                    className="absolute top-1 right-1 p-1 bg-black/50 text-white rounded-full opacity-0 group-hover:opacity-100 transition-opacity hover:bg-red-500"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          )}
          
          {micError && (
            <div className="mb-3 p-3 bg-red-50 border border-red-200 rounded-xl text-red-600 text-sm flex items-center justify-between shadow-sm">
              <span>{micError}</span>
              <button onClick={() => setMicError(null)} className="text-red-500 hover:text-red-700">
                <X className="w-4 h-4" />
              </button>
            </div>
          )}
          
          {/* Input Bar */}
          <div className="relative flex items-center gap-2 bg-white rounded-full p-2 pl-4 pr-2 shadow-[0_8px_30px_rgba(0,0,0,0.08)] max-w-3xl mx-auto border border-gray-100">
            <button 
              onClick={() => { setShowAttachMenu(!showAttachMenu); setShowActionMenu(false); setShowModelMenu(false); }}
              className="text-gray-400 hover:text-gray-600 transition-colors p-1"
              title="Attach files (Ctrl+P)"
            >
              <Plus className="w-6 h-6" />
            </button>
            
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSend();
                }
              }}
              placeholder={messages.length === 0 ? "Type your message..." : "Reply to Chat..."}
              className="flex-1 bg-transparent border-none focus:outline-none text-gray-800 placeholder:text-gray-400 text-[16px]"
            />

            {/* Right side actions */}
            <div className="flex items-center gap-1">
              {/* Settings/Action Menu Toggle */}
              <button 
                onClick={() => { setShowActionMenu(!showActionMenu); setShowAttachMenu(false); setShowModelMenu(false); setShowToneMenu(false); }}
                className="text-gray-400 hover:text-gray-600 transition-colors p-2 hidden sm:block"
                title="Settings (Ctrl+S)"
              >
                <Settings2 className="w-5 h-5" />
              </button>

              {/* Tone Selector Toggle */}
              <button 
                onClick={() => { setShowToneMenu(!showToneMenu); setShowModelMenu(false); setShowAttachMenu(false); setShowActionMenu(false); }}
                className="px-4 py-1.5 rounded-full border border-gray-200 text-sm font-medium text-gray-600 hover:bg-gray-50 transition-colors hidden sm:block"
              >
                {tone}
              </button>

              {/* Model Selector Toggle */}
              <button 
                onClick={() => { setShowModelMenu(!showModelMenu); setShowToneMenu(false); setShowAttachMenu(false); setShowActionMenu(false); }}
                className="px-4 py-1.5 rounded-full border border-gray-200 text-sm font-medium text-gray-600 hover:bg-gray-50 transition-colors hidden sm:block"
              >
                {model === 'flash-lite' ? 'Fast' : model === 'pro-thinking' ? 'Thinking' : model === 'gpt-4o-mini' ? 'GPT-4o Mini' : 'Pro'}
              </button>

              {/* Mic */}
              <button 
                onClick={toggleRecording}
                className={cn("p-2 rounded-full transition-colors", isRecording ? "text-red-500 bg-red-50 animate-pulse" : "text-gray-400 hover:text-gray-600")}
                title={isRecording ? "Stop Recording" : "Start Voice Input"}
              >
                {isRecording ? <StopCircle className="w-6 h-6" /> : <Mic className="w-6 h-6" />}
              </button>

              {/* Submit / Voice Mode */}
              <button 
                onClick={input.trim() || attachments.length > 0 ? handleSend : () => navigate('/voice')}
                className="p-2 rounded-full transition-colors flex items-center justify-center w-10 h-10 bg-blue-600 text-white hover:bg-blue-700 shadow-sm"
                title={input.trim() || attachments.length > 0 ? "Send (Enter)" : "Voice Mode"}
              >
                {input.trim() || attachments.length > 0 ? <Send className="w-5 h-5 ml-0.5" /> : <AudioLines className="w-5 h-5" />}
              </button>
            </div>
          </div>

          {/* Menus (Absolute positioned) */}
          {showAttachMenu && (
            <div className="absolute bottom-[calc(100%+12px)] left-0 mb-2 w-56 bg-white border border-gray-200 rounded-2xl shadow-xl py-2 z-50 animate-in slide-in-from-bottom-2">
              <input
                type="file"
                multiple
                accept="image/*,video/*,audio/*"
                className="hidden"
                ref={fileInputRef}
                onChange={handleFileChange}
              />
              <MenuButton icon={<Camera />} label="Camera" onClick={() => fileInputRef.current?.click()} />
              <MenuButton icon={<ImageIcon />} label="Gallery" onClick={() => fileInputRef.current?.click()} />
              <MenuButton icon={<FileText />} label="Files" onClick={() => fileInputRef.current?.click()} />
              <MenuButton icon={<Database />} label="Drive" />
              <MenuButton icon={<BookOpen />} label="Notebooks" />
            </div>
          )}

          {showActionMenu && (
            <div className="absolute bottom-[calc(100%+12px)] right-32 mb-2 w-56 bg-white border border-gray-200 rounded-2xl shadow-xl py-2 z-50 animate-in slide-in-from-bottom-2">
              <MenuButton icon={<ImageIcon />} label="Create image" onClick={() => navigate('/image')} />
              <MenuButton icon={<Video />} label="Create video" onClick={() => navigate('/video')} />
              <MenuButton icon={<Music />} label="Create music" onClick={() => navigate('/music')} badge="New" />
              <MenuButton icon={<LayoutTemplate />} label="Canvas" />
              <div className="my-1 border-t border-gray-200"></div>
              <MenuButton icon={<SearchIcon className={useSearch ? "text-blue-600" : ""} />} label="Web Search" onClick={() => { setUseSearch(!useSearch); setUseMaps(false); setShowActionMenu(false); }} badge={useSearch ? "On" : "Off"} />
              <MenuButton icon={<MapPin className={useMaps ? "text-blue-600" : ""} />} label="Google Maps" onClick={() => { setUseMaps(!useMaps); setUseSearch(false); setShowActionMenu(false); }} badge={useMaps ? "On" : "Off"} />
              <MenuButton icon={<GraduationCap />} label="Guided Learning" />
              <MenuButton icon={<Settings />} label="Settings" onClick={() => { setIsSettingsOpen(true); setShowActionMenu(false); }} />
            </div>
          )}

          {showToneMenu && (
            <div className="absolute bottom-[calc(100%+12px)] right-32 mb-2 w-64 bg-white border border-gray-200 rounded-2xl shadow-xl py-2 z-50 animate-in slide-in-from-bottom-2">
              <div className="px-4 py-2 text-xs font-bold text-gray-500 uppercase tracking-wider">Tone</div>
              <ModelOption 
                title="Professional" 
                desc="Clear, structured, and formal" 
                selected={tone === 'Professional'} 
                onClick={() => { setTone('Professional'); setShowToneMenu(false); }} 
              />
              <ModelOption 
                title="Casual" 
                desc="Friendly and conversational" 
                selected={tone === 'Casual'} 
                onClick={() => { setTone('Casual'); setShowToneMenu(false); }} 
              />
              <ModelOption 
                title="Humorous" 
                desc="Witty and playful" 
                selected={tone === 'Humorous'} 
                onClick={() => { setTone('Humorous'); setShowToneMenu(false); }} 
              />
              <ModelOption 
                title="Concise" 
                desc="Direct and to-the-point" 
                selected={tone === 'Concise'} 
                onClick={() => { setTone('Concise'); setShowToneMenu(false); }} 
              />
            </div>
          )}

          {showModelMenu && (
            <div className="absolute bottom-[calc(100%+12px)] right-16 mb-2 w-64 bg-white border border-gray-200 rounded-2xl shadow-xl py-2 z-50 animate-in slide-in-from-bottom-2">
              <div className="px-4 py-2 text-xs font-bold text-gray-500 uppercase tracking-wider">Gemini 3</div>
              <ModelOption 
                title="Fast" 
                desc="Answers quickly" 
                selected={model === 'flash-lite'} 
                onClick={() => { setModel('flash-lite'); setShowModelMenu(false); }} 
              />
              <ModelOption 
                title="Thinking" 
                desc="Solves complex problems" 
                selected={model === 'pro-thinking'} 
                onClick={() => { setModel('pro-thinking'); setShowModelMenu(false); }} 
              />
              <ModelOption 
                title="Pro" 
                desc="Advanced maths and code with 3.1 Pro" 
                selected={model === 'pro'} 
                onClick={() => { setModel('pro'); setShowModelMenu(false); }} 
              />
              <ModelOption 
                title="GPT-4o Mini" 
                desc="Fast and capable OpenAI model via Bytez" 
                selected={model === 'gpt-4o-mini'} 
                onClick={() => { setModel('gpt-4o-mini'); setShowModelMenu(false); }} 
              />
            </div>
          )}
        </div>
      </motion.div>

      {/* Floating Robot Character */}
      <motion.div 
        initial={{ y: 50, opacity: 0 }}
        animate={{ y: [0, -10, 0], opacity: 1 }}
        transition={{ 
          y: { duration: 4, repeat: Infinity, ease: "easeInOut" },
          opacity: { duration: 0.8 }
        }}
        className="absolute bottom-24 right-8 z-10 hidden md:flex flex-col items-end pointer-events-none"
      >
        <div className="bg-white px-4 py-2 rounded-2xl rounded-br-sm shadow-md border border-gray-100 mb-2 max-w-[200px]">
          <p className="text-xs text-gray-700 font-medium">Stuck on something? Let me help, get a quick assist! 👋</p>
        </div>
        <img 
          src="https://cdn3d.iconscout.com/3d/premium/thumb/robot-8620241-6843452.png" 
          alt="AI Assistant Robot" 
          className="w-28 h-28 object-contain drop-shadow-2xl"
          onError={(e) => {
            (e.target as HTMLImageElement).src = "https://cdn-icons-png.flaticon.com/512/4712/4712035.png";
          }}
        />
      </motion.div>

      <SettingsModal isOpen={isSettingsOpen} onClose={() => setIsSettingsOpen(false)} />
    </motion.div>
  );
}
