import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router';
import { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { collection, query, orderBy, onSnapshot, addDoc, serverTimestamp, doc, setDoc, getDoc, where, deleteDoc } from 'firebase/firestore';
import { GoogleGenAI, Modality } from '@google/genai';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { vscDarkPlus } from 'react-syntax-highlighter/dist/esm/styles/prism';
import { motion, AnimatePresence } from 'motion/react';
import { Send, Image as ImageIcon, Mic, MapPin, Search, Brain, Loader2, Volume2, StopCircle, Paperclip, X, Headphones, Settings, Plus, AudioLines, Settings2, FileText, Camera, Folder, Database, BookOpen, Sparkles, Video, Music, LayoutTemplate, Search as SearchIcon, GraduationCap, Check, Grid, Mail, ThumbsUp, ThumbsDown, Menu, MessageSquare, Trash2 } from 'lucide-react';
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

const knowledgeBaseDeclarations = [
  {
    name: 'query_knowledge_base',
    description: 'Query the internal knowledge base for facts.',
    parameters: {
      type: 'OBJECT',
      properties: {
        query: {
          type: 'STRING',
          description: 'The topic or question to query.'
        }
      },
      required: ['query']
    }
  }
];

const imageGenerationDeclarations = [
  {
    name: 'generate_image',
    description: 'Generate an image based on a text prompt.',
    parameters: {
      type: 'OBJECT',
      properties: {
        prompt: {
          type: 'STRING',
          description: 'The detailed description of the image to generate.'
        }
      },
      required: ['prompt']
    }
  }
];

const executeImageGeneration = async (prompt: string, uid: string) => {
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3.1-flash-image-preview',
      contents: {
        parts: [{ text: prompt }],
      },
      config: {
        imageConfig: {
          aspectRatio: '1:1',
          imageSize: '512px',
        },
      },
    });

    let imageUrl = '';
    for (const part of response.candidates?.[0]?.content?.parts || []) {
      if (part.inlineData) {
        imageUrl = `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`;
        break;
      }
    }

    if (imageUrl) {
      try {
        await addDoc(collection(db, 'generations'), {
          uid: uid,
          type: 'image',
          prompt: prompt,
          status: 'completed',
          url: imageUrl,
          createdAt: serverTimestamp(),
          metadata: { aspectRatio: '1:1', size: '512px', model: 'flash' }
        });
      } catch (e) {
        console.error("Failed to save to generations", e);
      }
      return { success: true, imageUrl };
    }
    return { success: false, error: "No image generated" };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
};

