/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useState } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, NavLink, useLocation } from 'react-router';
import { onAuthStateChanged, User } from 'firebase/auth';
import { auth, db, signInWithGoogle, logOut, handleFirestoreError, OperationType } from './firebase';
import { doc, setDoc, getDoc, serverTimestamp } from 'firebase/firestore';
import Sidebar from './components/Sidebar';
import ChatView from './views/ChatView';
import ImageGenView from './views/ImageGenView';
import VideoGenView from './views/VideoGenView';
import MusicGenView from './views/MusicGenView';
import VoiceChatView from './views/VoiceChatView';
import LoginView from './views/LoginView';
import ProfileView from './views/ProfileView';
import AppsView from './views/AppsView';
import { cn } from './lib/utils';

function BottomNav() {
  const location = useLocation();
  
  return (
    <nav className="lg:hidden bg-surface/80 backdrop-blur-xl fixed bottom-0 left-0 w-full flex justify-around items-center px-8 pb-8 pt-4 z-50 rounded-t-[3rem] border-t border-outline-variant/15 shadow-[0_-8px_40px_-12px_rgba(0,0,0,0.5)]">
      <NavLink to="/chat" className={({ isActive }) => cn("flex flex-col items-center justify-center p-3 transition-all", isActive ? "text-primary" : "text-on-surface-variant hover:text-on-surface")}>
        <span className="material-symbols-outlined" data-icon="chat_bubble">chat_bubble</span>
        <span className="font-label text-[10px] uppercase tracking-widest mt-1">Chat</span>
      </NavLink>
      <NavLink to="/image" className={({ isActive }) => cn("flex flex-col items-center justify-center p-3 transition-all", isActive ? "text-primary" : "text-on-surface-variant hover:text-on-surface")}>
        <span className="material-symbols-outlined" data-icon="explore">explore</span>
        <span className="font-label text-[10px] uppercase tracking-widest mt-1">Image</span>
      </NavLink>
      <NavLink to="/voice" className={({ isActive }) => cn("flex flex-col items-center justify-center p-3 transition-all", isActive ? "text-primary" : "text-on-surface-variant hover:text-on-surface")}>
        <span className="material-symbols-outlined" data-icon="mic">mic</span>
        <span className="font-label text-[10px] uppercase tracking-widest mt-1">Voice</span>
      </NavLink>
      <NavLink to="/profile" className={({ isActive }) => cn("flex flex-col items-center justify-center rounded-full p-3 transition-all", isActive ? "bg-gradient-to-br from-primary to-secondary text-white shadow-[0_0_15px_rgba(144,171,255,0.4)] animate-pulse-slow" : "text-on-surface-variant hover:text-on-surface")}>
        <span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1" }} data-icon="person">person</span>
      </NavLink>
    </nav>
  );
}

function TopAppBar({ user }: { user: User }) {
  return (
    <header className="bg-surface text-primary font-headline font-bold text-lg tracking-tight docked full-width top-0 sticky z-50 border-none flex justify-between items-center px-6 py-4 w-full">
      <div className="flex items-center gap-4 lg:ml-80">
        <span className="text-xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-primary to-secondary">Ethereal AI</span>
      </div>
      <div className="flex items-center gap-4">
        <NavLink to="/profile" className="w-10 h-10 rounded-full bg-surface-container-high border border-outline-variant/15 flex items-center justify-center overflow-hidden hover:ring-2 hover:ring-primary/50 transition-all">
          <img alt="User profile" className="w-full h-full object-cover" src={user.photoURL || `https://ui-avatars.com/api/?name=${user.displayName || 'User'}`} referrerPolicy="no-referrer" />
        </NavLink>
      </div>
    </header>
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
      <div className="flex items-center justify-center min-h-screen bg-background text-on-background">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (!user) {
    return <LoginView onLogin={signInWithGoogle} />;
  }

  return (
    <Router>
      <div className="flex flex-col min-h-screen bg-background text-on-background font-body selection:bg-primary/30">
        <TopAppBar user={user} />
        <Sidebar user={user} onLogout={logOut} />
        <main className="flex-1 flex flex-col min-w-0 relative lg:ml-80 pb-32 lg:pb-0">
          <Routes>
            <Route path="/" element={<Navigate to="/chat" replace />} />
            <Route path="/chat" element={<ChatView user={user} />} />
            <Route path="/chat/:chatId" element={<ChatView user={user} />} />
            <Route path="/image" element={<ImageGenView user={user} />} />
            <Route path="/video" element={<VideoGenView user={user} />} />
            <Route path="/music" element={<MusicGenView user={user} />} />
            <Route path="/voice" element={<VoiceChatView user={user} />} />
            <Route path="/profile" element={<ProfileView user={user} />} />
            <Route path="/apps" element={<AppsView user={user} />} />
          </Routes>
        </main>
        <BottomNav />
      </div>
    </Router>
  );
}

