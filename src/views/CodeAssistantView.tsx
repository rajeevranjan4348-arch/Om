import { useState, useRef, useEffect } from 'react';
import { User } from 'firebase/auth';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { Send, Mic, Paperclip, Search, Bell, LayoutGrid, Trash2, Copy, ThumbsUp, ThumbsDown, RefreshCw, ExternalLink, CheckSquare, Square, Plus } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { vscDarkPlus } from 'react-syntax-highlighter/dist/esm/styles/prism';
import { collection, query, orderBy, onSnapshot, addDoc, serverTimestamp, doc, setDoc, getDoc, where, deleteDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { useNavigate, useParams } from 'react-router';

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

export default function CodeAssistantView({ user }: { user: User }) {
  const { chatId } = useParams();
  const navigate = useNavigate();
  const [messages, setMessages] = useState<{ role: 'user' | 'model', text: string }[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const [chatHistory, setChatHistory] = useState<any[]>([]);

  useEffect(() => {
    if (!user) return;
    const q = query(
      collection(db, 'chats'),
      where('uid', '==', user.uid)
    );
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const history = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })).sort((a: any, b: any) => {
        const timeA = a.updatedAt?.toMillis() || 0;
        const timeB = b.updatedAt?.toMillis() || 0;
        return timeB - timeA;
      });
      setChatHistory(history);
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, 'chats');
    });

    return () => unsubscribe();
  }, [user]);

  useEffect(() => {
    if (!chatId) {
      setMessages([
        {
          role: 'model',
          text: `Here is the code for a simple HTML form.\n\n\`\`\`javascript\nlet cancelButton = document.getElementById("cancel-button");\nlet sendButton = document.getElementById("send-button");\n\ncancelButton.addEventListener("click", function() {\n  console.log("Cancel button clicked");\n});\n\nsendButton.addEventListener("click", function() {\n  console.log("Send button clicked");\n});\n\`\`\`\n\nNote: This is just an example of a simple HTML form. In a real-world scenario, you would also want to include proper validation and handling of the form data on the server side.`
        }
      ]);
      return;
    }

    const fetchChat = async () => {
      try {
        const chatDoc = await getDoc(doc(db, 'chats', chatId));
        if (chatDoc.exists()) {
          const data = chatDoc.data();
          if (data.uid === user.uid) {
            setMessages(data.messages || []);
          } else {
            navigate('/code');
          }
        } else {
          navigate('/code');
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.GET, `chats/${chatId}`);
      }
    };

    fetchChat();
  }, [chatId, user, navigate]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSend = async () => {
    if (!input.trim() || loading) return;

    const userText = input;
    setInput('');
    const newMessages = [...messages, { role: 'user' as const, text: userText }];
    setMessages(newMessages);
    setLoading(true);

    let currentChatId = chatId;

    try {
      if (!currentChatId) {
        const chatRef = await addDoc(collection(db, 'chats'), {
          uid: user.uid,
          title: userText.substring(0, 30) + (userText.length > 30 ? '...' : ''),
          messages: newMessages,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        });
        currentChatId = chatRef.id;
        navigate(`/code/${currentChatId}`, { replace: true });
      } else {
        await setDoc(doc(db, 'chats', currentChatId), {
          messages: newMessages,
          updatedAt: serverTimestamp()
        }, { merge: true });
      }

      const history = newMessages.slice(-10).map(m => ({
        role: m.role,
        parts: [{ text: m.text }]
      }));

      const response = await ai.models.generateContent({
        model: 'gemini-3.1-pro-preview',
        contents: history,
        config: {
          systemInstruction: "You are an expert coding assistant. Provide clear, concise code examples. Use markdown code blocks.",
          thinkingConfig: { thinkingLevel: ThinkingLevel.HIGH }
        }
      });

      const modelText = response.text || '';
      const updatedMessages = [...newMessages, { role: 'model' as const, text: modelText }];
      setMessages(updatedMessages);

      if (currentChatId) {
        await setDoc(doc(db, 'chats', currentChatId), {
          messages: updatedMessages,
          updatedAt: serverTimestamp()
        }, { merge: true });
      }

    } catch (error) {
      console.error('Error generating code:', error);
      setMessages(prev => [...prev, { role: 'model', text: 'Sorry, I encountered an error while processing your request.' }]);
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteChat = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (window.confirm('Are you sure you want to delete this chat?')) {
      try {
        await deleteDoc(doc(db, 'chats', id));
        if (chatId === id) {
          navigate('/code');
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `chats/${id}`);
      }
    }
  };

  const historyItems = [
    { id: 1, title: 'Create welcome form', desc: 'Write code (HTML, CSS and JS) for a simple...', active: true },
    { id: 2, title: 'Instructions', desc: 'How to set up a Wi-Fi wireless network?', active: false },
    { id: 3, title: 'Career', desc: 'How to organise your working day effectively?', active: false },
    { id: 4, title: 'Career', desc: 'Tips to improve productivity at work', active: false },
    { id: 5, title: 'Onboarding', desc: 'How does artificial intelligence work?', active: false },
    { id: 6, title: 'Onboarding', desc: 'What can you do?', active: false },
  ];

  return (
    <div className="flex h-full bg-[#232329] text-white font-body">
      {/* Main Content */}
      <div className="flex-1 flex flex-col relative overflow-hidden">
        {/* Header */}
        <header className="h-16 border-b border-white/5 flex items-center justify-between px-6 shrink-0">
          <h1 className="text-lg font-semibold text-gray-200">AI Chat Helper</h1>
          <div className="flex items-center gap-3">
            <div className="relative hidden sm:block">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input 
                type="text" 
                placeholder="Search" 
                className="bg-[#1C1C21] border border-white/5 rounded-lg pl-9 pr-4 py-1.5 text-sm focus:outline-none focus:border-purple-500 text-white placeholder-gray-500 w-48" 
              />
            </div>
            <button className="w-8 h-8 rounded-lg bg-[#1C1C21] border border-white/5 flex items-center justify-center text-gray-400 hover:text-white transition-colors">
              <Bell className="w-4 h-4" />
            </button>
            <button className="w-8 h-8 rounded-lg bg-[#1C1C21] border border-white/5 flex items-center justify-center text-gray-400 hover:text-white transition-colors">
              <LayoutGrid className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Chat Area */}
        <div className="flex-1 overflow-y-auto p-6 space-y-8">
          {messages.map((msg, idx) => (
            <div key={idx} className={`flex flex-col max-w-4xl mx-auto ${msg.role === 'user' ? 'items-end' : 'items-start'}`}>
              {msg.role === 'user' ? (
                <div className="bg-purple-600 text-white px-5 py-3 rounded-2xl rounded-tr-sm shadow-md max-w-[80%]">
                  <p className="whitespace-pre-wrap">{msg.text}</p>
                </div>
              ) : (
                <div className="w-full">
                  <div className="prose max-w-none prose-invert prose-p:text-gray-300 prose-p:leading-relaxed">
                    <ReactMarkdown
                      remarkPlugins={[remarkGfm]}
                      components={{
                        code({ node, inline, className, children, ...props }: any) {
                          const match = /language-(\w+)/.exec(className || '');
                          const language = match ? match[1] : '';
                          
                          if (!inline && match) {
                            return (
                              <div className="my-6 rounded-2xl overflow-hidden border border-white/10 bg-[#1C1C21] shadow-lg">
                                <div className="flex items-center justify-between px-4 py-3 border-b border-white/5 bg-[#16161A]">
                                  <div className="flex items-center gap-2">
                                    <button className="px-4 py-1.5 rounded-lg text-xs font-medium text-gray-400 hover:text-white transition-colors">HTML</button>
                                    <button className="px-4 py-1.5 rounded-lg text-xs font-medium text-gray-400 hover:text-white transition-colors">CSS</button>
                                    <button className="px-4 py-1.5 rounded-lg text-xs font-medium bg-purple-600 text-white shadow-sm">JS</button>
                                  </div>
                                  <button className="flex items-center gap-1.5 text-xs font-medium text-gray-400 hover:text-white transition-colors">
                                    <Copy className="w-3.5 h-3.5" />
                                    Copy code
                                  </button>
                                </div>
                                <div className="p-4 overflow-x-auto">
                                  <SyntaxHighlighter
                                    style={vscDarkPlus}
                                    language={language}
                                    PreTag="div"
                                    className="!bg-transparent !p-0 !m-0 text-sm"
                                    showLineNumbers={true}
                                    lineNumberStyle={{ minWidth: '2.5em', paddingRight: '1em', color: '#6b7280', textAlign: 'right' }}
                                    {...props}
                                  >
                                    {String(children).replace(/\n$/, '')}
                                  </SyntaxHighlighter>
                                </div>
                              </div>
                            );
                          }
                          return (
                            <code className="bg-white/10 px-1.5 py-0.5 rounded text-purple-300" {...props}>
                              {children}
                            </code>
                          );
                        }
                      }}
                    >
                      {msg.text}
                    </ReactMarkdown>
                  </div>
                  
                  {/* Mock Action Card (like in the image) */}
                  {idx === messages.length - 1 && !loading && (
                    <div className="mt-6 flex items-center justify-between bg-[#1C1C21] border border-white/5 rounded-xl p-4">
                      <span className="text-sm text-gray-300">I have created a project in your Codepen account</span>
                      <button className="flex items-center gap-2 px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white text-sm font-medium rounded-lg transition-colors">
                        <ExternalLink className="w-4 h-4" />
                        View
                      </button>
                    </div>
                  )}

                  {/* Feedback & Regenerate */}
                  <div className="mt-6 flex items-center justify-between">
                    <button className="flex items-center gap-2 px-6 py-2.5 bg-[#1C1C21] hover:bg-[#2A2A35] border border-white/5 text-gray-300 text-sm font-medium rounded-xl transition-colors mx-auto">
                      <RefreshCw className="w-4 h-4" />
                      Regenerate response
                    </button>
                    <div className="flex items-center gap-2">
                      <button className="p-2 text-gray-500 hover:text-gray-300 transition-colors rounded-lg hover:bg-white/5">
                        <ThumbsUp className="w-4 h-4" />
                      </button>
                      <button className="p-2 text-gray-500 hover:text-gray-300 transition-colors rounded-lg hover:bg-white/5">
                        <ThumbsDown className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          ))}
          {loading && (
            <div className="flex items-center gap-3 text-gray-400 max-w-4xl mx-auto">
              <div className="w-8 h-8 rounded-full bg-[#1C1C21] border border-white/5 flex items-center justify-center">
                <div className="w-4 h-4 border-2 border-purple-500 border-t-transparent rounded-full animate-spin"></div>
              </div>
              <span className="text-sm">Generating response...</span>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Input Area */}
        <div className="p-6 pt-0 max-w-4xl mx-auto w-full">
          <div className="bg-[#1C1C21] border border-white/10 rounded-2xl p-2 flex items-center gap-2 shadow-lg">
            <button className="p-2.5 text-gray-400 hover:text-white hover:bg-white/5 rounded-xl transition-colors">
              <Paperclip className="w-5 h-5" />
            </button>
            <button className="p-2.5 text-gray-400 hover:text-white hover:bg-white/5 rounded-xl transition-colors">
              <Mic className="w-5 h-5" />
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
              placeholder="Start typing..." 
              className="flex-1 bg-transparent border-none focus:outline-none text-white placeholder-gray-500 text-sm" 
            />
            <button 
              onClick={handleSend}
              disabled={!input.trim() || loading}
              className="p-2.5 bg-purple-600 hover:bg-purple-700 disabled:opacity-50 text-white rounded-xl transition-colors shadow-md shadow-purple-600/20"
            >
              <Send className="w-5 h-5" />
            </button>
          </div>
          <div className="text-center mt-3 text-[10px] text-gray-500">
            Free Research Preview. ChatGPT may produce inaccurate information about people, places, or facts. ChatGPT May 12 Version
          </div>
        </div>
      </div>

      {/* Right Sidebar (History) */}
      <div className="hidden lg:flex w-80 border-l border-white/5 bg-[#1C1C21] flex-col shrink-0">
        <div className="p-5 flex items-center justify-between border-b border-white/5 shrink-0">
          <h2 className="font-semibold text-gray-200">History</h2>
          <span className="text-xs font-medium text-gray-400 bg-[#2A2A35] px-2.5 py-1 rounded-md">{chatHistory.length}/50</span>
        </div>
        <div className="flex-1 overflow-y-auto p-4 space-y-2">
          {chatHistory.map((item) => {
            const isActive = chatId === item.id;
            return (
              <div 
                key={item.id}
                onClick={() => navigate(`/code/${item.id}`)}
                className={`p-4 rounded-xl cursor-pointer transition-colors border relative group ${
                  isActive 
                    ? 'bg-[#2A2A35] border-white/10' 
                    : 'bg-transparent border-transparent hover:bg-white/5'
                }`}
              >
                <div className="flex items-start gap-3">
                  <div className="mt-0.5">
                    {isActive ? (
                      <CheckSquare className="w-4 h-4 text-purple-400" />
                    ) : (
                      <Square className="w-4 h-4 text-gray-600" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className={`text-sm font-medium mb-1 truncate ${isActive ? 'text-white' : 'text-gray-300'}`}>
                      {item.title || 'New Chat'}
                    </h3>
                    <p className="text-xs text-gray-500 line-clamp-2 leading-relaxed">
                      {item.messages?.[0]?.text || 'No messages yet'}
                    </p>
                  </div>
                </div>
                <button
                  onClick={(e) => handleDeleteChat(item.id, e)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-2 text-gray-500 hover:text-red-400 opacity-0 group-hover:opacity-100 transition-opacity"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            );
          })}
        </div>
        <div className="p-4 border-t border-white/5 shrink-0">
          <button 
            onClick={() => navigate('/code')}
            className="w-full py-3 flex items-center justify-center gap-2 text-sm font-medium text-gray-400 hover:text-white border border-white/10 rounded-xl hover:bg-white/5 transition-colors"
          >
            <Plus className="w-4 h-4" />
            New Chat
          </button>
        </div>
      </div>
    </div>
  );
}
