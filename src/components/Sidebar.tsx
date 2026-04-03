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
    <aside className="hidden lg:flex fixed left-0 top-0 h-full w-80 bg-white flex-col z-40 transition-all duration-300 ease-out border-r border-gray-200">
      {/* Top Header */}
      <div className="flex items-center justify-between px-6 py-4">
        <h2 className="text-xl font-bold text-gray-800 tracking-tight">Ethereal AI</h2>
        <div className="flex items-center gap-3">
          <button className="w-10 h-10 rounded-full bg-gray-100 flex items-center justify-center text-gray-700 hover:bg-gray-200 transition-colors border border-gray-200">
            <span className="material-symbols-outlined text-[20px]">search</span>
          </button>
          <NavLink to="/profile" className="w-10 h-10 rounded-full bg-gray-100 flex items-center justify-center overflow-hidden hover:ring-2 hover:ring-blue-500/50 transition-all border border-gray-200">
            <img alt="User profile" className="w-full h-full object-cover" src={user.photoURL || `https://ui-avatars.com/api/?name=${user.displayName || 'User'}`} referrerPolicy="no-referrer" />
          </NavLink>
        </div>
      </div>

      {/* Quick Links */}
      <div className="flex justify-around px-6 py-6 border-b border-gray-200">
        <NavLink to="/code" className={({ isActive }) => cn("flex flex-col items-center gap-2 group", isActive ? "text-blue-600" : "text-gray-700")}>
          <div className={cn("w-16 h-16 rounded-full flex items-center justify-center transition-colors border border-gray-200", "bg-gray-100 group-hover:bg-gray-200")}>
            <span className="material-symbols-outlined text-[24px]">code</span>
          </div>
          <span className="text-sm font-medium">Code</span>
        </NavLink>
        <NavLink to="/image" className="flex flex-col items-center gap-2 group">
          <div className="w-16 h-16 rounded-full bg-gray-100 flex items-center justify-center text-gray-700 group-hover:bg-gray-200 transition-colors border border-gray-200">
            <ImageIcon className="w-6 h-6" />
          </div>
          <span className="text-sm font-medium text-gray-800">Images</span>
        </NavLink>
        <NavLink to="/apps" className={({ isActive }) => cn("flex flex-col items-center gap-2 group", isActive ? "text-blue-600" : "text-gray-700")}>
          <div className={cn("w-16 h-16 rounded-full flex items-center justify-center transition-colors border border-gray-200", "bg-gray-100 group-hover:bg-gray-200")}>
            <Grid className="w-6 h-6" />
          </div>
          <span className="text-sm font-medium">Apps</span>
        </NavLink>
      </div>

      {/* Recents */}
      <nav className="flex-grow overflow-y-auto pt-6 pb-24">
        <div className="px-6 mb-4">
          <h3 className="text-lg font-semibold text-gray-800">Recents</h3>
        </div>
        
        <div className="space-y-1">
          {chats.map((chat) => (
            <NavLink
              key={chat.id}
              to={`/chat/${chat.id}`}
              className={({ isActive }) =>
                cn(
                  'flex items-center justify-between px-6 py-3 transition-all duration-200',
                  isActive ? 'text-gray-800' : 'text-gray-500 hover:text-gray-800'
                )
              }
            >
              {({ isActive }) => (
                <>
                  <span className="font-body text-[16px] truncate">{chat.title || 'New Chat'}</span>
                  {isActive && <div className="w-1.5 h-1.5 rounded-full bg-blue-500 flex-shrink-0"></div>}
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
          className="flex items-center gap-2 bg-blue-600 text-white px-5 py-4 rounded-full shadow-lg hover:shadow-xl hover:scale-105 transition-all active:scale-95"
        >
          <Edit className="w-5 h-5" />
          <span className="font-semibold text-[15px]">Chat</span>
        </button>
      </div>
    </aside>
  );
}
