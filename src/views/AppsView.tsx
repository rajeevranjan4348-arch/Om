import { useState, useEffect } from 'react';
import { User } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { 
  Mail, MessageCircle, Hash, HardDrive, FileText, Table, Calendar, 
  Globe, Workflow, CreditCard, ShoppingCart, Github, Database, 
  Mic, Image as ImageIcon, BarChart, Lock, Terminal, CheckCircle2,
  AlertCircle
} from 'lucide-react';
import { cn } from '../lib/utils';
import SettingsModal from '../components/SettingsModal';

const CATEGORIES = [
  { id: 'all', label: 'All Apps' },
  { id: 'communication', label: 'Communication' },
  { id: 'productivity', label: 'Productivity' },
  { id: 'automation', label: 'Automation' },
  { id: 'commerce', label: 'Commerce' },
  { id: 'dev', label: 'Developer & System' },
];

const BASE_APPS = [
  { id: 'gmail', name: 'Gmail', icon: Mail, category: 'communication', color: 'text-red-500', bg: 'bg-red-500/10', desc: 'Send, read, filter, and auto-reply to emails.' },
  { id: 'outlook', name: 'Outlook', icon: Mail, category: 'communication', color: 'text-blue-500', bg: 'bg-blue-500/10', desc: 'Manage emails, calendar sync, and meeting invites.' },
  { id: 'telegram', name: 'Telegram', icon: MessageCircle, category: 'communication', color: 'text-sky-500', bg: 'bg-sky-500/10', desc: 'Send messages, alerts, and create bot interfaces.' },
  { id: 'whatsapp', name: 'WhatsApp', icon: MessageCircle, category: 'communication', color: 'text-green-500', bg: 'bg-green-500/10', desc: 'Broadcast messages, auto-replies, and customer chat.' },
  { id: 'slack', name: 'Slack / Discord', icon: Hash, category: 'communication', color: 'text-purple-500', bg: 'bg-purple-500/10', desc: 'Read team chats, send channel messages, trigger workflows.' },
  
  { id: 'drive', name: 'Google Drive', icon: HardDrive, category: 'productivity', color: 'text-yellow-500', bg: 'bg-yellow-500/10', desc: 'Upload, download, search, and organize files.' },
  { id: 'docs', name: 'Google Docs', icon: FileText, category: 'productivity', color: 'text-blue-400', bg: 'bg-blue-400/10', desc: 'Create, edit, auto-generate, and summarize documents.' },
  { id: 'sheets', name: 'Google Sheets', icon: Table, category: 'productivity', color: 'text-green-600', bg: 'bg-green-600/10', desc: 'Add data, perform calculations, and generate reports.' },
  { id: 'calendar', name: 'Google Calendar', icon: Calendar, category: 'productivity', color: 'text-blue-600', bg: 'bg-blue-600/10', desc: 'Create events, set reminders, and check availability.' },
  { id: 'notion', name: 'Notion / Airtable', icon: FileText, category: 'productivity', color: 'text-stone-500', bg: 'bg-stone-500/10', desc: 'Store structured data, update databases, manage tasks.' },
  
  { id: 'browser', name: 'Browser Automation', icon: Globe, category: 'automation', color: 'text-indigo-500', bg: 'bg-indigo-500/10', desc: 'Open websites, fill forms, click buttons, scrape data.' },
  { id: 'search', name: 'Search (Google/Bing)', icon: Globe, category: 'automation', color: 'text-blue-500', bg: 'bg-blue-500/10', desc: 'Get latest info, research topics, summarize results.' },
  { id: 'n8n', name: 'n8n / Zapier / Make', icon: Workflow, category: 'automation', color: 'text-orange-500', bg: 'bg-orange-500/10', desc: 'Create workflows, trigger actions, schedule tasks.' },
  
  { id: 'stripe', name: 'Stripe / PayPal', icon: CreditCard, category: 'commerce', color: 'text-indigo-600', bg: 'bg-indigo-600/10', desc: 'Accept payments, track transactions, generate invoices.' },
  { id: 'shopify', name: 'Shopify / Woo', icon: ShoppingCart, category: 'commerce', color: 'text-emerald-500', bg: 'bg-emerald-500/10', desc: 'Manage orders, update products, track customers.' },
  
  { id: 'github', name: 'GitHub / GitLab', icon: Github, category: 'dev', color: 'text-gray-800', bg: 'bg-gray-100', desc: 'Push code, read repos, create issues, auto deploy.' },
  { id: 'nanobot', name: 'Nanobot MCP', icon: Terminal, category: 'dev', color: 'text-emerald-500', bg: 'bg-emerald-500/10', desc: 'Connect to custom MCP servers and agents.' },
  { id: 'nanoclaw', name: 'NanoClaw', icon: Terminal, category: 'dev', color: 'text-blue-500', bg: 'bg-blue-500/10', desc: 'Run agents securely in their own containers.' },
  { id: 'database', name: 'Database (Firebase)', icon: Database, category: 'dev', color: 'text-amber-500', bg: 'bg-amber-500/10', desc: 'Store user data, save chat history, manage backend.' },
  { id: 'voice', name: 'Voice (Speech AI)', icon: Mic, category: 'dev', color: 'text-rose-500', bg: 'bg-rose-500/10', desc: 'Convert speech to text, text to voice, assistant control.' },
  { id: 'images', name: 'Images / Files', icon: ImageIcon, category: 'dev', color: 'text-fuchsia-500', bg: 'bg-fuchsia-500/10', desc: 'Generate images, OCR, edit, compress files.' },
  { id: 'analytics', name: 'Analytics', icon: BarChart, category: 'dev', color: 'text-cyan-500', bg: 'bg-cyan-500/10', desc: 'Track users, monitor events, generate reports.' },
  { id: 'auth', name: 'Authentication', icon: Lock, category: 'dev', color: 'text-slate-500', bg: 'bg-slate-500/10', desc: 'User login/signup, secure access, API auth.' },
  { id: 'system', name: 'System Control', icon: Terminal, category: 'dev', color: 'text-zinc-500', bg: 'bg-zinc-500/10', desc: 'Run commands, control smart devices, automate tasks.' },
];

