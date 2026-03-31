import { useState } from 'react';
import { User } from 'firebase/auth';
import { 
  Mail, MessageCircle, Hash, HardDrive, FileText, Table, Calendar, 
  Globe, Workflow, CreditCard, ShoppingCart, Github, Database, 
  Mic, Image as ImageIcon, BarChart, Lock, Terminal, CheckCircle2,
  AlertCircle
} from 'lucide-react';
import { cn } from '../lib/utils';

const CATEGORIES = [
  { id: 'all', label: 'All Apps' },
  { id: 'communication', label: 'Communication' },
  { id: 'productivity', label: 'Productivity' },
  { id: 'automation', label: 'Automation' },
  { id: 'commerce', label: 'Commerce' },
  { id: 'dev', label: 'Developer & System' },
];

const APPS = [
  { id: 'gmail', name: 'Gmail', icon: Mail, category: 'communication', color: 'text-red-500', bg: 'bg-red-500/10', connected: true, desc: 'Send, read, filter, and auto-reply to emails.' },
  { id: 'outlook', name: 'Outlook', icon: Mail, category: 'communication', color: 'text-blue-500', bg: 'bg-blue-500/10', connected: false, desc: 'Manage emails, calendar sync, and meeting invites.' },
  { id: 'telegram', name: 'Telegram', icon: MessageCircle, category: 'communication', color: 'text-sky-500', bg: 'bg-sky-500/10', connected: false, desc: 'Send messages, alerts, and create bot interfaces.' },
  { id: 'whatsapp', name: 'WhatsApp', icon: MessageCircle, category: 'communication', color: 'text-green-500', bg: 'bg-green-500/10', connected: false, desc: 'Broadcast messages, auto-replies, and customer chat.' },
  { id: 'slack', name: 'Slack / Discord', icon: Hash, category: 'communication', color: 'text-purple-500', bg: 'bg-purple-500/10', connected: false, desc: 'Read team chats, send channel messages, trigger workflows.' },
  
  { id: 'drive', name: 'Google Drive', icon: HardDrive, category: 'productivity', color: 'text-yellow-500', bg: 'bg-yellow-500/10', connected: true, desc: 'Upload, download, search, and organize files.' },
  { id: 'docs', name: 'Google Docs', icon: FileText, category: 'productivity', color: 'text-blue-400', bg: 'bg-blue-400/10', connected: true, desc: 'Create, edit, auto-generate, and summarize documents.' },
  { id: 'sheets', name: 'Google Sheets', icon: Table, category: 'productivity', color: 'text-green-600', bg: 'bg-green-600/10', connected: true, desc: 'Add data, perform calculations, and generate reports.' },
  { id: 'calendar', name: 'Google Calendar', icon: Calendar, category: 'productivity', color: 'text-blue-600', bg: 'bg-blue-600/10', connected: true, desc: 'Create events, set reminders, and check availability.' },
  { id: 'notion', name: 'Notion / Airtable', icon: FileText, category: 'productivity', color: 'text-stone-500', bg: 'bg-stone-500/10', connected: false, desc: 'Store structured data, update databases, manage tasks.' },
  
  { id: 'browser', name: 'Browser Automation', icon: Globe, category: 'automation', color: 'text-indigo-500', bg: 'bg-indigo-500/10', connected: true, desc: 'Open websites, fill forms, click buttons, scrape data.' },
  { id: 'search', name: 'Search (Google/Bing)', icon: Globe, category: 'automation', color: 'text-blue-500', bg: 'bg-blue-500/10', connected: true, desc: 'Get latest info, research topics, summarize results.' },
  { id: 'n8n', name: 'n8n / Zapier / Make', icon: Workflow, category: 'automation', color: 'text-orange-500', bg: 'bg-orange-500/10', connected: false, desc: 'Create workflows, trigger actions, schedule tasks.' },
  
  { id: 'stripe', name: 'Stripe / PayPal', icon: CreditCard, category: 'commerce', color: 'text-indigo-600', bg: 'bg-indigo-600/10', connected: false, desc: 'Accept payments, track transactions, generate invoices.' },
  { id: 'shopify', name: 'Shopify / Woo', icon: ShoppingCart, category: 'commerce', color: 'text-emerald-500', bg: 'bg-emerald-500/10', connected: false, desc: 'Manage orders, update products, track customers.' },
  
  { id: 'github', name: 'GitHub / GitLab', icon: Github, category: 'dev', color: 'text-on-surface', bg: 'bg-surface-variant', connected: false, desc: 'Push code, read repos, create issues, auto deploy.' },
  { id: 'database', name: 'Database (Firebase)', icon: Database, category: 'dev', color: 'text-amber-500', bg: 'bg-amber-500/10', connected: true, desc: 'Store user data, save chat history, manage backend.' },
  { id: 'voice', name: 'Voice (Speech AI)', icon: Mic, category: 'dev', color: 'text-rose-500', bg: 'bg-rose-500/10', connected: true, desc: 'Convert speech to text, text to voice, assistant control.' },
  { id: 'images', name: 'Images / Files', icon: ImageIcon, category: 'dev', color: 'text-fuchsia-500', bg: 'bg-fuchsia-500/10', connected: true, desc: 'Generate images, OCR, edit, compress files.' },
  { id: 'analytics', name: 'Analytics', icon: BarChart, category: 'dev', color: 'text-cyan-500', bg: 'bg-cyan-500/10', connected: false, desc: 'Track users, monitor events, generate reports.' },
  { id: 'auth', name: 'Authentication', icon: Lock, category: 'dev', color: 'text-slate-500', bg: 'bg-slate-500/10', connected: true, desc: 'User login/signup, secure access, API auth.' },
  { id: 'system', name: 'System Control', icon: Terminal, category: 'dev', color: 'text-zinc-500', bg: 'bg-zinc-500/10', connected: false, desc: 'Run commands, control smart devices, automate tasks.' },
];

