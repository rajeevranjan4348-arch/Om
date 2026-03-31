import React from 'react';
import { User } from 'firebase/auth';
import { logOut } from '../firebase';

interface ProfileViewProps {
  user: User;
}

export default function ProfileView({ user }: ProfileViewProps) {
  return (
    <div className="w-full max-w-7xl mx-auto px-6 pt-8 pb-32 animate-in fade-in duration-500">
      {/* Header Section */}
      <div className="mb-12">
        <h1 className="text-4xl md:text-5xl font-extrabold tracking-tight text-on-background mb-2">Profile Settings</h1>
        <p className="text-on-surface-variant text-lg">Manage your identity and digital preferences.</p>
      </div>

      {/* Bento Grid Layout */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-8">
        
        {/* Left Column: Avatar & Main Info */}
        <div className="md:col-span-8 space-y-8">
          {/* Personal Info Card */}
          <section className="glass-effect p-8 md:p-10 rounded-xl border border-outline-variant/20 shadow-2xl relative overflow-hidden group">
            <div className="absolute inset-0 bg-gradient-to-br from-primary/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500"></div>
            <div className="relative z-10 flex flex-col sm:flex-row items-center gap-8 mb-10">
              <div className="relative group/avatar cursor-pointer">
                <div className="w-32 h-32 rounded-full overflow-hidden ring-4 ring-primary/20 transition-all duration-300 group-hover/avatar:ring-primary/40">
                  <img 
                    alt="Avatar" 
                    className="w-full h-full object-cover" 
                    src={user.photoURL || `https://ui-avatars.com/api/?name=${user.displayName || 'User'}`}
                    referrerPolicy="no-referrer"
                  />
                </div>
                <div className="absolute inset-0 flex items-center justify-center bg-black/40 opacity-0 group-hover/avatar:opacity-100 rounded-full transition-opacity duration-300">
                  <span className="material-symbols-outlined text-white text-3xl">photo_camera</span>
                </div>
              </div>
              <div className="text-center sm:text-left">
                <h3 className="text-2xl font-bold text-on-background mb-1">{user.displayName || 'User'}</h3>
                <p className="text-on-surface-variant mb-4">Member since {new Date(user.metadata.creationTime || Date.now()).toLocaleDateString()}</p>
                <button className="px-6 py-2.5 rounded-full bg-surface-container-high text-primary text-sm font-semibold hover:bg-white/10 transition-all active:scale-95">
                  Change Avatar
                </button>
              </div>
            </div>

            <div className="relative z-10 grid grid-cols-1 sm:grid-cols-2 gap-6">
              <div className="space-y-2">
                <label className="block text-xs font-bold uppercase tracking-widest text-primary ml-1">Full Name</label>
                <input 
                  className="w-full bg-surface-container-high border-none rounded-xl px-4 py-3 text-on-background focus:ring-2 focus:ring-primary/40 transition-all" 
                  type="text" 
                  defaultValue={user.displayName || ''} 
                />
              </div>
              <div className="space-y-2">
                <label className="block text-xs font-bold uppercase tracking-widest text-primary ml-1">Email Address</label>
                <input 
                  className="w-full bg-surface-container-high border-none rounded-xl px-4 py-3 text-on-background focus:ring-2 focus:ring-primary/40 transition-all" 
                  type="email" 
                  defaultValue={user.email || ''} 
                  disabled
                />
              </div>
            </div>
          </section>

          {/* Password Section */}
          <section className="glass-effect p-8 md:p-10 rounded-xl border border-outline-variant/20 shadow-2xl relative overflow-hidden group">
            <div className="absolute inset-0 bg-gradient-to-br from-secondary/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500"></div>
            <div className="relative z-10 flex items-center gap-3 mb-8">
              <span className="material-symbols-outlined text-secondary">lock</span>
              <h2 className="text-xl font-bold text-on-background">Security & Access</h2>
            </div>
            <div className="relative z-10 space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <label className="block text-xs font-bold uppercase tracking-widest text-on-surface-variant ml-1">Current Password</label>
                  <input 
                    className="w-full bg-surface-container-high border-none rounded-xl px-4 py-3 text-on-background focus:ring-2 focus:ring-primary/40 transition-all" 
                    placeholder="••••••••" 
                    type="password" 
                  />
                </div>
                <div className="space-y-2">
                  <label className="block text-xs font-bold uppercase tracking-widest text-on-surface-variant ml-1">New Password</label>
                  <input 
                    className="w-full bg-surface-container-high border-none rounded-xl px-4 py-3 text-on-background focus:ring-2 focus:ring-primary/40 transition-all" 
                    placeholder="••••••••" 
                    type="password" 
                  />
                </div>
              </div>
              <p className="text-xs text-on-surface-variant/60 italic px-1">Ensure your password is at least 12 characters and includes symbols.</p>
            </div>
          </section>
        </div>

        {/* Right Column: Subscription & Actions */}
        <div className="md:col-span-4 space-y-8">
          {/* Plan Card */}
          <section className="bg-gradient-to-br from-primary/10 to-secondary/10 p-8 rounded-xl border border-outline-variant/20 shadow-xl relative overflow-hidden group">
            <div className="absolute top-0 right-0 p-8 opacity-10 pointer-events-none group-hover:scale-110 transition-transform duration-700">
              <span className="material-symbols-outlined text-[8rem]" style={{ fontVariationSettings: "'FILL' 1" }}>auto_awesome</span>
            </div>
            <div className="relative z-10">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/20 text-primary text-[10px] font-black uppercase tracking-tighter mb-4">
                Active Subscription
              </div>
              <h2 className="text-3xl font-black text-on-background mb-2 tracking-tight">Pro Plan</h2>
              <p className="text-on-surface-variant mb-6 text-sm">Next billing date: Feb 12, 2025</p>
              
              <ul className="space-y-3 mb-8">
                <li className="flex items-center gap-3 text-sm text-on-background/80">
                  <span className="material-symbols-outlined text-primary text-lg">check_circle</span>
                  Unlimited AI Generations
                </li>
                <li className="flex items-center gap-3 text-sm text-on-background/80">
                  <span className="material-symbols-outlined text-primary text-lg">check_circle</span>
                  Multi-modal Processing
                </li>
                <li className="flex items-center gap-3 text-sm text-on-background/80">
                  <span className="material-symbols-outlined text-primary text-lg">check_circle</span>
                  Priority Server Access
                </li>
              </ul>
              
              <button className="w-full py-4 rounded-xl bg-on-background text-surface font-bold text-sm hover:bg-primary hover:text-on-primary transition-all active:scale-95">
                Manage Plan
              </button>
            </div>
          </section>

          {/* Danger Zone */}
          <section className="glass-effect p-8 rounded-xl border border-error/20 relative overflow-hidden group">
             <div className="absolute inset-0 bg-gradient-to-br from-error/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500"></div>
            <h3 className="relative z-10 text-error font-bold text-sm mb-4">Account Actions</h3>
            <div className="relative z-10 space-y-4">
              <button onClick={logOut} className="w-full flex items-center justify-between p-4 rounded-xl bg-surface-container-high hover:bg-error/10 hover:text-error transition-all duration-300 group/btn">
                <span className="font-bold text-sm">Log out</span>
                <span className="material-symbols-outlined transition-transform group-hover/btn:translate-x-1">logout</span>
              </button>
              <button className="w-full flex items-center justify-between p-4 rounded-xl text-on-surface-variant/60 hover:text-error/80 transition-all duration-300 text-sm">
                <span>Deactivate Account</span>
              </button>
            </div>
          </section>
        </div>
      </div>

      {/* Sticky Bottom CTA */}
      <div className="fixed bottom-0 left-0 lg:left-80 right-0 p-6 md:p-8 bg-gradient-to-t from-background via-background/90 to-transparent flex justify-center z-30 pointer-events-none">
        <button className="w-full max-w-lg py-5 rounded-full bg-gradient-to-br from-primary to-secondary text-on-primary-container font-black text-base shadow-[0_20px_50px_rgba(144,171,255,0.3)] hover:scale-105 transition-all active:scale-95 pointer-events-auto">
          Update Profile
        </button>
      </div>
    </div>
  );
}
