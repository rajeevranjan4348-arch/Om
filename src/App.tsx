/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useState } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, NavLink, useLocation } from 'react-router';
import { onAuthStateChanged, User } from 'firebase/auth';
import { auth, db, signInWithGoogle, logOut, handleFirestoreError, OperationType } from './firebase';
import { doc, setDoc, getDoc, serverTimestamp } from 'firebase/firestore';
import ChatView from './views/ChatView';
import ImageGenView from './views/ImageGenView';
import VideoGenView from './views/VideoGenView';
import MusicGenView from './views/MusicGenView';
import VoiceChatView from './views/VoiceChatView';
import LoginView from './views/LoginView';
import ProfileView from './views/ProfileView';
import AppsView from './views/AppsView';
import { cn } from './lib/utils';

import CodeAssistantView from './views/CodeAssistantView';
import BloomView from './views/BloomView';

function DashboardLayout({ user, children }: { user: User, children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-gradient-to-br from-[#e4e7fb] via-[#f4f6fb] to-[#e0e7ff] flex items-center justify-center p-4 sm:p-8 font-sans text-gray-800">
      {/* Main App Container */}
      <div className="w-full max-w-[1400px] h-[90vh] bg-white/70 backdrop-blur-2xl rounded-[2.5rem] shadow-[0_20px_60px_-15px_rgba(0,0,0,0.1)] border border-white/60 flex overflow-hidden relative">
        
        {/* Left Navigation Bar */}
        <nav className="w-20 flex flex-col items-center py-8 gap-6 bg-white/40 border-r border-white/50 z-20">
          <div className="w-10 h-10 rounded-full bg-blue-600 text-white flex items-center justify-center font-bold text-lg mb-4 shadow-md">
            {user.displayName ? user.displayName[0].toUpperCase() : 'E'}
          </div>
          
          <div className="flex flex-col gap-4 flex-1 w-full items-center">
            <NavLink to="/chat" className={({isActive}) => `w-12 h-12 rounded-full flex items-center justify-center transition-all ${isActive ? 'bg-white shadow-sm text-blue-600' : 'text-gray-500 hover:bg-white/50'}`}>
              <span className="material-symbols-outlined">chat_bubble</span>
            </NavLink>
            <NavLink to="/code" className={({isActive}) => `w-12 h-12 rounded-full flex items-center justify-center transition-all ${isActive ? 'bg-white shadow-sm text-blue-600' : 'text-gray-500 hover:bg-white/50'}`}>
              <span className="material-symbols-outlined">code</span>
            </NavLink>
            <NavLink to="/image" className={({isActive}) => `w-12 h-12 rounded-full flex items-center justify-center transition-all ${isActive ? 'bg-white shadow-sm text-blue-600' : 'text-gray-500 hover:bg-white/50'}`}>
              <span className="material-symbols-outlined">image</span>
            </NavLink>
            <NavLink to="/voice" className={({isActive}) => `w-12 h-12 rounded-full flex items-center justify-center transition-all ${isActive ? 'bg-white shadow-sm text-blue-600' : 'text-gray-500 hover:bg-white/50'}`}>
              <span className="material-symbols-outlined">mic</span>
            </NavLink>
          </div>

          <div className="mt-auto">
            <NavLink to="/profile" className="w-10 h-10 rounded-full overflow-hidden border-2 border-white shadow-sm block">
              <img src={user.photoURL || `https://ui-avatars.com/api/?name=${user.displayName}`} alt="Profile" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
            </NavLink>
          </div>
        </nav>

        {/* Center Content Area */}
        <main className="flex-1 flex flex-col relative z-10 bg-gradient-to-b from-white/40 to-transparent overflow-hidden">
          {children}
        </main>

        {/* Right Sidebar */}
        <aside className="w-80 bg-white/40 border-l border-white/50 flex flex-col p-6 z-20 overflow-y-auto hidden lg:flex">
          <div className="flex items-center justify-between mb-8">
            <div className="flex items-center gap-2 bg-white px-4 py-2 rounded-full shadow-sm text-sm font-medium">
              <span className="material-symbols-outlined text-[18px]">auto_awesome</span>
              Assistant v2.0
              <span className="material-symbols-outlined text-[18px] text-gray-400 ml-2">expand_more</span>
            </div>
            <button className="w-10 h-10 rounded-full bg-white shadow-sm flex items-center justify-center text-gray-600 hover:bg-gray-50 transition-colors">
              <span className="material-symbols-outlined text-[20px]">view_sidebar</span>
            </button>
          </div>

          <div className="space-y-4 mb-8">
            <div className="flex items-center gap-3 p-3 rounded-xl hover:bg-white/60 transition-colors cursor-pointer">
              <div className="w-8 h-8 rounded-lg bg-blue-100 flex items-center justify-center text-blue-600">
                <span className="material-symbols-outlined text-[18px]">calendar_month</span>
              </div>
              <span className="text-sm font-medium">Calendar & Planning</span>
            </div>
            <div className="flex items-center gap-3 p-3 rounded-xl hover:bg-white/60 transition-colors cursor-pointer">
              <div className="w-8 h-8 rounded-lg bg-green-100 flex items-center justify-center text-green-600">
                <span className="material-symbols-outlined text-[18px]">description</span>
              </div>
              <span className="text-sm font-medium">File Reader</span>
            </div>
            <div className="flex items-center gap-3 p-3 rounded-xl hover:bg-white/60 transition-colors cursor-pointer">
              <div className="w-8 h-8 rounded-lg bg-purple-100 flex items-center justify-center text-purple-600">
                <span className="material-symbols-outlined text-[18px]">perm_media</span>
              </div>
              <span className="text-sm font-medium">Media Files</span>
              <span className="ml-auto text-xs text-gray-400">31</span>
            </div>
          </div>

          <button className="w-full py-3 bg-blue-600 text-white rounded-xl font-medium flex items-center justify-center gap-2 shadow-md hover:bg-blue-700 transition-colors mb-8">
            <span className="material-symbols-outlined text-[18px]">ios_share</span>
            Share
          </button>

          <div className="flex-1">
            <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-4">Today</h3>
            <div className="space-y-3 mb-6">
              <div className="flex items-center gap-2 text-sm text-gray-600 hover:text-gray-900 cursor-pointer">
                <span className="material-symbols-outlined text-[16px] text-gray-400">chat_bubble_outline</span>
                <span className="truncate">What's the best way to creat...</span>
              </div>
              <div className="flex items-center gap-2 text-sm text-gray-600 hover:text-gray-900 cursor-pointer">
                <span className="material-symbols-outlined text-[16px] text-gray-400">chat_bubble_outline</span>
                <span className="truncate">What if we discovered that t...</span>
              </div>
            </div>

            <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-4">Yesterday</h3>
            <div className="space-y-3 mb-6">
              <div className="flex items-center gap-2 text-sm text-gray-600 hover:text-gray-900 cursor-pointer bg-white/60 p-2 rounded-lg -mx-2">
                <span className="material-symbols-outlined text-[16px] text-gray-400">chat_bubble_outline</span>
                <span className="truncate font-medium">Generate a 3D scene of r...</span>
              </div>
              <div className="flex items-center gap-2 text-sm text-gray-600 hover:text-gray-900 cursor-pointer">
                <span className="material-symbols-outlined text-[16px] text-gray-400">chat_bubble_outline</span>
                <span className="truncate">Help me write a professiona...</span>
              </div>
            </div>
          </div>
        </aside>

      </div>
    </div>
  );
}

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      if (currentUser) {
        setUser(currentUser);
        try {
          const userRef = doc(db, 'users', currentUser.uid);
          const userSnap = await getDoc(userRef);
          if (!userSnap.exists()) {
            const userData: any = {
              uid: currentUser.uid,
              email: currentUser.email,
              createdAt: serverTimestamp(),
              lastLoginAt: serverTimestamp(),
            };
            if (currentUser.displayName) userData.displayName = currentUser.displayName;
            if (currentUser.photoURL) userData.photoURL = currentUser.photoURL;
            
            await setDoc(userRef, userData);
          } else {
            await setDoc(userRef, {
              lastLoginAt: serverTimestamp(),
            }, { merge: true });
          }
        } catch (error) {
          handleFirestoreError(error, OperationType.WRITE, `users/${currentUser.uid}`);
        }
      } else {
        setUser(null);
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-white text-gray-800">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500"></div>
      </div>
    );
  }

  if (!user) {
    return <LoginView onLogin={signInWithGoogle} />;
  }

  return (
    <Router>
      <Routes>
        <Route path="/bloom" element={<BloomView />} />
        <Route path="*" element={
          <DashboardLayout user={user}>
            <Routes>
              <Route path="/" element={<Navigate to="/chat" replace />} />
              <Route path="/chat" element={<ChatView user={user} />} />
              <Route path="/chat/:chatId" element={<ChatView user={user} />} />
              <Route path="/code" element={<CodeAssistantView user={user} />} />
              <Route path="/image" element={<ImageGenView user={user} />} />
              <Route path="/video" element={<VideoGenView user={user} />} />
              <Route path="/music" element={<MusicGenView user={user} />} />
              <Route path="/voice" element={<VoiceChatView user={user} />} />
              <Route path="/profile" element={<ProfileView user={user} />} />
              <Route path="/apps" element={<AppsView user={user} />} />
            </Routes>
          </DashboardLayout>
        } />
      </Routes>
    </Router>
  );
}

