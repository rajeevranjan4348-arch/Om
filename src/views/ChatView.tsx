import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router';
import { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { collection, query, orderBy, onSnapshot, addDoc, serverTimestamp, doc, setDoc, getDoc } from 'firebase/firestore';
import { GoogleGenAI, Modality } from '@google/genai';
import ReactMarkdown from 'react-markdown';
import { Send, Image as ImageIcon, Mic, MapPin, Search, Brain, Loader2, Volume2, StopCircle, Paperclip, X, Headphones, Settings, Plus, AudioLines, Settings2, FileText, Camera, Folder, Database, BookOpen, Sparkles, Video, Music, LayoutTemplate, Search as SearchIcon, GraduationCap, Check } from 'lucide-react';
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
  const [model, setModel] = useState<ModelType>('flash');
  const [tone, setTone] = useState<ToneType>('Professional');
  const [useSearch, setUseSearch] = useState(false);
  const [useMaps, setUseMaps] = useState(false);
  const [attachments, setAttachments] = useState<{ file: File, preview: string, type: string }[]>([]);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const [playingAudio, setPlayingAudio] = useState<HTMLAudioElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [shouldAutoSend, setShouldAutoSend] = useState(false);
  const recognitionRef = useRef<any>(null);
  const originalInputRef = useRef('');

  const [micError, setMicError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [googleTokens, setGoogleTokens] = useState<any>(null);

  // Menus state
  const [showAttachMenu, setShowAttachMenu] = useState(false);
  const [showActionMenu, setShowActionMenu] = useState(false);
  const [showModelMenu, setShowModelMenu] = useState(false);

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

  const toggleRecording = () => {
    setMicError(null);
    if (isRecording) {
      recognitionRef.current?.stop();
      setIsRecording(false);
      setShouldAutoSend(true);
      return;
    }

    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setMicError("Speech recognition is not supported in this browser. Please use Chrome, Edge, or Safari.");
      return;
    }

    originalInputRef.current = input;
    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = true;

    recognition.onresult = (event: any) => {
      let transcript = '';
      for (let i = 0; i < event.results.length; i++) {
        transcript += event.results[i][0].transcript;
      }
      setInput(originalInputRef.current + (originalInputRef.current ? ' ' : '') + transcript);
    };

    recognition.onerror = (event: any) => {
      console.error("Speech recognition error", event.error);
      if (event.error === 'not-allowed') {
        setMicError("Microphone access denied. Please allow microphone permissions in your browser.");
      } else {
        setMicError(`Speech recognition error: ${event.error}`);
      }
      setIsRecording(false);
    };

    recognition.onend = () => {
      setIsRecording(false);
      setShouldAutoSend(true);
    };

    try {
      recognition.start();
      recognitionRef.current = recognition;
      setIsRecording(true);
      setShouldAutoSend(false);
    } catch (err) {
      console.error("Failed to start recognition:", err);
      setMicError("Failed to start speech recognition.");
    }
  };

  const handleSend = async () => {
    if (isRecording) {
      recognitionRef.current?.stop();
      setIsRecording(false);
    }

    if ((!input.trim() && attachments.length === 0) || loading) return;

    const userText = input;
    const currentAttachments = [...attachments];
    setInput('');
    setAttachments([]);
    setLoading(true);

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

      // Prepare history for Gemini
      const history = messages.map(m => ({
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
      if (useMaps) tools.push({ googleMaps: {} });
      
      if (tools.length > 0) {
        config.tools = tools;
        config.toolConfig = { includeServerSideToolInvocations: true };
      }

      let currentContents: any[] = [...history, { role: 'user', parts: userParts }];
      let finalResponseText = '';
      
      if (model === 'gpt-4o-mini') {
        const sdk = new Bytez("0c88eae92984e856c4d3b59daf98456b");
        const bytezModel = sdk.model("openai/gpt-4o-mini");
        
        const bytezHistory = messages.map(m => ({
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
          const response = await ai.models.generateContent({
            model: modelName,
            contents: currentContents,
            config,
          });

          const functionCalls = response.functionCalls;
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
            currentContents.push(response.candidates?.[0]?.content);
            currentContents.push({ role: 'user', parts: functionResponses });
            functionCallsHandled++;
          } else {
            finalResponseText = response.text || "I couldn't generate a response.";
            
            const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks;
            if (chunks && chunks.length > 0) {
              finalResponseText += "\n\n**Sources:**\n";
              chunks.forEach((chunk: any) => {
                if (chunk.web?.uri) {
                  finalResponseText += `- [${chunk.web.title || chunk.web.uri}](${chunk.web.uri})\n`;
                }
                if (chunk.maps?.uri) {
                  finalResponseText += `- [Google Maps](${chunk.maps.uri})\n`;
                }
              });
            }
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
    }
  };

  const playTTS = async (text: string) => {
    if (playingAudio) {
      playingAudio.pause();
      setPlayingAudio(null);
      return;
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
        audio.onended = () => setPlayingAudio(null);
        audio.play();
        setPlayingAudio(audio);
      }
    } catch (error) {
      console.error("TTS Error:", error);
    }
  };

  const MenuButton = ({ icon, label, onClick, badge }: { icon: React.ReactNode, label: string, onClick?: () => void, badge?: string }) => (
    <button 
      onClick={onClick}
      className="w-full flex items-center justify-between px-4 py-3 hover:bg-surface-variant transition-colors text-on-surface"
    >
      <div className="flex items-center gap-4">
        <div className="text-on-surface-variant">{icon}</div>
        <span className="text-[15px] font-medium">{label}</span>
      </div>
      {badge && (
        <span className="bg-primary text-on-primary text-[10px] font-bold px-2 py-0.5 rounded-full">
          {badge}
        </span>
      )}
    </button>
  );

  const ModelOption = ({ title, desc, selected, onClick }: { title: string, desc: string, selected: boolean, onClick: () => void }) => (
    <button 
      onClick={onClick}
      className="w-full flex items-center justify-between px-4 py-3 hover:bg-surface-variant transition-colors text-left"
    >
      <div>
        <div className="text-[15px] font-medium text-on-surface">{title}</div>
        <div className="text-xs text-on-surface-variant">{desc}</div>
      </div>
      {selected && <Check className="w-5 h-5 text-primary" />}
    </button>
  );

  return (
    <div className="flex flex-col h-full bg-background">
      {/* Mobile Header */}
      <div className="lg:hidden flex items-center justify-between p-4">
        <button className="w-10 h-10 rounded-full bg-surface-container-high flex items-center justify-center text-on-surface hover:bg-surface-variant transition-colors border border-outline-variant/20">
          <span className="material-symbols-outlined text-[20px]">menu</span>
        </button>
        <div className="flex items-center gap-2 bg-surface-container-high rounded-full p-1 border border-outline-variant/20">
          <button onClick={() => navigate('/profile')} className="w-8 h-8 rounded-full bg-surface-container-highest flex items-center justify-center overflow-hidden hover:ring-2 hover:ring-primary/50 transition-all">
            <img alt="User profile" className="w-full h-full object-cover" src={user.photoURL || `https://ui-avatars.com/api/?name=${user.displayName || 'User'}`} referrerPolicy="no-referrer" />
          </button>
          <button onClick={() => navigate('/chat')} className="w-8 h-8 rounded-full flex items-center justify-center text-on-surface hover:bg-surface-variant transition-colors">
            <span className="material-symbols-outlined text-[18px]">add_comment</span>
          </button>
        </div>
      </div>
      
      <div className="flex-1 overflow-y-auto p-6 space-y-6">
        {messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full space-y-6 animate-in fade-in duration-500 pb-20">
            <h1 className="text-4xl md:text-5xl font-bold text-on-surface tracking-tight text-center">What can I help with?</h1>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button onClick={() => navigate('/image')} className="flex items-center gap-2 px-5 py-2.5 rounded-full border border-outline-variant/30 bg-transparent hover:bg-surface-variant transition-colors text-[15px] font-medium text-on-surface">
                <ImageIcon className="w-5 h-5 text-green-500" />
                Create image
              </button>
              <button onClick={() => setInput('Summarize this text: ')} className="flex items-center gap-2 px-5 py-2.5 rounded-full border border-outline-variant/30 bg-transparent hover:bg-surface-variant transition-colors text-[15px] font-medium text-on-surface">
                <FileText className="w-5 h-5 text-orange-400" />
                Summarize text
              </button>
              <button className="px-5 py-2.5 rounded-full border border-outline-variant/30 bg-transparent hover:bg-surface-variant transition-colors text-[15px] font-medium text-on-surface">
                More
              </button>
            </div>
          </div>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className={cn(
                "flex max-w-3xl mx-auto gap-4",
                msg.role === 'user' ? "flex-row-reverse" : "flex-row"
              )}
            >
              <div className={cn(
                "w-8 h-8 rounded-full flex items-center justify-center shrink-0",
                msg.role === 'user' ? "bg-primary" : "bg-surface-container-high"
              )}>
                {msg.role === 'user' ? (
                  <span className="text-xs font-medium text-on-primary">
                    {user.displayName?.charAt(0) || 'U'}
                  </span>
                ) : (
                  <span className="text-xs font-medium text-on-surface">E</span>
                )}
              </div>
              <div className={cn(
                "px-4 py-3 rounded-2xl max-w-[80%]",
                msg.role === 'user' 
                  ? "bg-primary text-on-primary rounded-tr-sm" 
                  : "bg-surface-container-high text-on-surface rounded-tl-sm"
              )}>
                {msg.attachments && msg.attachments.length > 0 && (
                  <div className="flex flex-wrap gap-2 mb-2">
                    {msg.attachments.map((att: any, i: number) => (
                      <div key={i} className="flex items-center gap-2 bg-black/20 px-2 py-1 rounded-md text-xs">
                        <Paperclip className="w-3 h-3" />
                        <span className="truncate max-w-[150px]">{att.name}</span>
                      </div>
                    ))}
                  </div>
                )}
                <div className="prose prose-invert max-w-none prose-p:leading-relaxed prose-pre:bg-surface-container prose-pre:border prose-pre:border-outline-variant/20">
                  <ReactMarkdown>{msg.text}</ReactMarkdown>
                </div>
                {msg.role === 'model' && (
                  <div className="mt-2 flex justify-end">
                    <button
                      onClick={() => playTTS(msg.text)}
                      className="text-on-surface-variant hover:text-on-surface transition-colors"
                      title="Read aloud"
                    >
                      {playingAudio ? <StopCircle className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))
        )}
        {loading && (
          <div className="flex max-w-3xl mx-auto gap-4">
            <div className="w-8 h-8 rounded-full bg-surface-container-high flex items-center justify-center shrink-0">
              <span className="text-xs font-medium text-on-surface">E</span>
            </div>
            <div className="px-4 py-3 rounded-2xl bg-surface-container-high text-on-surface rounded-tl-sm flex items-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-on-surface-variant" />
              <span className="text-sm text-on-surface-variant">Thinking...</span>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      <div className="p-4 bg-background">
        <div className="max-w-3xl mx-auto relative menu-container">
          
          {/* Attachments Preview */}
          {attachments.length > 0 && (
            <div className="flex flex-wrap gap-2 mb-3 p-2 bg-surface-container-high rounded-2xl border border-outline-variant/20">
              {attachments.map((att, index) => (
                <div key={index} className="relative group bg-surface-container rounded-xl overflow-hidden flex items-center">
                  {att.type === 'image' ? (
                    <img src={att.preview} alt="preview" className="h-14 w-14 object-cover" />
                  ) : (
                    <div className="h-14 px-3 flex items-center gap-2 text-xs text-on-surface">
                      <Paperclip className="w-4 h-4" />
                      <span className="truncate max-w-[100px]">{att.file.name}</span>
                    </div>
                  )}
                  <button
                    onClick={() => removeAttachment(index)}
                    className="absolute top-1 right-1 p-1 bg-black/50 text-white rounded-full opacity-0 group-hover:opacity-100 transition-opacity hover:bg-error"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          )}
          
          {micError && (
            <div className="mb-3 p-3 bg-error/10 border border-error/20 rounded-xl text-error text-sm flex items-center justify-between">
              <span>{micError}</span>
              <button onClick={() => setMicError(null)} className="text-error hover:text-error/80">
                <X className="w-4 h-4" />
              </button>
            </div>
          )}
          
          {/* Input Bar */}
          <div className="relative flex items-center gap-2 bg-[#2f2f2f] rounded-full p-2 pl-4 pr-2 shadow-lg max-w-3xl mx-auto">
            <button 
              onClick={() => { setShowAttachMenu(!showAttachMenu); setShowActionMenu(false); setShowModelMenu(false); }}
              className="text-on-surface-variant hover:text-on-surface transition-colors p-1"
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
              placeholder={messages.length === 0 ? "Ask Ethereal AI" : "Reply to Chat..."}
              className="flex-1 bg-transparent border-none focus:outline-none text-on-surface placeholder:text-on-surface-variant/60 text-[17px]"
            />

            {/* Right side actions */}
            <div className="flex items-center gap-1">
              {/* Settings/Action Menu Toggle */}
              <button 
                onClick={() => { setShowActionMenu(!showActionMenu); setShowAttachMenu(false); setShowModelMenu(false); }}
                className="text-on-surface-variant hover:text-on-surface transition-colors p-2 hidden sm:block"
                title="Settings (Ctrl+S)"
              >
                <Settings2 className="w-5 h-5" />
              </button>

              {/* Model Selector Toggle */}
              <button 
                onClick={() => { setShowModelMenu(!showModelMenu); setShowAttachMenu(false); setShowActionMenu(false); }}
                className="px-4 py-1.5 rounded-full border border-outline-variant/30 text-sm font-medium text-on-surface hover:bg-surface-variant transition-colors hidden sm:block"
              >
                {model === 'flash-lite' ? 'Fast' : model === 'pro-thinking' ? 'Thinking' : model === 'gpt-4o-mini' ? 'GPT-4o Mini' : 'Pro'}
              </button>

              {/* Mic */}
              <button 
                onClick={toggleRecording}
                className={cn("p-2 rounded-full transition-colors", isRecording ? "text-error bg-error/10" : "text-on-surface-variant hover:text-on-surface")}
              >
                <Mic className="w-6 h-6" />
              </button>

              {/* Submit / Voice Mode */}
              <button 
                onClick={input.trim() || attachments.length > 0 ? handleSend : () => navigate('/voice')}
                className="p-2 rounded-full transition-colors flex items-center justify-center w-10 h-10 bg-[#2b80ff] text-white hover:bg-[#2b80ff]/90 shadow-sm"
                title={input.trim() || attachments.length > 0 ? "Send (Enter)" : "Voice Mode"}
              >
                {input.trim() || attachments.length > 0 ? <Send className="w-5 h-5 ml-0.5" /> : <AudioLines className="w-5 h-5" />}
              </button>
            </div>
          </div>

          {/* Menus (Absolute positioned) */}
          {showAttachMenu && (
            <div className="absolute bottom-[calc(100%+12px)] left-0 mb-2 w-56 bg-surface-container-high border border-outline-variant/20 rounded-2xl shadow-xl py-2 z-50 animate-in slide-in-from-bottom-2">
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
            <div className="absolute bottom-[calc(100%+12px)] right-32 mb-2 w-56 bg-surface-container-high border border-outline-variant/20 rounded-2xl shadow-xl py-2 z-50 animate-in slide-in-from-bottom-2">
              <MenuButton icon={<ImageIcon />} label="Create image" onClick={() => navigate('/image')} />
              <MenuButton icon={<Video />} label="Create video" onClick={() => navigate('/video')} />
              <MenuButton icon={<Music />} label="Create music" onClick={() => navigate('/music')} badge="New" />
              <MenuButton icon={<LayoutTemplate />} label="Canvas" />
              <div className="my-1 border-t border-outline-variant/10"></div>
              <MenuButton icon={<SearchIcon className={useSearch ? "text-primary" : ""} />} label="Web Search" onClick={() => { setUseSearch(!useSearch); setShowActionMenu(false); }} badge={useSearch ? "On" : "Off"} />
              <MenuButton icon={<GraduationCap />} label="Guided Learning" />
              <MenuButton icon={<Settings />} label="Settings" onClick={() => { setIsSettingsOpen(true); setShowActionMenu(false); }} />
            </div>
          )}

          {showModelMenu && (
            <div className="absolute bottom-[calc(100%+12px)] right-16 mb-2 w-64 bg-surface-container-high border border-outline-variant/20 rounded-2xl shadow-xl py-2 z-50 animate-in slide-in-from-bottom-2">
              <div className="px-4 py-2 text-xs font-bold text-on-surface-variant uppercase tracking-wider">Gemini 3</div>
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
      </div>
      <SettingsModal isOpen={isSettingsOpen} onClose={() => setIsSettingsOpen(false)} />
    </div>
  );
}
