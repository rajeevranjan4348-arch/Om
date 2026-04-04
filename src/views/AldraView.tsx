import React from 'react';
import { Grid, MessageSquare, CalendarCheck, Plus, Mic } from 'lucide-react';

export default function AldraView() {
  return (
    <div className="relative w-full h-full bg-gray-100 flex justify-center items-center font-sans overflow-hidden">
      {/* Mobile Frame Container */}
      <div className="relative w-full max-w-[420px] h-full max-h-[850px] bg-white sm:rounded-[3rem] sm:border-[8px] sm:border-gray-800 shadow-2xl overflow-hidden flex flex-col">
        
        {/* Background Aurora Effect */}
        <div className="absolute inset-0 bg-gradient-to-br from-[#E0C3FC] via-[#8EC5FC] to-[#E0C3FC] opacity-80" />
        
        {/* Bubble Blurs */}
        <div className="absolute top-[-10%] left-[-20%] w-80 h-80 bg-[#E0C3FC] rounded-full mix-blend-multiply filter blur-[80px] opacity-70" />
        <div className="absolute bottom-[10%] right-[-20%] w-80 h-80 bg-[#8EC5FC] rounded-full mix-blend-multiply filter blur-[80px] opacity-70" />
        <div className="absolute top-[40%] left-[20%] w-64 h-64 bg-[#9D50BB] rounded-full mix-blend-overlay filter blur-[100px] opacity-20" />

        <div className="relative flex-1 flex flex-col z-10 overflow-y-auto [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
          
          {/* Header */}
          <div className="flex justify-between items-center px-6 pt-12 pb-6">
            <button className="p-2.5 bg-white/30 backdrop-blur-md rounded-xl border border-white/20 shadow-[0_4px_12px_rgba(0,0,0,0.05)]">
              <Grid className="w-5 h-5 text-gray-700" />
            </button>
            <h1 className="text-base font-semibold text-gray-800 tracking-wide">Instant Vision</h1>
            <img 
              src="https://i.pravatar.cc/100?img=32" 
              alt="Profile" 
              className="w-10 h-10 rounded-full border-2 border-white shadow-sm"
            />
          </div>

          {/* Welcome Text */}
          <div className="px-6 mb-8">
            <h2 className="text-[28px] leading-[36px] text-gray-800">
              Hey Alex, <br />
              <span className="font-[800]">What's<br />the First Win<br />Today?</span>
            </h2>
          </div>

          {/* Glassmorphism Cards */}
          <div className="flex gap-4 px-6 overflow-x-auto pb-6 snap-x [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
            
            {/* Card 1 */}
            <div className="min-w-[200px] p-5 rounded-3xl bg-white/40 backdrop-blur-xl border border-white/50 shadow-[0_8px_32px_rgba(157,80,187,0.1)] snap-center flex flex-col">
              <div className="mb-4">
                <MessageSquare className="w-6 h-6 text-[#E01E5A]" />
              </div>
              <p className="text-[17px] font-semibold text-gray-800 mb-6 leading-snug">
                Chat smarter. Stay synced with your team.
              </p>
              <button className="mt-auto bg-white/60 hover:bg-white/80 transition-colors py-2.5 rounded-xl flex items-center justify-center">
                <span className="text-xs font-bold text-gray-700">Open Slack</span>
              </button>
            </div>

            {/* Card 2 */}
            <div className="min-w-[200px] p-5 rounded-3xl bg-white/40 backdrop-blur-xl border border-white/50 shadow-[0_8px_32px_rgba(157,80,187,0.1)] snap-center flex flex-col">
              <div className="mb-4">
                <CalendarCheck className="w-6 h-6 text-[#4285F4]" />
              </div>
              <p className="text-[17px] font-semibold text-gray-800 mb-6 leading-snug">
                View your schedule with ease.
              </p>
              <button className="mt-auto bg-white/60 hover:bg-white/80 transition-colors py-2.5 rounded-xl flex items-center justify-center">
                <span className="text-xs font-bold text-gray-700">Open Calendar</span>
              </button>
            </div>

          </div>

          {/* Search Suggestions */}
          <div className="flex flex-wrap gap-2.5 px-6 mt-2 pb-32">
            {['Deep Search', 'Idea Boost', 'AI Image'].map((item, index) => (
              <button 
                key={index} 
                className="px-4 py-2 rounded-full bg-white/40 backdrop-blur-md border border-white/50 shadow-[0_4px_12px_rgba(157,80,187,0.05)] hover:bg-white/60 transition-colors"
              >
                <span className="text-xs font-medium text-gray-700">{item}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Input Bar */}
        <div className="absolute bottom-6 left-6 right-6 z-20">
          <div className="flex items-center p-2 rounded-[30px] bg-white/60 backdrop-blur-2xl border border-white/60 shadow-[0_8px_32px_rgba(157,80,187,0.15)]">
            <button className="p-2 text-gray-500 hover:text-gray-700 transition-colors">
              <Plus className="w-6 h-6" />
            </button>
            <input 
              type="text" 
              placeholder="Write your message..." 
              className="flex-1 bg-transparent border-none outline-none px-2 text-base text-gray-800 placeholder-gray-500"
            />
            <button className="w-10 h-10 rounded-full bg-[#9D50BB] flex items-center justify-center text-white shadow-md hover:bg-[#8a46a3] transition-colors">
              <Mic className="w-5 h-5" />
            </button>
          </div>
        </div>

      </div>
    </div>
  );
}
