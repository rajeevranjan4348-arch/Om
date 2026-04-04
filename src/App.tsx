import { useState, useEffect } from "react";
import { Routes, Route, Navigate, useNavigate, useLocation } from "react-router";
import { onAuthStateChanged, User, signOut } from "firebase/auth";
import { auth } from "./firebase";

import LoginView from "./views/LoginView";
import ChatView from "./views/ChatView";
import VoiceChatView from "./views/VoiceChatView";
import CodeAssistantView from "./views/CodeAssistantView";
import SettingsView from "./views/SettingsView";
import AppsView from "./views/AppsView";
import MobileAssistantView from "./views/MobileAssistantView";
import AldraView from "./views/AldraView";

import { MessageSquare, Settings, Mic, Code, Grid, Smartphone, LayoutTemplate, Sparkles, LogOut, HelpCircle, BarChart2, FolderOpen, FileText, X } from 'lucide-react';

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#1C1C21]">
        <div className="w-8 h-8 border-4 border-purple-500 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  if (!user) {
    return <LoginView onLogin={() => navigate('/')} />;
  }

  const navItems = [
    { path: '/', icon: MessageSquare, label: 'AI Chat Helper' },
    { path: '/code', icon: Code, label: 'Code Assistant' },
    { path: '/voice', icon: Mic, label: 'Voice Chat' },
    { path: '/templates', icon: FileText, label: 'Templates', pro: true },
    { path: '/projects', icon: FolderOpen, label: 'My projects', pro: true },
    { path: '/statistics', icon: BarChart2, label: 'Statistics', pro: true },
    { path: '/settings', icon: Settings, label: 'Settings' },
    { path: '/faq', icon: HelpCircle, label: 'Updates & FAQ' },
  ];

  const handleLogout = async () => {
    try {
      await signOut(auth);
      navigate('/');
    } catch (error) {
      console.error("Error signing out:", error);
    }
  };

  return (
    <div className="flex h-screen bg-[#9B8BCE] p-2 sm:p-4 md:p-6 lg:p-8 overflow-hidden font-body">
      <div className="flex w-full h-full bg-[#1C1C21] rounded-3xl overflow-hidden shadow-2xl border border-white/10">
        
        {/* Left Sidebar */}
        <nav className="hidden md:flex flex-col w-64 bg-[#1C1C21] border-r border-white/5 py-6 px-4 shrink-0">
          <div className="flex items-center gap-3 px-2 mb-8 cursor-pointer" onClick={() => navigate('/')}>
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-purple-500 to-indigo-600 flex items-center justify-center text-white shadow-lg shadow-purple-500/20">
              <Sparkles className="w-5 h-5 text-white" />
            </div>
            <span className="text-white font-bold text-xl tracking-tight">Ethereal AI</span>
          </div>
          
          <div className="flex flex-col gap-1 flex-1 overflow-y-auto">
            {navItems.map((item) => {
              const isActive = location.pathname === item.path || (item.path === '/' && location.pathname.startsWith('/chat'));
              return (
                <button
                  key={item.path}
                  onClick={() => navigate(item.path)}
                  className={`flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all group relative ${
                    isActive ? 'bg-[#2A2A35] text-white' : 'text-gray-400 hover:bg-white/5 hover:text-gray-200'
                  }`}
                >
                  <item.icon className={`w-5 h-5 ${isActive ? 'text-purple-400' : 'text-gray-400 group-hover:text-gray-300'}`} />
                  <span className="text-sm font-medium">{item.label}</span>
                  {item.pro && (
                    <span className="ml-auto text-[10px] font-bold uppercase tracking-wider bg-white/10 text-gray-300 px-2 py-0.5 rounded-md">Pro</span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="mt-auto pt-4 flex flex-col gap-4">
            {/* Pro Plan Card */}
            <div className="bg-gradient-to-br from-[#2A1B54] to-[#1A1A24] rounded-2xl p-4 border border-purple-500/20 relative overflow-hidden">
              <div className="absolute top-0 right-0 w-24 h-24 bg-purple-500/20 rounded-full blur-2xl -mr-10 -mt-10 pointer-events-none"></div>
              <div className="flex items-center justify-between mb-2 relative z-10">
                <span className="text-white font-bold text-sm">Pro Plan</span>
                <button className="text-gray-400 hover:text-white transition-colors">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-gray-400 text-xs mb-4 relative z-10 leading-relaxed">
                Strengthen artificial intelligence: get plan!
              </p>
              <div className="flex items-end justify-between relative z-10">
                <span className="text-white font-bold text-lg">$10 <span className="text-gray-400 text-xs font-normal">/ mo</span></span>
                <button className="bg-white text-black text-xs font-bold px-4 py-2 rounded-lg hover:bg-gray-100 transition-colors">
                  Get PRO
                </button>
              </div>
            </div>

            <button 
              onClick={handleLogout}
              className="flex items-center gap-3 px-3 py-2 text-gray-400 hover:text-white transition-colors mt-2"
            >
              <LogOut className="w-5 h-5" />
              <span className="text-sm font-medium">Log out</span>
            </button>
          </div>
        </nav>

        {/* Main Content Area */}
        <main className="flex-1 flex flex-col relative overflow-hidden bg-[#232329]">
          <Routes>
            <Route path="/" element={<ChatView user={user} />} />
            <Route path="/chat/:chatId" element={<ChatView user={user} />} />
            <Route path="/voice" element={<VoiceChatView user={user} />} />
            <Route path="/code" element={<CodeAssistantView user={user} />} />
            <Route path="/mobile" element={<MobileAssistantView />} />
            <Route path="/aldra" element={<AldraView />} />
            <Route path="/apps" element={<AppsView user={user} />} />
            <Route path="/settings" element={<SettingsView user={user} />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>

        {/* Bottom Navigation (Mobile) */}
        <nav className="md:hidden fixed bottom-0 w-full bg-[#1C1C21] border-t border-white/10 pb-safe z-50">
          <div className="flex justify-around items-center h-16 px-2">
            {navItems.slice(0, 5).map((item) => {
              const isActive = location.pathname === item.path || (item.path === '/' && location.pathname.startsWith('/chat'));
              return (
                <button
                  key={item.path}
                  onClick={() => navigate(item.path)}
                  className={`flex flex-col items-center justify-center w-16 h-full gap-1 transition-colors ${
                    isActive ? 'text-purple-400' : 'text-gray-400 hover:text-gray-200'
                  }`}
                >
                  <item.icon className="w-5 h-5" />
                  <span className="text-[10px] font-medium truncate w-full text-center px-1">{item.label}</span>
                </button>
              );
            })}
          </div>
        </nav>
      </div>
    </div>
  );
}