export default function AppsView({ user }: { user: User }) {
  const [activeCategory, setActiveCategory] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  const filteredApps = APPS.filter(app => {
    const matchesCategory = activeCategory === 'all' || app.category === activeCategory;
    const matchesSearch = app.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          app.desc.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  const handleConnect = (appId: string) => {
    // In a real app, this would trigger OAuth or API key input
    alert(`Configuration for ${appId} will be available soon.`);
  };

  return (
    <div className="flex-1 flex flex-col h-full bg-background overflow-hidden">
      <div className="p-8 border-b border-outline-variant/10 bg-surface/50 backdrop-blur-sm sticky top-0 z-10">
        <div className="max-w-6xl mx-auto">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-8">
            <div>
              <h1 className="text-3xl font-bold text-on-surface tracking-tight mb-2">App Integrations</h1>
              <p className="text-on-surface-variant">Connect your favorite tools to supercharge your AI agent's capabilities.</p>
            </div>
            <div className="relative w-full md:w-72">
              <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant">search</span>
              <input
                type="text"
                placeholder="Search apps..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-surface-container-high border border-outline-variant/20 rounded-full py-2.5 pl-10 pr-4 text-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all"
              />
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
                    ? "bg-primary text-on-primary shadow-md" 
                    : "bg-surface-container hover:bg-surface-variant text-on-surface-variant hover:text-on-surface"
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
                className="group bg-surface-container-low border border-outline-variant/10 rounded-3xl p-6 hover:shadow-xl hover:border-primary/30 transition-all duration-300 flex flex-col h-full"
              >
                <div className="flex items-start justify-between mb-4">
                  <div className={cn("w-12 h-12 rounded-2xl flex items-center justify-center", app.bg, app.color)}>
                    <app.icon className="w-6 h-6" />
                  </div>
                  {app.connected ? (
                    <span className="flex items-center gap-1 text-xs font-medium text-primary bg-primary/10 px-2.5 py-1 rounded-full">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Connected
                    </span>
                  ) : (
                    <span className="flex items-center gap-1 text-xs font-medium text-on-surface-variant bg-surface-variant px-2.5 py-1 rounded-full">
                      <AlertCircle className="w-3.5 h-3.5" />
                      Not Connected
                    </span>
                  )}
                </div>
                
                <h3 className="text-lg font-bold text-on-surface mb-2">{app.name}</h3>
                <p className="text-sm text-on-surface-variant leading-relaxed flex-1 mb-6">
                  {app.desc}
                </p>
                
                <button
                  onClick={() => handleConnect(app.id)}
                  className={cn(
                    "w-full py-2.5 rounded-xl text-sm font-semibold transition-all",
                    app.connected 
                      ? "bg-surface-variant text-on-surface hover:bg-surface-container-high" 
                      : "bg-primary text-on-primary hover:shadow-lg hover:shadow-primary/25 active:scale-[0.98]"
                  )}
                >
                  {app.connected ? 'Configure' : 'Connect'}
                </button>
              </div>
            ))}
          </div>
          
          {filteredApps.length === 0 && (
            <div className="text-center py-20">
              <div className="w-20 h-20 bg-surface-variant rounded-full flex items-center justify-center mx-auto mb-4">
                <span className="material-symbols-outlined text-4xl text-on-surface-variant">search_off</span>
              </div>
              <h3 className="text-xl font-bold text-on-surface mb-2">No apps found</h3>
              <p className="text-on-surface-variant">Try adjusting your search or category filter.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
