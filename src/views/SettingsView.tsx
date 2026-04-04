import { useState, useEffect } from "react";
import { User } from "firebase/auth";
import { logOut } from "../firebase";
import {
  Menu,
  Palette,
  Brain,
  Globe,
  Bell,
  Mic,
  Shield,
  ArrowRight,
  LogOut,
  Sliders,
  User as UserIcon,
  Book,
  Trash2,
  Upload
} from "lucide-react";

export default function SettingsView({
  user,
}: {
  user: User;
}) {
  const [verbosity, setVerbosity] = useState(() => localStorage.getItem('ai_verbosity') || 'balanced');
  const [tone, setTone] = useState(() => localStorage.getItem('ai_tone') || 'helpful');
  const [persona, setPersona] = useState(() => localStorage.getItem('ai_persona') || 'assistant');
  const [aiName, setAiName] = useState(() => localStorage.getItem('ai_name') || 'Jarvis');
  const [expertise, setExpertise] = useState(() => localStorage.getItem('ai_expertise') || 'General Knowledge');
  const [customInstructions, setCustomInstructions] = useState(() => localStorage.getItem('ai_custom_instructions') || '');
  const [kbFiles, setKbFiles] = useState<{name: string, content: string}[]>(() => {
    const stored = localStorage.getItem('ai_knowledge_base');
    return stored ? JSON.parse(stored) : [];
  });

  useEffect(() => {
    localStorage.setItem('ai_verbosity', verbosity);
    localStorage.setItem('ai_tone', tone);
    localStorage.setItem('ai_persona', persona);
    localStorage.setItem('ai_name', aiName);
    localStorage.setItem('ai_expertise', expertise);
    localStorage.setItem('ai_custom_instructions', customInstructions);
    localStorage.setItem('ai_knowledge_base', JSON.stringify(kbFiles));
  }, [verbosity, tone, persona, aiName, expertise, customInstructions, kbFiles]);

  const handleLogout = async () => {
    try {
      await logOut();
    } catch (error) {
      console.error("Logout failed", error);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;

    const newFiles: {name: string, content: string}[] = [];
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      try {
        const text = await file.text();
        newFiles.push({ name: file.name, content: text });
      } catch (err) {
        console.error("Failed to read file", file.name, err);
      }
    }

    setKbFiles(prev => [...prev, ...newFiles]);
  };

  const removeKbFile = (index: number) => {
    setKbFiles(prev => prev.filter((_, i) => i !== index));
  };

  return (
    <div className="flex flex-col min-h-screen bg-[#16052a] text-[#f1dfff] font-sans overflow-y-auto">
      {/* TopAppBar */}
      <header className="w-full top-0 sticky bg-[#16052a]/80 backdrop-blur-md text-[#b6a0ff] z-50 border-b border-[#b6a0ff]/10">
        <div className="flex justify-between items-center px-6 py-4 w-full max-w-4xl mx-auto">
          <div className="flex items-center gap-4">
            <h1 className="font-bold text-[#b6a0ff] text-2xl tracking-tight">
              Settings
            </h1>
          </div>
          <div className="flex items-center gap-4">
            <button 
              onClick={handleLogout}
              className="flex items-center gap-2 bg-[#ff4757]/10 text-[#ff4757] px-4 py-2 rounded-full hover:bg-[#ff4757]/20 transition-colors text-sm font-semibold"
            >
              <LogOut className="w-4 h-4" />
              Sign Out
            </button>
            <div className="h-10 w-10 rounded-full overflow-hidden border border-[#b6a0ff]/20">
              <img
                alt="User profile"
                src={
                  user?.photoURL ||
                  "https://lh3.googleusercontent.com/aida-public/AB6AXuAKqw0EBZwOqGycVnp_mJEbW_CXPGRWYS9v8B5HHYH2JmlIc3usLqGoPsYGuffSXvJtlgMTfhQ0RPKGD_WxVALooCEFAJJPA6eL5KfYr-SCfcVQpUsOlqNpW-WOUaSrKpxyV5XMJqlHZZ9KODsKt2VhMeikkmJJkA4je3M3lRccabhZjbmO6wyYQtc4gcEGNk5b_Ywm9aZNMKQOQyWMiFBzaVHgzJjCTdSFs-6ATC7TsNv7hbQ6sJ1qGv_C5HQ272-VzsW_enbPH00"
                }
              />
            </div>
          </div>
        </div>
      </header>

      {/* Main Content Canvas */}
      <main className="flex-grow max-w-4xl mx-auto w-full px-6 py-12 mb-24">
        <div className="mb-12">
          <h2 className="font-extrabold text-4xl md:text-5xl text-[#b6a0ff] mb-4 tracking-tighter">
            System Configuration
          </h2>
          <p className="text-[#b9a2d0] text-lg max-w-2xl leading-relaxed">
            Customize your interaction with the ethereal intelligence. These
            parameters define how the AI perceives and responds to your reality.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-8">
          {/* AI Personality & Behavior Section */}
          <section className="bg-[#1c0832] rounded-[32px] p-8 transition-all hover:bg-[#240e3b] duration-300">
            <div className="flex items-center gap-4 mb-8">
              <Sliders className="w-6 h-6 text-[#00e3fd]" />
              <h3 className="font-bold text-xl tracking-tight uppercase text-[#a98fff] text-sm tracking-widest">
                AI Personality & Behavior
              </h3>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
              <div className="space-y-2">
                <label className="text-sm text-[#b9a2d0] px-1">AI Name</label>
                <input 
                  type="text"
                  value={aiName}
                  onChange={(e) => setAiName(e.target.value)}
                  placeholder="e.g., Jarvis, Athena, Bob"
                  className="w-full bg-[#2b1345] border-none text-[#f1dfff] rounded-2xl py-4 px-5 focus:ring-2 focus:ring-[#b6a0ff]/40 transition-all outline-none"
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm text-[#b9a2d0] px-1">Area of Expertise</label>
                <input 
                  type="text"
                  value={expertise}
                  onChange={(e) => setExpertise(e.target.value)}
                  placeholder="e.g., Quantum Physics, React Development"
                  className="w-full bg-[#2b1345] border-none text-[#f1dfff] rounded-2xl py-4 px-5 focus:ring-2 focus:ring-[#b6a0ff]/40 transition-all outline-none"
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm text-[#b9a2d0] px-1">Verbosity</label>
                <div className="relative">
                  <select 
                    value={verbosity}
                    onChange={(e) => setVerbosity(e.target.value)}
                    className="w-full bg-[#2b1345] border-none text-[#f1dfff] rounded-2xl py-4 px-5 appearance-none focus:ring-2 focus:ring-[#b6a0ff]/40 transition-all outline-none"
                  >
                    <option value="concise">Concise (Short & direct)</option>
                    <option value="balanced">Balanced (Default)</option>
                    <option value="detailed">Detailed (Thorough & explanatory)</option>
                  </select>
                </div>
              </div>
              
              <div className="space-y-2">
                <label className="text-sm text-[#b9a2d0] px-1">Tone</label>
                <div className="relative">
                  <select 
                    value={tone}
                    onChange={(e) => setTone(e.target.value)}
                    className="w-full bg-[#2b1345] border-none text-[#f1dfff] rounded-2xl py-4 px-5 appearance-none focus:ring-2 focus:ring-[#b6a0ff]/40 transition-all outline-none"
                  >
                    <option value="helpful">Helpful & Friendly</option>
                    <option value="formal">Formal & Professional</option>
                    <option value="casual">Casual & Conversational</option>
                    <option value="humorous">Humorous & Witty</option>
                    <option value="direct">Direct & Objective</option>
                  </select>
                </div>
              </div>
              
              <div className="space-y-2 md:col-span-2">
                <label className="text-sm text-[#b9a2d0] px-1">Persona</label>
                <div className="relative">
                  <select 
                    value={persona}
                    onChange={(e) => setPersona(e.target.value)}
                    className="w-full bg-[#2b1345] border-none text-[#f1dfff] rounded-2xl py-4 px-5 appearance-none focus:ring-2 focus:ring-[#b6a0ff]/40 transition-all outline-none"
                  >
                    <option value="assistant">General AI Assistant</option>
                    <option value="expert_coder">Expert Software Engineer</option>
                    <option value="creative_writer">Creative Writer / Storyteller</option>
                    <option value="tutor">Patient Tutor / Teacher</option>
                    <option value="jarvis">Jarvis (Confident, calm, intelligent)</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-sm text-[#b9a2d0] px-1">Custom Instructions</label>
              <textarea 
                value={customInstructions}
                onChange={(e) => setCustomInstructions(e.target.value)}
                placeholder="E.g., Always respond in Markdown. Never use emojis. Assume I am a senior developer."
                className="w-full bg-[#2b1345] border-none text-[#f1dfff] rounded-2xl py-4 px-5 focus:ring-2 focus:ring-[#b6a0ff]/40 transition-all outline-none min-h-[120px] resize-y"
              />
              <p className="text-xs text-[#b9a2d0] px-1 mt-2">
                These instructions will be appended to the AI's system prompt to guide its behavior across all chats.
              </p>
            </div>
          </section>

          {/* Knowledge Base Section */}
          <section className="bg-[#1c0832] rounded-[32px] p-8 transition-all hover:bg-[#240e3b] duration-300 mb-8">
            <div className="flex items-center gap-4 mb-8">
              <Book className="w-6 h-6 text-[#00e3fd]" />
              <h3 className="font-bold text-xl tracking-tight uppercase text-[#a98fff] text-sm tracking-widest">
                Knowledge Base
              </h3>
            </div>
            <div className="space-y-6">
              <p className="text-[#b9a2d0] text-sm">
                Upload text files (.txt, .md, .csv) to provide the AI with specific facts and context. The AI will search this knowledge base when answering queries.
              </p>
              
              <div className="flex items-center justify-center w-full">
                <label htmlFor="dropzone-file" className="flex flex-col items-center justify-center w-full h-32 border-2 border-[#b6a0ff]/20 border-dashed rounded-2xl cursor-pointer bg-[#2b1345]/50 hover:bg-[#2b1345] transition-all">
                  <div className="flex flex-col items-center justify-center pt-5 pb-6">
                    <Upload className="w-8 h-8 mb-3 text-[#b6a0ff]" />
                    <p className="mb-2 text-sm text-[#b9a2d0]"><span className="font-semibold text-[#f1dfff]">Click to upload</span> or drag and drop</p>
                    <p className="text-xs text-[#b9a2d0]/70">TXT, MD, CSV (Max 5MB total)</p>
                  </div>
                  <input id="dropzone-file" type="file" className="hidden" multiple accept=".txt,.md,.csv" onChange={handleFileUpload} />
                </label>
              </div>

              {kbFiles.length > 0 && (
                <div className="mt-6 space-y-3">
                  <h4 className="text-sm font-semibold text-[#f1dfff]">Ingested Documents ({kbFiles.length})</h4>
                  <ul className="space-y-2">
                    {kbFiles.map((file, idx) => (
                      <li key={idx} className="flex items-center justify-between p-3 bg-[#2b1345] rounded-xl border border-[#b6a0ff]/10">
                        <div className="flex items-center gap-3 overflow-hidden">
                          <Book className="w-4 h-4 text-[#b6a0ff] shrink-0" />
                          <span className="text-sm text-[#f1dfff] truncate">{file.name}</span>
                          <span className="text-xs text-[#b9a2d0] shrink-0">({Math.round(file.content.length / 1024)} KB)</span>
                        </div>
                        <button 
                          onClick={() => removeKbFile(idx)}
                          className="text-[#ff4757]/70 hover:text-[#ff4757] p-1 transition-colors"
                          title="Remove document"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </section>

          {/* Intelligence Engine Section */}
          <section className="bg-[#1c0832] rounded-[32px] p-8 transition-all hover:bg-[#240e3b] duration-300">
            <div className="flex items-center gap-4 mb-8">
              <Brain className="w-6 h-6 text-[#00e3fd]" />
              <h3 className="font-bold text-xl tracking-tight uppercase text-[#a98fff] text-sm tracking-widest">
                Intelligence Engine
              </h3>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <label className="text-sm text-[#b9a2d0] px-1">
                  AI Model Selection
                </label>
                <div className="relative">
                  <select className="w-full bg-[#2b1345] border-none text-[#f1dfff] rounded-2xl py-4 px-5 appearance-none focus:ring-2 focus:ring-[#b6a0ff]/40 transition-all outline-none">
                    <option>Gemini 3.1 Pro (Advanced Reasoning)</option>
                    <option>Gemini 3.1 Flash (High Speed)</option>
                  </select>
                </div>
              </div>
              <div className="space-y-2">
                <label className="text-sm text-[#b9a2d0] px-1">
                  Interaction Language
                </label>
                <div className="relative">
                  <select className="w-full bg-[#2b1345] border-none text-[#f1dfff] rounded-2xl py-4 px-5 appearance-none focus:ring-2 focus:ring-[#b6a0ff]/40 transition-all outline-none">
                    <option>English (Neural Optimized)</option>
                    <option>French (Ethereal Dialect)</option>
                    <option>Japanese (Zen Flow)</option>
                    <option>German (Precision Core)</option>
                  </select>
                </div>
              </div>
            </div>
          </section>

          {/* Interface Section */}
          <section className="bg-[#1c0832] rounded-[32px] p-8 transition-all hover:bg-[#240e3b] duration-300">
            <div className="flex items-center gap-4 mb-8">
              <Palette className="w-6 h-6 text-[#00e3fd]" />
              <h3 className="font-bold text-xl tracking-tight uppercase text-[#a98fff] text-sm tracking-widest">
                Interface Aesthetics
              </h3>
            </div>
            <div className="space-y-6">
              <div className="flex items-center justify-between p-4 bg-[#16052a] rounded-2xl">
                <div>
                  <p className="font-semibold text-[#f1dfff]">Dark Mode</p>
                  <p className="text-xs text-[#b9a2d0]">
                    Toggle between high-contrast obsidian and soft surface
                    tones.
                  </p>
                </div>
                <button className="relative inline-flex h-7 w-12 items-center rounded-full bg-[#00e3fd]">
                  <span className="translate-x-6 inline-block h-5 w-5 transform rounded-full bg-[#32194e] transition-transform"></span>
                </button>
              </div>
            </div>
          </section>

          {/* Asymmetric Bento-style Metadata Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div className="bg-gradient-to-br from-[#b6a0ff]/10 to-transparent p-1 rounded-[32px]">
              <div className="bg-[#1c0832] p-8 rounded-[30px] h-full">
                <p className="text-xs uppercase tracking-widest text-[#b6a0ff] mb-2">
                  Memory Allocation
                </p>
                <h4 className="font-bold text-3xl mb-4">12.4 GB</h4>
                <div className="w-full bg-[#2b1345] h-2 rounded-full mb-6">
                  <div className="bg-[#b6a0ff] h-full rounded-full w-3/4"></div>
                </div>
                <button className="w-full py-3 bg-[#2b1345] hover:bg-[#32194e] text-[#b6a0ff] font-bold rounded-xl transition-all">
                  Clear Memory Cache
                </button>
              </div>
            </div>

            <div className="bg-[#240e3b] p-8 rounded-[32px] flex flex-col justify-between">
              <div>
                <Shield className="w-10 h-10 text-[#00e3fd] mb-4" />
                <h4 className="font-bold text-2xl text-[#f1dfff] mb-2">
                  Encrypted Reality
                </h4>
                <p className="text-sm text-[#b9a2d0] leading-relaxed">
                  All neural weights and interaction logs are encrypted with
                  AES-256 quantum-resistant layers.
                </p>
              </div>
              <a
                className="text-[#00e3fd] font-bold text-sm mt-6 flex items-center gap-2 hover:gap-3 transition-all"
                href="#"
              >
                View Privacy Manifest <ArrowRight className="w-4 h-4" />
              </a>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
