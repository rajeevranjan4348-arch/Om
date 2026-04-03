import { useState, useRef, useEffect } from 'react';
import { User } from 'firebase/auth';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import Editor from '@monaco-editor/react';
import { Send, Play, Code, Loader2, Save, Download } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { vscDarkPlus } from 'react-syntax-highlighter/dist/esm/styles/prism';

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

export default function CodeAssistantView({ user }: { user: User }) {
  const [messages, setMessages] = useState<{ role: 'user' | 'model', text: string }[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [code, setCode] = useState('// Welcome to Ethereal Code Assistant\n// Ask me to write some code or paste your own here.\n');
  const [language, setLanguage] = useState('typescript');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSend = async () => {
    if (!input.trim() || loading) return;

    const userText = input;
    setInput('');
    setMessages(prev => [...prev, { role: 'user', text: userText }]);
    setLoading(true);

    try {
      const systemInstruction = `You are an expert coding assistant. You help the user write, refactor, and debug code.
The user's current code in the editor is:
\`\`\`${language}
${code}
\`\`\`
If the user asks you to write or modify code, provide the complete updated code block in your response.`;

      const history = messages.map(m => ({
        role: m.role,
        parts: [{ text: m.text }]
      }));

      const response = await ai.models.generateContent({
        model: 'gemini-3.1-pro-preview',
        contents: [...history, { role: 'user', parts: [{ text: userText }] }],
        config: {
          systemInstruction,
          thinkingConfig: { thinkingLevel: ThinkingLevel.HIGH }
        }
      });

      const responseText = response.text || '';
      setMessages(prev => [...prev, { role: 'model', text: responseText }]);

      // Extract code block if present
      const codeBlockRegex = /```(\w+)?\n([\s\S]*?)```/;
      const match = responseText.match(codeBlockRegex);
      if (match) {
        const lang = match[1] || 'typescript';
        const newCode = match[2];
        setCode(newCode);
        if (['javascript', 'typescript', 'python', 'html', 'css', 'json'].includes(lang)) {
          setLanguage(lang);
        }
      }

    } catch (error) {
      console.error('Error generating code:', error);
      setMessages(prev => [...prev, { role: 'model', text: 'Sorry, I encountered an error while processing your request.' }]);
    } finally {
      setLoading(false);
    }
  };

  const handleDownload = () => {
    const blob = new Blob([code], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `code.${language === 'typescript' ? 'ts' : language === 'javascript' ? 'js' : language === 'python' ? 'py' : 'txt'}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex h-full bg-transparent text-gray-800">
      {/* Left Pane: Chat */}
      <div className="w-1/3 flex flex-col border-r border-gray-200 bg-white/50 backdrop-blur-sm">
        <div className="p-4 border-b border-gray-200 bg-white/80 flex items-center gap-2">
          <Code className="w-5 h-5 text-blue-500" />
          <h2 className="font-headline font-bold text-lg text-gray-800">AI Studio</h2>
        </div>
        
        <div className="flex-1 overflow-y-auto p-4 space-y-6">
          {messages.length === 0 && (
            <div className="text-center text-gray-500 mt-10">
              <p>Describe what you want to build or paste your code in the editor.</p>
            </div>
          )}
          {messages.map((msg, idx) => (
            <div key={idx} className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}>
              <div className={`max-w-[90%] rounded-2xl p-4 shadow-sm ${msg.role === 'user' ? 'bg-blue-600 text-white rounded-tr-sm' : 'bg-white text-gray-800 border border-gray-100 rounded-tl-sm'}`}>
                {msg.role === 'user' ? (
                  <p className="whitespace-pre-wrap">{msg.text}</p>
                ) : (
                  <div className="prose max-w-none prose-sm">
                    <ReactMarkdown
                      remarkPlugins={[remarkGfm]}
                      components={{
                        code({ node, inline, className, children, ...props }: any) {
                          const match = /language-(\w+)/.exec(className || '');
                          return !inline && match ? (
                            <SyntaxHighlighter
                              style={vscDarkPlus}
                              language={match[1]}
                              PreTag="div"
                              className="rounded-md !bg-[#1e1e1e] !mt-2 !mb-2 text-xs"
                              {...props}
                            >
                              {String(children).replace(/\n$/, '')}
                            </SyntaxHighlighter>
                          ) : (
                            <code className="bg-gray-100 px-1 py-0.5 rounded text-blue-600" {...props}>
                              {children}
                            </code>
                          );
                        }
                      }}
                    >
                      {msg.text}
                    </ReactMarkdown>
                  </div>
                )}
              </div>
            </div>
          ))}
          {loading && (
            <div className="flex items-center gap-2 text-gray-500">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span className="text-sm">Thinking...</span>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        <div className="p-4 border-t border-gray-200 bg-white/80">
          <div className="relative flex items-center">
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSend();
                }
              }}
              placeholder="Ask the coding assistant..."
              className="w-full bg-white border border-gray-200 rounded-xl pl-4 pr-12 py-3 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 resize-none h-14 shadow-sm text-gray-800"
            />
            <button
              onClick={handleSend}
              disabled={!input.trim() || loading}
              className="absolute right-2 p-2 text-blue-500 hover:bg-blue-50 rounded-lg disabled:opacity-50 transition-colors"
            >
              <Send className="w-5 h-5" />
            </button>
          </div>
        </div>
      </div>

      {/* Right Pane: Editor */}
      <div className="w-2/3 flex flex-col bg-[#1e1e1e]">
        <div className="h-12 border-b border-[#333] flex items-center justify-between px-4 bg-[#252526] text-[#cccccc]">
          <div className="flex items-center gap-4">
            <select 
              value={language} 
              onChange={(e) => setLanguage(e.target.value)}
              className="bg-transparent border-none focus:outline-none text-sm cursor-pointer"
            >
              <option value="typescript">TypeScript</option>
              <option value="javascript">JavaScript</option>
              <option value="python">Python</option>
              <option value="html">HTML</option>
              <option value="css">CSS</option>
              <option value="json">JSON</option>
            </select>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={handleDownload} className="p-1.5 hover:bg-[#333] rounded flex items-center gap-1 text-xs transition-colors">
              <Download className="w-4 h-4" /> Download
            </button>
          </div>
        </div>
        <div className="flex-1">
          <Editor
            height="100%"
            language={language}
            theme="vs-dark"
            value={code}
            onChange={(val) => setCode(val || '')}
            options={{
              minimap: { enabled: false },
              fontSize: 14,
              wordWrap: 'on',
              padding: { top: 16 },
              scrollBeyondLastLine: false,
            }}
          />
        </div>
      </div>
    </div>
  );
}