export default function AppsView({ user }: { user: User }) {
  const [activeCategory, setActiveCategory] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  
  const [googleConnected, setGoogleConnected] = useState(false);
  const [githubConnected, setGithubConnected] = useState(false);
  const [nanobotConnected, setNanobotConnected] = useState(false);
  const [nanoclawConnected, setNanoclawConnected] = useState(false);

  useEffect(() => {
    const checkConnections = async () => {
      // Check Google
      if (user) {
        const docRef = doc(db, `users/${user.uid}/integrations`, 'google');
        const snap = await getDoc(docRef);
        if (snap.exists() && snap.data().refresh_token) {
          setGoogleConnected(true);
        } else {
          setGoogleConnected(false);
        }
      }
      
      // Check Github
      setGithubConnected(!!sessionStorage.getItem('github_token'));
      
      // Check Nanobot
      setNanobotConnected(!!localStorage.getItem('nanobot_url'));

      // Check NanoClaw
      setNanoclawConnected(!!localStorage.getItem('nanoclaw_url'));
    };
    
    checkConnections();
    
    // Listen for messages that might indicate a new connection
    const handleMessage = (event: MessageEvent) => {
      if (event.data?.type === 'OAUTH_AUTH_SUCCESS') {
        checkConnections();
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [user, isSettingsOpen]); // Re-check when settings modal closes

  const apps = BASE_APPS.map(app => {
    let connected = false;
    if (['gmail', 'drive', 'docs', 'sheets', 'calendar'].includes(app.id)) {
      connected = googleConnected;
    } else if (app.id === 'github') {
      connected = githubConnected;
    } else if (app.id === 'nanobot') {
      connected = nanobotConnected;
    } else if (app.id === 'nanoclaw') {
      connected = nanoclawConnected;
    } else if (['database', 'voice', 'images', 'auth', 'browser', 'search'].includes(app.id)) {
      // These are built-in/always available in this demo
      connected = true;
    }
    return { ...app, connected };
  });

  const filteredApps = apps.filter(app => {
    const matchesCategory = activeCategory === 'all' || app.category === activeCategory;
    const matchesSearch = app.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          app.desc.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  const handleConnect = (appId: string) => {
    setIsSettingsOpen(true);
  };

  const handleConnectGoogle = async () => {
    if (!user) {
      alert("Please sign in first.");
      return;
    }
    try {
      const res = await fetch(`/api/auth/google/url?uid=${user.uid}`);
      if (!res.ok) throw new Error("Failed to get auth URL");
      const data = await res.json();
      
      const authWindow = window.open(data.url, 'oauth_popup', 'width=600,height=700');
      if (!authWindow) {
        alert('Please allow popups for this site to connect your account.');
      }
    } catch (error) {
      console.error('Error connecting apps:', error);
      alert('Failed to connect Google Apps.');
    }
  };

  return (
    <div className="flex-1 flex flex-col h-full bg-transparent overflow-hidden">
      <div className="p-8 border-b border-gray-200 bg-white/50 backdrop-blur-sm sticky top-0 z-10">
        <div className="max-w-6xl mx-auto">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-8">
            <div>
              <h1 className="text-3xl font-bold text-gray-800 tracking-tight mb-2">App Integrations</h1>
              <p className="text-gray-500">Connect your favorite tools to supercharge your AI agent's capabilities.</p>
            </div>
            <div className="flex flex-col sm:flex-row items-center gap-4 w-full md:w-auto">
              {!googleConnected && (
                <button
                  onClick={handleConnectGoogle}
                  className="w-full sm:w-auto px-6 py-2.5 bg-blue-600 text-white rounded-full text-sm font-bold hover:shadow-lg hover:shadow-blue-500/25 active:scale-[0.98] transition-all flex items-center justify-center gap-2 whitespace-nowrap"
                >
                  <Mail className="w-4 h-4" />
                  Connect Google Apps
                </button>
              )}
              <div className="relative w-full sm:w-72">
                <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-gray-400">search</span>
                <input
                  type="text"
                  placeholder="Search apps..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full bg-gray-50 border border-gray-200 rounded-full py-2.5 pl-10 pr-4 text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-500/50 transition-all"
                />
              </div>
            </div>
          </div>

          <div className="flex overflow-x-auto hide-scrollbar gap-2 pb-2">
            {CATEGORIES.map(cat => (
              <button
                key={cat.id}
                onClick={() => setActiveCategory(cat.id)}
                className={cn(
                  "px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap transition-all",
                  activeCategory === cat.id 
                    ? "bg-blue-600 text-white shadow-md" 
                    : "bg-gray-100 hover:bg-gray-200 text-gray-600 hover:text-gray-800"
                )}
              >
                {cat.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-8">
        <div className="max-w-6xl mx-auto">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {filteredApps.map(app => (
              <div 
                key={app.id} 
                className="group bg-white border border-gray-200 rounded-3xl p-6 hover:shadow-xl hover:border-blue-500/30 transition-all duration-300 flex flex-col h-full"
              >
                <div className="flex items-start justify-between mb-4">
                  <div className={cn("w-12 h-12 rounded-2xl flex items-center justify-center", app.bg, app.color)}>
                    <app.icon className="w-6 h-6" />
                  </div>
                  {app.connected ? (
                    <span className="flex items-center gap-1 text-xs font-medium text-blue-600 bg-blue-50 px-2.5 py-1 rounded-full">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Connected
                    </span>
                  ) : (
                    <span className="flex items-center gap-1 text-xs font-medium text-gray-500 bg-gray-100 px-2.5 py-1 rounded-full">
                      <AlertCircle className="w-3.5 h-3.5" />
                      Not Connected
                    </span>
                  )}
                </div>
                
                <h3 className="text-lg font-bold text-gray-800 mb-2">{app.name}</h3>
                <p className="text-sm text-gray-500 leading-relaxed flex-1 mb-6">
                  {app.desc}
                </p>
                
                <button
                  onClick={() => handleConnect(app.id)}
                  className={cn(
                    "w-full py-2.5 rounded-xl text-sm font-semibold transition-all",
                    app.connected 
                      ? "bg-gray-100 text-gray-800 hover:bg-gray-200" 
                      : "bg-blue-600 text-white hover:shadow-lg hover:shadow-blue-500/25 active:scale-[0.98]"
                  )}
                >
                  {app.connected ? 'Configure' : 'Connect'}
                </button>
              </div>
            ))}
          </div>
          
          {filteredApps.length === 0 && (
            <div className="text-center py-20">
              <div className="w-20 h-20 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <span className="material-symbols-outlined text-4xl text-gray-400">search_off</span>
              </div>
              <h3 className="text-xl font-bold text-gray-800 mb-2">No apps found</h3>
              <p className="text-gray-500">Try adjusting your search or category filter.</p>
            </div>
          )}
        </div>
      </div>
      
      <SettingsModal isOpen={isSettingsOpen} onClose={() => setIsSettingsOpen(false)} />
    </div>
  );
}