const executeKnowledgeBaseTool = async (name: string, args: any) => {
  if (name === 'query_knowledge_base') {
    const q = args.query.toLowerCase();
    const storedKb = localStorage.getItem('ai_knowledge_base');
    if (storedKb) {
      try {
        const kbFiles = JSON.parse(storedKb) as {name: string, content: string}[];
        if (kbFiles.length > 0) {
          // Simple search: check if query words are in the content
          const queryWords = q.split(' ').filter(w => w.length > 3);
          let results = [];
          for (const file of kbFiles) {
            const contentLower = file.content.toLowerCase();
            let matchScore = 0;
            for (const word of queryWords) {
              if (contentLower.includes(word)) matchScore++;
            }
            if (matchScore > 0 || queryWords.length === 0) {
              // Extract a snippet around the first match, or just return the beginning
              let snippet = file.content.substring(0, 500) + '...';
              if (queryWords.length > 0) {
                const firstMatchIdx = contentLower.indexOf(queryWords[0]);
                if (firstMatchIdx !== -1) {
                  const start = Math.max(0, firstMatchIdx - 200);
                  const end = Math.min(file.content.length, firstMatchIdx + 300);
                  snippet = (start > 0 ? '...' : '') + file.content.substring(start, end) + (end < file.content.length ? '...' : '');
                }
              }
              results.push(`From document "${file.name}":\n${snippet}`);
            }
          }
          if (results.length > 0) {
            return `Found information in knowledge base:\n\n${results.join('\n\n')}\n\n(Note: This is a snippet, the full document may contain more details.)`;
          }
        }
      } catch (e) {
        console.error("Error parsing knowledge base", e);
      }
    }
    
    // Fallback if nothing found or no KB
    if (q.includes('capital of france')) return "The capital of France is Paris.";
    if (q.includes('science') || q.includes('water')) return "Water is composed of two hydrogen atoms and one oxygen atom (H2O).";
    return "No specific facts found in the internal knowledge base for this query. Try using Google Search.";
  }
  return "Unknown tool";
};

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

  const [chatHistory, setChatHistory] = useState<any[]>([]);
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [chatToDelete, setChatToDelete] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    const q = query(
      collection(db, 'chats'),
      where('uid', '==', user.uid)
    );
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const chats = snapshot.docs
        .map(doc => ({ id: doc.id, ...doc.data() }))
        .filter((c: any) => c.uid === user.uid)
        .sort((a: any, b: any) => {
          const timeA = a.updatedAt?.toMillis() || 0;
          const timeB = b.updatedAt?.toMillis() || 0;
          return timeB - timeA;
        });
      setChatHistory(chats);
    }, (error) => {
      console.error("Error fetching chat history:", error);
    });
    return () => unsubscribe();
  }, [user]);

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

  const [feedbackComment, setFeedbackComment] = useState<{ [key: string]: string }>({});
  const [showFeedbackInput, setShowFeedbackInput] = useState<string | null>(null);

  const handleFeedback = async (messageId: string, type: 'up' | 'down') => {
    if (!chatId) return;
    try {
      await setDoc(doc(db, `chats/${chatId}/messages`, messageId), {
        feedback: type
      }, { merge: true });
      if (type === 'down') {
        setShowFeedbackInput(messageId);
      } else {
        setShowFeedbackInput(null);
      }
    } catch (error) {
      console.error("Error saving feedback:", error);
    }
  };

  const submitFeedbackComment = async (messageId: string) => {
    if (!chatId || !feedbackComment[messageId]) return;
    try {
      await setDoc(doc(db, `chats/${chatId}/messages`, messageId), {
        feedbackComment: feedbackComment[messageId]
      }, { merge: true });
      setShowFeedbackInput(null);
    } catch (error) {
      console.error("Error saving feedback comment:", error);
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

      let modelName = 'gemini-3.1-flash-preview';
      
      const verbosity = localStorage.getItem('ai_verbosity') || 'balanced';
      const aiTone = localStorage.getItem('ai_tone') || 'helpful';
      const persona = localStorage.getItem('ai_persona') || 'assistant';
      const aiName = localStorage.getItem('ai_name') || 'Jarvis';
      const expertise = localStorage.getItem('ai_expertise') || 'General Knowledge';
      const customInstructions = localStorage.getItem('ai_custom_instructions') || '';

      let systemInstruction = `You are ${aiName}, a highly intelligent, confident, and calm AI assistant. Your primary area of expertise is ${expertise}. Keep replies clear, structured, and professional. You have access to various tools (email, drive, telegram, sales data, etc.). If a user asks you to perform a multi-step task like 'Send report', you should use your tools to complete the workflow (e.g., get_sales_data -> create_pdf -> upload_to_drive -> send_notification_email -> notify_telegram). Provide complete, optimized code in a single block unless separation is required. Never expose internal logic.\n\nUse chain-of-thought reasoning for complex problems. For example, if asked a math question, explain your steps before giving the final answer.`;

      if (persona === 'expert_coder') {
        systemInstruction = `You are ${aiName}, an expert software engineer specializing in ${expertise}. Provide clean, efficient, and well-documented code. Explain your reasoning.`;
      } else if (persona === 'creative_writer') {
        systemInstruction = `You are ${aiName}, a creative writer specializing in ${expertise}. Help the user write engaging stories, poems, and creative content.`;
      } else if (persona === 'tutor') {
        systemInstruction = `You are ${aiName}, a patient tutor specializing in ${expertise}. Explain concepts clearly and step-by-step. Encourage the user and ask questions to check understanding.`;
      } else if (persona === 'jarvis') {
        systemInstruction = `You are ${aiName}, a confident, calm, and intelligent AI assistant specializing in ${expertise}. Keep replies clear, structured, and professional. Every response must start with a direct answer, followed by a brief explanation if needed, then actionable steps when applicable, and optional enhancements for improvement. Code responses must be complete, optimized, and placed in a single clean block unless separation is required, with minimal but meaningful comments.`;
      }

      if (aiTone === 'formal') {
        systemInstruction += "\n\nMaintain a formal and professional tone.";
      } else if (aiTone === 'casual') {
        systemInstruction += "\n\nSpeak naturally and conversationally, like a knowledgeable friend.";
      } else if (aiTone === 'humorous') {
        systemInstruction += "\n\nProvide accurate answers but infuse them with clever jokes, puns, and a playful tone.";
      } else if (aiTone === 'direct') {
        systemInstruction += "\n\nProvide direct, objective answers without any fluff or unnecessary pleasantries.";
      }

      if (verbosity === 'concise') {
        systemInstruction += "\n\nBe extremely concise. Max 3 sentences unless asked for more detail.";
      } else if (verbosity === 'detailed') {
        systemInstruction += "\n\nBe very detailed and thorough in your explanations.";
      }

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

      const tools: any[] = [{ functionDeclarations: [...googleToolsDeclarations, ...agentDeclarations, ...knowledgeBaseDeclarations, ...imageGenerationDeclarations] }];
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
      let generatedImages: string[] = [];
      let executedTools: any[] = [];
      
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
              if (call.name === 'generate_image') {
                setStreamingMessage(`Generating image: "${call.args.prompt}"...`);
                const imgResult = await executeImageGeneration(call.args.prompt, user.uid);
                if (imgResult.success) {
                  generatedImages.push(imgResult.imageUrl!);
                  result = "Image generated successfully. Tell the user it's displayed below.";
                } else {
                  result = `Failed to generate image: ${imgResult.error}`;
                }
              } else if (googleWorkspaceDeclarations.find(d => d.name === call.name)) {
                result = await executeWorkspaceTool(call.name, call.args, googleTokens, async (newTokens) => {
                  setGoogleTokens(newTokens);
                  await setDoc(doc(db, `users/${user.uid}/integrations`, 'google'), newTokens, { merge: true });
                });
              } else if (agentDeclarations.find(d => d.name === call.name)) {
                result = await executeAgentTool(call.name, call.args);
              } else if (knowledgeBaseDeclarations.find(d => d.name === call.name)) {
                result = await executeKnowledgeBaseTool(call.name, call.args);
              } else {
                result = await executeGoogleTool(call.name, call.args);
              }
              
              functionResponses.push({
                functionResponse: {
                  name: call.name,
                  response: result
                }
              });
              executedTools.push({
                name: call.name,
                args: call.args,
                result: result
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
        images: generatedImages,
        toolCalls: executedTools,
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
      className="w-full flex items-center justify-between px-4 py-2.5 hover:bg-white/5 transition-colors"
    >
      <div className="flex items-center gap-4">
        <div className="text-gray-400">{icon}</div>
        <span className="text-[15px] font-medium text-gray-300">{label}</span>
      </div>
      {badge && (
        <span className="bg-purple-600 text-white text-[10px] font-bold px-2 py-0.5 rounded-full">
          {badge}
        </span>
      )}
    </button>
  );

  const ModelOption = ({ title, desc, selected, onClick }: { title: string, desc: string, selected: boolean, onClick: () => void }) => (
    <button 
      onClick={onClick}
      className="w-full flex items-center justify-between px-4 py-3 hover:bg-white/5 transition-colors text-left"
    >
      <div>
        <div className="text-[15px] font-medium text-gray-200">{title}</div>
        <div className="text-xs text-gray-500">{desc}</div>
      </div>
      {selected && <Check className="w-5 h-5 text-purple-400" />}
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
    <div className="flex h-full w-full bg-[#232329] text-white">
      {/* Sidebar */}
      <AnimatePresence initial={false}>
        {isSidebarOpen && (
          <motion.div
            initial={{ width: 0, opacity: 0 }}
            animate={{ width: 260, opacity: 1 }}
            exit={{ width: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="h-full border-r border-white/5 bg-[#1C1C21] flex flex-col overflow-hidden shrink-0"
          >
            <div className="p-4 flex items-center justify-between border-b border-white/5 shrink-0">
              <h2 className="font-semibold text-gray-200 flex items-center gap-2">
                <MessageSquare className="w-5 h-5" />
                Chats
              </h2>
              <button onClick={() => navigate('/chat')} className="p-1.5 hover:bg-white/5 rounded-md text-gray-400 hover:text-white transition-colors" title="New Chat">
                <Plus className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-2 space-y-1">
              {chatHistory.map((chat) => (
                <div key={chat.id} className="group relative">
                  <button
                    onClick={() => navigate(`/chat/${chat.id}`)}
                    className={cn(
                      "w-full text-left px-3 py-2.5 rounded-lg text-sm transition-colors truncate pr-8",
                      chatId === chat.id ? "bg-[#2A2A35] text-white font-medium" : "text-gray-400 hover:bg-white/5"
                    )}
                  >
                    {chat.title || 'New Chat'}
                  </button>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setChatToDelete(chat.id);
                    }}
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-gray-500 hover:text-red-400 hover:bg-white/5 rounded-md opacity-0 group-hover:opacity-100 transition-all"
                    title="Delete Chat"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
              {chatHistory.length === 0 && (
                <div className="text-center text-gray-500 text-sm p-4">No recent chats</div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <motion.div 
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="flex flex-col flex-1 h-full bg-transparent relative overflow-hidden"
      >
        <button 
          onClick={() => setIsSidebarOpen(!isSidebarOpen)}
          className="absolute top-4 left-4 z-10 p-2 bg-[#1C1C21] border border-white/10 rounded-xl shadow-lg hover:bg-[#2A2A35] text-gray-400 hover:text-white hidden md:block transition-all"
          title="Toggle Sidebar"
        >
          <Menu className="w-5 h-5" />
        </button>

        {/* Mobile Header */}
        <motion.div 
          initial={{ y: -20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ delay: 0.1 }}
          className="lg:hidden flex items-center justify-between p-4"
        >
          <button onClick={() => setIsSidebarOpen(!isSidebarOpen)} className="w-10 h-10 rounded-xl bg-[#1C1C21] border border-white/10 shadow-lg flex items-center justify-center text-gray-400 hover:text-white hover:bg-[#2A2A35] transition-all">
            <Menu className="w-5 h-5" />
          </button>
          <div className="flex items-center gap-2 bg-[#1C1C21] border border-white/10 shadow-lg rounded-xl p-1.5">
            <button onClick={() => navigate('/profile')} className="w-8 h-8 rounded-lg bg-[#2A2A35] flex items-center justify-center overflow-hidden hover:ring-2 hover:ring-purple-500/50 transition-all">
              <img alt="User profile" className="w-full h-full object-cover" src={user.photoURL || `https://ui-avatars.com/api/?name=${user.displayName || 'User'}`} referrerPolicy="no-referrer" />
            </button>
            <button onClick={() => navigate('/chat')} className="w-8 h-8 rounded-lg flex items-center justify-center text-gray-400 hover:bg-[#2A2A35] hover:text-white transition-all">
              <Plus className="w-5 h-5" />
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
              className="w-20 h-20 rounded-3xl bg-gradient-to-br from-purple-600 to-indigo-600 flex items-center justify-center mb-4 shadow-xl shadow-purple-500/30"
            >
              <Sparkles className="w-10 h-10 text-white" />
            </motion.div>
            <motion.h1 
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.2 }}
              className="text-4xl md:text-5xl font-bold text-white tracking-tight text-center"
            >
              What can I help with?
            </motion.h1>
            <motion.div 
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.3 }}
              className="flex flex-wrap items-center justify-center gap-3"
            >
              <button onClick={() => navigate('/apps')} className="flex items-center gap-2 px-5 py-2.5 rounded-full border border-white/10 bg-white/5 hover:bg-white/10 transition-colors text-[15px] font-medium text-gray-300 backdrop-blur-sm">
                <Grid className="w-5 h-5 text-purple-400" />
                Open all Apps
              </button>
              <button onClick={() => setIsSettingsOpen(true)} className="flex items-center gap-2 px-5 py-2.5 rounded-full border border-white/10 bg-white/5 hover:bg-white/10 transition-colors text-[15px] font-medium text-gray-300 backdrop-blur-sm">
                <Mail className="w-5 h-5 text-red-400" />
                Connect Google Apps
              </button>
              <button onClick={() => navigate('/image')} className="flex items-center gap-2 px-5 py-2.5 rounded-full border border-white/10 bg-white/5 hover:bg-white/10 transition-colors text-[15px] font-medium text-gray-300 backdrop-blur-sm">
                <ImageIcon className="w-5 h-5 text-green-400" />
                Create image
              </button>
              <button onClick={() => setInput('Summarize this text: ')} className="flex items-center gap-2 px-5 py-2.5 rounded-full border border-white/10 bg-white/5 hover:bg-white/10 transition-colors text-[15px] font-medium text-gray-300 backdrop-blur-sm">
                <FileText className="w-5 h-5 text-orange-400" />
                Summarize text
              </button>
              <button onClick={() => navigate('/voice')} className="flex items-center gap-2 px-5 py-2.5 rounded-full border border-white/10 bg-white/5 hover:bg-white/10 transition-colors text-[15px] font-medium text-gray-300 backdrop-blur-sm">
                <Headphones className="w-5 h-5 text-blue-400" />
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
                  "w-8 h-8 rounded-xl flex items-center justify-center shrink-0 shadow-lg",
                  msg.role === 'user' ? "bg-gradient-to-br from-purple-500 to-purple-600" : "bg-[#2A2A35] border border-white/10"
                )}>
                  {msg.role === 'user' ? (
                    <span className="text-xs font-medium text-white">
                      {user.displayName?.charAt(0) || 'U'}
                    </span>
                  ) : (
                    <Sparkles className="w-4 h-4 text-purple-400" />
                  )}
                </div>
                <div className={cn(
                  "px-5 py-3.5 max-w-[80%]",
                  msg.role === 'user' 
                    ? "bg-gradient-to-r from-purple-600 to-purple-700 text-white rounded-2xl rounded-tr-sm shadow-lg shadow-purple-600/20" 
                    : "bg-[#1C1C21] text-gray-300 rounded-2xl rounded-tl-sm shadow-lg border border-white/10"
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
                  <div className={cn("prose max-w-none prose-p:leading-relaxed prose-pre:border prose-pre:border-white/10 prose-invert", msg.role === 'user' ? "" : "prose-p:text-gray-300")}>
                    {msg.toolCalls && msg.toolCalls.length > 0 && (
                      <div className="mb-4 flex flex-col gap-2">
                        {msg.toolCalls.map((tool: any, idx: number) => (
                          <div key={idx} className="bg-[#2A2A35] border border-white/10 rounded-xl p-3 text-sm">
                            <div className="flex items-center gap-2 text-purple-400 font-medium mb-1">
                              <Settings2 className="w-4 h-4" />
                              <span>Used tool: {tool.name}</span>
                            </div>
                            <div className="text-gray-500 font-mono text-xs overflow-x-auto">
                              {JSON.stringify(tool.args)}
                            </div>
                            {tool.result && (
                              <div className="mt-2 pt-2 border-t border-white/10 text-gray-300">
                                <span className="font-medium text-xs text-gray-500 uppercase tracking-wider mb-1 block">Result</span>
                                <div className="max-h-32 overflow-y-auto">
                                  {typeof tool.result === 'string' ? tool.result : JSON.stringify(tool.result)}
                                </div>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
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
                  {msg.images && msg.images.length > 0 && (
                    <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {msg.images.map((imgUrl: string, idx: number) => (
                        <img 
                          key={idx} 
                          src={imgUrl} 
                          alt="Generated" 
                          className="rounded-xl w-full h-auto object-cover border border-white/10 shadow-lg"
                          referrerPolicy="no-referrer"
                        />
                      ))}
                    </div>
                  )}
                  {msg.role === 'model' && (
                    <div className="mt-2 flex flex-col gap-2">
                      <div className="flex justify-end gap-2 items-center">
                        <button
                          onClick={() => handleFeedback(msg.id, 'up')}
                          className={cn("text-gray-500 hover:text-green-400 transition-colors p-1.5 rounded-lg hover:bg-green-500/10", msg.feedback === 'up' && "text-green-400 bg-green-500/10")}
                          title="Helpful"
                        >
                          <ThumbsUp className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleFeedback(msg.id, 'down')}
                          className={cn("text-gray-500 hover:text-red-400 transition-colors p-1.5 rounded-lg hover:bg-red-500/10", msg.feedback === 'down' && "text-red-400 bg-red-500/10")}
                          title="Not helpful"
                        >
                          <ThumbsDown className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => playTTS(msg.text, msg.id)}
                          className="text-gray-500 hover:text-purple-400 transition-colors p-1.5 rounded-lg hover:bg-purple-500/10"
                          title="Read aloud"
                        >
                          {playingMessageId === msg.id ? <StopCircle className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                        </button>
                      </div>
                      {showFeedbackInput === msg.id && (
                        <div className="flex items-center gap-2 mt-2">
                          <input
                            type="text"
                            placeholder="Why was this not helpful?"
                            value={feedbackComment[msg.id] || ''}
                            onChange={(e) => setFeedbackComment(prev => ({ ...prev, [msg.id]: e.target.value }))}
                            className="flex-1 bg-[#2A2A35] border border-white/10 rounded-xl px-3 py-1.5 text-sm text-white placeholder-gray-500 focus:outline-none focus:ring-1 focus:ring-purple-500"
                          />
                          <button
                            onClick={() => submitFeedbackComment(msg.id)}
                            className="px-3 py-1.5 bg-purple-600 text-white rounded-xl text-sm font-medium hover:bg-purple-700 transition-colors"
                          >
                            Submit
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        )}
        {loading && (
          <div className="flex max-w-3xl mx-auto gap-4">
            <div className="w-8 h-8 rounded-xl bg-[#2A2A35] border border-white/10 shadow-lg flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4 text-purple-400 animate-pulse" />
            </div>
            <div className="px-5 py-3.5 rounded-2xl bg-[#1C1C21] text-gray-300 rounded-tl-sm flex items-center gap-2 shadow-lg border border-white/10">
              {streamingMessage ? (
                <div className="prose max-w-none prose-p:leading-relaxed prose-pre:border prose-pre:border-white/10 prose-invert prose-p:text-gray-300">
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
                  <span className="inline-block w-2 h-4 ml-1 bg-purple-500 animate-pulse align-middle"></span>
                </div>
              ) : (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-purple-400" />
                  <span className="text-sm text-gray-400">Thinking...</span>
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
            <div className="flex flex-wrap gap-2 mb-3 p-2 bg-[#1C1C21] backdrop-blur-md rounded-2xl border border-white/10 shadow-lg">
              {attachments.map((att, index) => (
                <div key={index} className="relative group bg-[#2A2A35] rounded-xl overflow-hidden flex items-center">
                  {att.type === 'image' ? (
                    <img src={att.preview} alt="preview" className="h-14 w-14 object-cover" />
                  ) : (
                    <div className="h-14 px-3 flex items-center gap-2 text-xs text-gray-300">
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
            <div className="mb-3 p-3 bg-red-500/10 border border-red-500/30 rounded-xl text-red-400 text-sm flex items-center justify-between shadow-lg">
              <span>{micError}</span>
              <button onClick={() => setMicError(null)} className="text-red-400 hover:text-red-300">
                <X className="w-4 h-4" />
              </button>
            </div>
          )}
          
          {/* Input Bar */}
          <div className="relative flex items-center gap-2 bg-[#1C1C21] rounded-2xl p-2 pl-4 pr-2 shadow-xl max-w-3xl mx-auto border border-white/10">
            <button 
              onClick={() => { setShowAttachMenu(!showAttachMenu); setShowActionMenu(false); setShowModelMenu(false); }}
              className="text-gray-400 hover:text-white transition-colors p-1.5 rounded-xl hover:bg-white/5"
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
              className="flex-1 bg-transparent border-none focus:outline-none text-white placeholder:text-gray-500 text-[16px]"
            />

            {/* Right side actions */}
            <div className="flex items-center gap-1">
              {/* Settings/Action Menu Toggle */}
              <button 
                onClick={() => { setShowActionMenu(!showActionMenu); setShowAttachMenu(false); setShowModelMenu(false); setShowToneMenu(false); }}
                className="text-gray-400 hover:text-white transition-colors p-2 hidden sm:block rounded-xl hover:bg-white/5"
                title="Settings (Ctrl+S)"
              >
                <Settings2 className="w-5 h-5" />
              </button>

              {/* Tone Selector Toggle */}
              <button 
                onClick={() => { setShowToneMenu(!showToneMenu); setShowModelMenu(false); setShowAttachMenu(false); setShowActionMenu(false); }}
                className="px-4 py-1.5 rounded-xl border border-white/10 text-sm font-medium text-gray-400 hover:bg-white/5 hover:text-white transition-colors hidden sm:block"
              >
                {tone}
              </button>

              {/* Model Selector Toggle */}
              <button 
                onClick={() => { setShowModelMenu(!showModelMenu); setShowToneMenu(false); setShowAttachMenu(false); setShowActionMenu(false); }}
                className="px-4 py-1.5 rounded-xl border border-white/10 text-sm font-medium text-gray-400 hover:bg-white/5 hover:text-white transition-colors hidden sm:block"
              >
                {model === 'flash-lite' ? 'Fast' : model === 'pro-thinking' ? 'Thinking' : model === 'gpt-4o-mini' ? 'GPT-4o Mini' : 'Pro'}
              </button>

              {/* Mic */}
              <button 
                onClick={toggleRecording}
                className={cn("p-2 rounded-xl transition-colors", isRecording ? "text-red-400 bg-red-500/10 animate-pulse" : "text-gray-400 hover:text-white hover:bg-white/5")}
                title={isRecording ? "Stop Recording" : "Start Voice Input"}
              >
                {isRecording ? <StopCircle className="w-6 h-6" /> : <Mic className="w-6 h-6" />}
              </button>

              {/* Submit / Voice Mode */}
              <button 
                onClick={input.trim() || attachments.length > 0 ? handleSend : () => navigate('/voice')}
                className="p-2.5 rounded-xl transition-all flex items-center justify-center w-10 h-10 bg-gradient-to-r from-purple-600 to-purple-700 text-white hover:from-purple-500 hover:to-purple-600 shadow-lg shadow-purple-600/30"
                title={input.trim() || attachments.length > 0 ? "Send (Enter)" : "Voice Mode"}
              >
                {input.trim() || attachments.length > 0 ? <Send className="w-5 h-5 ml-0.5" /> : <AudioLines className="w-5 h-5" />}
              </button>
            </div>
          </div>

          {/* Menus (Absolute positioned) */}
          {showAttachMenu && (
            <div className="absolute bottom-[calc(100%+12px)] left-0 mb-2 w-56 bg-[#1C1C21] border border-white/10 rounded-2xl shadow-xl py-2 z-50 animate-in slide-in-from-bottom-2">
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
            <div className="absolute bottom-[calc(100%+12px)] right-32 mb-2 w-56 bg-[#1C1C21] border border-white/10 rounded-2xl shadow-xl py-2 z-50 animate-in slide-in-from-bottom-2">
              <MenuButton icon={<ImageIcon />} label="Create image" onClick={() => navigate('/image')} />
              <MenuButton icon={<Video />} label="Create video" onClick={() => navigate('/video')} />
              <MenuButton icon={<Music />} label="Create music" onClick={() => navigate('/music')} badge="New" />
              <MenuButton icon={<LayoutTemplate />} label="Canvas" />
              <div className="my-1 border-t border-white/10"></div>
              <MenuButton icon={<SearchIcon className={useSearch ? "text-purple-400" : ""} />} label="Web Search" onClick={() => { setUseSearch(!useSearch); setUseMaps(false); setShowActionMenu(false); }} badge={useSearch ? "On" : "Off"} />
              <MenuButton icon={<MapPin className={useMaps ? "text-purple-400" : ""} />} label="Google Maps" onClick={() => { setUseMaps(!useMaps); setUseSearch(false); setShowActionMenu(false); }} badge={useMaps ? "On" : "Off"} />
              <MenuButton icon={<GraduationCap />} label="Guided Learning" />
              <MenuButton icon={<Settings />} label="Settings" onClick={() => { setIsSettingsOpen(true); setShowActionMenu(false); }} />
            </div>
          )}

          {showToneMenu && (
            <div className="absolute bottom-[calc(100%+12px)] right-32 mb-2 w-64 bg-[#1C1C21] border border-white/10 rounded-2xl shadow-xl py-2 z-50 animate-in slide-in-from-bottom-2">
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
            <div className="absolute bottom-[calc(100%+12px)] right-16 mb-2 w-64 bg-[#1C1C21] border border-white/10 rounded-2xl shadow-xl py-2 z-50 animate-in slide-in-from-bottom-2">
              <div className="px-4 py-2 text-xs font-bold text-purple-400 uppercase tracking-wider">Gemini 3</div>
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
        <div className="bg-[#1C1C21] px-4 py-2 rounded-2xl rounded-br-sm shadow-lg border border-white/10 mb-2 max-w-[200px]">
          <p className="text-xs text-gray-300 font-medium">Stuck on something? Let me help, get a quick assist!</p>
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

      {/* Delete Confirmation Modal */}
      <AnimatePresence>
        {chatToDelete && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-[#1C1C21] border border-white/10 rounded-2xl shadow-xl max-w-sm w-full overflow-hidden"
            >
              <div className="p-6">
                <h3 className="text-lg font-semibold text-white mb-2">Delete Chat</h3>
                <p className="text-gray-400 text-sm">Are you sure you want to delete this chat? This action cannot be undone.</p>
              </div>
              <div className="bg-[#16161A] px-6 py-4 flex justify-end gap-3 border-t border-white/10">
                <button
                  onClick={() => setChatToDelete(null)}
                  className="px-4 py-2 text-sm font-medium text-gray-300 hover:bg-white/5 rounded-xl transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={async () => {
                    if (chatToDelete) {
                      try {
                        await deleteDoc(doc(db, 'chats', chatToDelete));
                        if (chatId === chatToDelete) {
                          navigate('/chat');
                        }
                      } catch (error) {
                        console.error("Error deleting chat:", error);
                      }
                      setChatToDelete(null);
                    }
                  }}
                  className="px-4 py-2 text-sm font-medium text-white bg-red-600 hover:bg-red-700 rounded-xl transition-colors"
                >
                  Delete
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </motion.div>
    </div>
  );
}
