import { useState, useEffect } from 'react';
import { NavLink, useNavigate } from 'react-router';
import { User } from 'firebase/auth';
import { collection, query, where, orderBy, onSnapshot } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { cn } from '../lib/utils';
import { Folder, Image as ImageIcon, Grid, Edit } from 'lucide-react';

export default function Sidebar({ user, onLogout }: { user: User; onLogout: () => void }) {
  const [chats, setChats] = useState<any[]>([]);
  const navigate = useNavigate();

  useEffect(() => {
    const q = query(
      collection(db, 'chats'),
      where('uid', '==', user.uid),
      orderBy('updatedAt', 'desc')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      setChats(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'chats');
    });

    return () => unsubscribe();
  }, [user.uid]);

  return (
    <aside className="hidden lg:flex fixed left-0 top-0 h-full w-80 bg-surface flex-col z-40 transition-all duration-300 ease-out border-r border-outline-variant/10">
      {/* Top Header */}
      <div className="flex items-center justify-between px-6 py-4">
        <h2 className="text-xl font-bold text-on-surface tracking-tight">Ethereal AI</h2>
        <div className="flex items-center gap-3">
          <button className="w-10 h-10 rounded-full bg-surface-container-high flex items-center justify-center text-on-surface hover:bg-surface-variant transition-colors border border-outline-variant/20">
            <span className="material-symbols-outlined text-[20px]">search</span>
          </button>
          <NavLink to="/profile" className="w-10 h-10 rounded-full bg-surface-container-high flex items-center justify-center overflow-hidden hover:ring-2 hover:ring-primary/50 transition-all border border-outline-variant/20">
            <img alt="User profile" className="w-full h-full object-cover" src={user.photoURL || `https://ui-avatars.com/api/?name=${user.displayName || 'User'}`} referrerPolicy="no-referrer" />
          </NavLink>
        </div>
      </div>

      {/* Quick Links */}
      <div className="flex justify-around px-6 py-6 border-b border-outline-variant/10">
        <NavLink to="/projects" className="flex flex-col items-center gap-2 group">
          <div className="w-16 h-16 rounded-full bg-surface-container-high flex items-center justify-center text-on-surface group-hover:bg-surface-variant transition-colors border border-outline-variant/20">
            <Folder className="w-6 h-6" />
          </div>
          <span className="text-sm font-medium text-on-surface">Projects</span>
        </NavLink>
        <NavLink to="/image" className="flex flex-col items-center gap-2 group">
          <div className="w-16 h-16 rounded-full bg-surface-container-high flex items-center justify-center text-on-surface group-hover:bg-surface-variant transition-colors border border-outline-variant/20">
            <ImageIcon className="w-6 h-6" />
          </div>
          <span className="text-sm font-medium text-on-surface">Images</span>
        </NavLink>
        <NavLink to="/apps" className={({ isActive }) => cn("flex flex-col items-center gap-2 group", isActive ? "text-primary" : "text-on-surface")}>
          <div className={cn("w-16 h-16 rounded-full flex items-center justify-center transition-colors border border-outline-variant/20", "bg-surface-container-high group-hover:bg-surface-variant")}>
            <Grid className="w-6 h-6" />
          </div>
          <span className="text-sm font-medium">Apps</span>
        </NavLink>
      </div>

      {/* Recents */}
      <nav className="flex-grow overflow-y-auto pt-6 pb-24">
        <div className="px-6 mb-4">
          <h3 className="text-lg font-semibold text-on-surface">Recents</h3>
        </div>
        
        <div className="space-y-1">
          {chats.map((chat) => (
            <NavLink
              key={chat.id}
              to={`/chat/${chat.id}`}
              className={({ isActive }) =>
                cn(
                  'flex items-center justify-between px-6 py-3 transition-all duration-200',
                  isActive ? 'text-on-surface' : 'text-on-surface/80 hover:text-on-surface'
                )
              }
            >
              {({ isActive }) => (
                <>
                  <span className="font-body text-[16px] truncate">{chat.title || 'New Chat'}</span>
                  {isActive && <div className="w-1.5 h-1.5 rounded-full bg-primary flex-shrink-0"></div>}
                </>
              )}
            </NavLink>
          ))}
        </div>
      </nav>

      {/* Floating Chat Button */}
      <div className="absolute bottom-6 right-6">
        <button 
          onClick={() => navigate('/chat')}
          className="flex items-center gap-2 bg-primary text-on-primary px-5 py-4 rounded-full shadow-lg hover:shadow-xl hover:scale-105 transition-all active:scale-95"
        >
          <Edit className="w-5 h-5" />
          <span className="font-semibold text-[15px]">Chat</span>
        </button>
      </div>
    </aside>
  );
}
