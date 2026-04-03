import { useState, useEffect } from 'react';
import { X, Github, Mail, Calendar, HardDrive, CheckCircle2, Bot, Settings } from 'lucide-react';
import { auth, db } from '../firebase';
import { doc, getDoc, setDoc } from 'firebase/firestore';

export default function SettingsModal({ isOpen, onClose }: { isOpen: boolean, onClose: () => void }) {
  const [githubToken, setGithubToken] = useState('');
  const [nanobotUrl, setNanobotUrl] = useState('');
  const [nanoclawUrl, setNanoclawUrl] = useState('');
  const [customInstructions, setCustomInstructions] = useState('');
  const [isConnectingGoogle, setIsConnectingGoogle] = useState(false);
  const [googleConnected, setGoogleConnected] = useState(false);

  useEffect(() => {
    setGithubToken(sessionStorage.getItem('github_token') || '');
    setNanobotUrl(localStorage.getItem('nanobot_url') || '');
    setNanoclawUrl(localStorage.getItem('nanoclaw_url') || '');
    setCustomInstructions(localStorage.getItem('custom_instructions') || '');
  }, [isOpen]);

  useEffect(() => {
    if (!auth.currentUser) return;
    const checkConnection = async () => {
      const docRef = doc(db, `users/${auth.currentUser!.uid}/integrations`, 'google');
      const snap = await getDoc(docRef);
      if (snap.exists() && snap.data().refresh_token) {
        setGoogleConnected(true);
      }
    };
    checkConnection();
  }, [isOpen, auth.currentUser]);

  useEffect(() => {
    const handleMessage = async (event: MessageEvent) => {
      const origin = event.origin;
      if (!origin.endsWith('.run.app') && !origin.includes('localhost')) {
        return;
      }
      if (event.data?.type === 'OAUTH_AUTH_SUCCESS' && auth.currentUser) {
        const { tokens } = event.data;
        try {
          await setDoc(doc(db, `users/${auth.currentUser.uid}/integrations`, 'google'), tokens);
          setGoogleConnected(true);
          setIsConnectingGoogle(false);
        } catch (err) {
          console.error("Error saving tokens:", err);
          setIsConnectingGoogle(false);
        }
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, []);

  const handleSaveGithub = () => {
    sessionStorage.setItem('github_token', githubToken);
    alert('GitHub token saved for this session.');
  };

  const handleSaveNanobot = () => {
    localStorage.setItem('nanobot_url', nanobotUrl);
    alert('Nanobot MCP URL saved.');
  };

  const handleConnectGoogle = async () => {
    if (!auth.currentUser) {
      alert("Please sign in first.");
      return;
    }
    setIsConnectingGoogle(true);
    try {
      const res = await fetch(`/api/auth/google/url?uid=${auth.currentUser.uid}`);
      if (!res.ok) throw new Error("Failed to get auth URL");
      const data = await res.json();
      
      const authWindow = window.open(data.url, 'oauth_popup', 'width=600,height=700');
      if (!authWindow) {
        alert('Please allow popups for this site to connect your account.');
        setIsConnectingGoogle(false);
      }
    } catch (error) {
      console.error('Error connecting apps:', error);
      alert('Failed to connect Google Apps.');
      setIsConnectingGoogle(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-white border border-gray-200 rounded-3xl w-full max-w-md overflow-hidden shadow-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-6 border-b border-gray-100 sticky top-0 bg-white z-10">
          <h2 className="text-xl font-bold text-gray-800">Integrations & Settings</h2>
          <button onClick={onClose} className="p-2 text-gray-400 hover:text-gray-600 rounded-full hover:bg-gray-100 transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>
        
        <div className="p-6 space-y-8">
          <div className="space-y-4">
            <h3 className="text-sm font-bold text-gray-800 flex items-center gap-2 uppercase tracking-wider">
              <Github className="w-4 h-4" />
              GitHub Integration
            </h3>
            <p className="text-sm text-gray-500 leading-relaxed">
              Provide a GitHub Personal Access Token to allow the AI to read your repositories.
            </p>
            <div className="flex gap-2">
              <input
                type="password"
                value={githubToken}
                onChange={(e) => setGithubToken(e.target.value)}
                placeholder="ghp_..."
                className="flex-1 bg-gray-50 border border-gray-200 text-sm rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-800"
              />
              <button
                onClick={handleSaveGithub}
                className="px-6 py-3 bg-blue-600 text-white rounded-xl text-sm font-bold hover:bg-blue-700 transition-colors"
              >
                Save
              </button>
            </div>
          </div>

          <div className="border-t border-gray-100 pt-8 space-y-4">
            <h3 className="text-sm font-bold text-gray-800 flex items-center gap-2 uppercase tracking-wider">
              <Bot className="w-4 h-4" />
              Nanobot MCP Integration
            </h3>
            <p className="text-sm text-gray-500 leading-relaxed">
              Connect to a Nanobot MCP server to enable custom tools and agents.
            </p>
            <div className="flex gap-2">
              <input
                type="url"
                value={nanobotUrl}
                onChange={(e) => setNanobotUrl(e.target.value)}
                placeholder="https://your-nanobot-instance.com"
                className="flex-1 bg-gray-50 border border-gray-200 text-sm rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-800"
              />
              <button
                onClick={handleSaveNanobot}
                className="px-6 py-3 bg-blue-600 text-white rounded-xl text-sm font-bold hover:bg-blue-700 transition-colors"
              >
                Save
              </button>
            </div>
          </div>

          <div className="border-t border-gray-100 pt-8 space-y-4">
            <h3 className="text-sm font-bold text-gray-800 flex items-center gap-2 uppercase tracking-wider">
              <Bot className="w-4 h-4" />
              NanoClaw Integration
            </h3>
            <p className="text-sm text-gray-500 leading-relaxed">
              Connect to a NanoClaw containerized agent server.
            </p>
            <div className="flex gap-2">
              <input
                type="url"
                value={nanoclawUrl}
                onChange={(e) => setNanoclawUrl(e.target.value)}
                placeholder="http://localhost:3000"
                className="flex-1 bg-gray-50 border border-gray-200 text-sm rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-800"
              />
              <button
                onClick={() => {
                  localStorage.setItem('nanoclaw_url', nanoclawUrl);
                  alert('NanoClaw URL saved.');
                }}
                className="px-6 py-3 bg-blue-600 text-white rounded-xl text-sm font-bold hover:bg-blue-700 transition-colors"
              >
                Save
              </button>
            </div>
          </div>

          <div className="border-t border-gray-100 pt-8 space-y-4">
            <h3 className="text-sm font-bold text-gray-800 flex items-center gap-2 uppercase tracking-wider">
              <Settings className="w-4 h-4" />
              Custom Instructions
            </h3>
            <p className="text-sm text-gray-500 leading-relaxed">
              Save custom instructions to define app styles, frameworks, or other preferences to ensure Gemini builds exactly what you have in mind.
            </p>
            <div className="flex flex-col gap-2">
              <textarea
                value={customInstructions}
                onChange={(e) => setCustomInstructions(e.target.value)}
                placeholder="E.g., Always use Tailwind CSS and functional React components..."
                className="w-full bg-gray-50 border border-gray-200 text-sm rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-800 resize-y min-h-[100px]"
              />
              <button
                onClick={() => {
                  localStorage.setItem('custom_instructions', customInstructions);
                  alert('Custom instructions saved.');
                }}
                className="self-end px-6 py-3 bg-blue-600 text-white rounded-xl text-sm font-bold hover:bg-blue-700 transition-colors"
              >
                Save Instructions
              </button>
            </div>
          </div>

          <div className="border-t border-gray-100 pt-8 space-y-4">
            <h3 className="text-sm font-bold text-gray-800 flex items-center gap-2 uppercase tracking-wider">
              <Mail className="w-4 h-4" />
              Google Workspace
            </h3>
            <p className="text-sm text-gray-500 leading-relaxed">
              Connect your Google account to allow the AI to read/send emails, check your calendar, search Drive files, and access Docs, Sheets, and Contacts.
            </p>
            
            <button
              onClick={handleConnectGoogle}
              disabled={isConnectingGoogle || googleConnected}
              className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-gray-50 border border-gray-200 text-gray-800 hover:bg-gray-100 rounded-xl transition-colors text-sm font-bold disabled:opacity-50"
            >
              {isConnectingGoogle ? 'Connecting...' : googleConnected ? (
                <>
                  <CheckCircle2 className="w-4 h-4 text-blue-500" />
                  Google Apps Connected
                </>
              ) : 'Connect Google Apps'}
            </button>
            
            {googleConnected && (
              <div className="flex gap-4 justify-center text-blue-500 mt-4">
                <Mail className="w-5 h-5" />
                <Calendar className="w-5 h-5" />
                <HardDrive className="w-5 h-5" />
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
