import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { Mic, Zap, Calendar, Code, Activity, Settings, ChevronRight, Sparkles, Command } from 'lucide-react';

export default function MobileAssistantView() {
  const [isListening, setIsListening] = useState(false);
  const [time, setTime] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="relative w-full h-full bg-[#050505] text-white overflow-hidden font-sans flex justify-center items-center">
      {/* Topographic Background */}
      <div 
        className="absolute inset-0 opacity-40 pointer-events-none"
        style={{ backgroundImage: 'url(/topo.svg)', backgroundSize: '400px' }}
      />

      {/* Mobile Frame Container (for desktop preview) */}
      <div className="relative w-full max-w-[420px] h-full max-h-[850px] bg-[#0a0a0a] sm:rounded-[3rem] sm:border-[8px] sm:border-[#1a1a1a] shadow-2xl overflow-hidden flex flex-col">
        
        {/* Status Bar Area */}
        <div className="flex justify-between items-center px-6 pt-6 pb-2 z-10">
          <span className="text-sm font-medium text-gray-400">
            {time.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </span>
          <div className="flex gap-2 items-center">
            <div className="w-4 h-4 rounded-full bg-[#ccff00]/20 flex items-center justify-center">
              <div className="w-2 h-2 rounded-full bg-[#ccff00] animate-pulse" />
            </div>
            <span className="text-xs font-semibold text-[#ccff00] tracking-wider uppercase">Online</span>
          </div>
        </div>

        {/* Header */}
        <div className="px-6 py-4 z-10">
          <h1 className="text-3xl font-light tracking-tight">
            Good evening,<br />
            <span className="font-semibold bg-gradient-to-r from-[#ccff00] to-[#e0b0ff] bg-clip-text text-transparent">
              Commander.
            </span>
          </h1>
        </div>

        {/* Centerpiece: 3D Fluid Orb */}
        <div className="relative flex-1 flex items-center justify-center min-h-[250px] z-10">
          <div className="relative w-48 h-48 flex items-center justify-center">
            {/* Outer Glow */}
            <motion.div 
              animate={{ 
                scale: [1, 1.05, 1],
                rotate: [0, 90, 180, 270, 360]
              }}
              transition={{ 
                duration: 10, 
                repeat: Infinity,
                ease: "linear" 
              }}
              className="absolute inset-0 rounded-full bg-gradient-to-tr from-[#ccff00]/30 to-[#e0b0ff]/30 blur-2xl"
            />
            
            {/* Inner Orb */}
            <motion.div 
              animate={{ 
                borderRadius: [
                  "60% 40% 30% 70% / 60% 30% 70% 40%",
                  "30% 70% 70% 30% / 30% 30% 70% 70%",
                  "60% 40% 30% 70% / 60% 30% 70% 40%"
                ],
                rotate: [0, -180, -360]
              }}
              transition={{ 
                duration: 8, 
                repeat: Infinity,
                ease: "linear" 
              }}
              className="absolute w-40 h-40 bg-gradient-to-br from-[#ccff00] via-[#0a0a0a] to-[#e0b0ff] shadow-[inset_0_0_50px_rgba(204,255,0,0.5)] border border-white/10 backdrop-blur-3xl"
              style={{
                boxShadow: 'inset 20px 20px 40px rgba(224, 176, 255, 0.4), inset -20px -20px 40px rgba(204, 255, 0, 0.4), 0 0 40px rgba(224, 176, 255, 0.2)'
              }}
            />

            {/* Core */}
            <div className="absolute w-16 h-16 bg-black rounded-full shadow-[0_0_30px_rgba(255,255,255,0.1)] border border-white/5 flex items-center justify-center z-10">
              <Sparkles className="w-6 h-6 text-[#e0b0ff] opacity-80" />
            </div>
          </div>
        </div>

        {/* Bento Box Layout */}
        <div className="px-4 pb-6 z-10 flex flex-col gap-3">
          
          {/* Row 1 */}
          <div className="grid grid-cols-2 gap-3">
            {/* Tile 1 */}
            <div className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-3xl p-5 flex flex-col justify-between aspect-square group hover:bg-white/10 transition-colors cursor-pointer">
              <div className="w-10 h-10 rounded-2xl bg-[#ccff00]/10 flex items-center justify-center text-[#ccff00]">
                <Zap className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xs text-gray-400 mb-1">System Status</p>
                <p className="text-lg font-medium">Optimal</p>
              </div>
            </div>

            {/* Tile 2 */}
            <div className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-3xl p-5 flex flex-col justify-between aspect-square group hover:bg-white/10 transition-colors cursor-pointer">
              <div className="w-10 h-10 rounded-2xl bg-[#e0b0ff]/10 flex items-center justify-center text-[#e0b0ff]">
                <Calendar className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xs text-gray-400 mb-1">Next Meeting</p>
                <p className="text-lg font-medium">10:30 AM</p>
              </div>
            </div>
          </div>

          {/* Row 2: Wide Tile */}
          <div className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-3xl p-5 flex items-center justify-between group hover:bg-white/10 transition-colors cursor-pointer">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#ccff00]/20 to-[#e0b0ff]/20 flex items-center justify-center border border-white/5">
                <Code className="w-5 h-5 text-white" />
              </div>
              <div>
                <p className="text-sm font-medium">Code Assistant</p>
                <p className="text-xs text-gray-400">Ready for pair programming</p>
              </div>
            </div>
            <ChevronRight className="w-5 h-5 text-gray-500 group-hover:text-white transition-colors" />
          </div>

          {/* Bottom Action Bar */}
          <div className="mt-2 flex items-center gap-3">
            <button className="w-14 h-14 rounded-full bg-white/5 backdrop-blur-xl border border-white/10 flex items-center justify-center text-gray-400 hover:text-white hover:bg-white/10 transition-all">
              <Command className="w-6 h-6" />
            </button>
            
            <button 
              onClick={() => setIsListening(!isListening)}
              className={`flex-1 h-14 rounded-full flex items-center justify-center gap-2 font-medium transition-all ${
                isListening 
                  ? 'bg-[#ccff00] text-black shadow-[0_0_30px_rgba(204,255,0,0.3)]' 
                  : 'bg-white text-black hover:bg-gray-200'
              }`}
            >
              {isListening ? (
                <>
                  <div className="flex gap-1 items-center h-4">
                    <motion.div animate={{ height: [8, 16, 8] }} transition={{ repeat: Infinity, duration: 0.8 }} className="w-1 bg-black rounded-full" />
                    <motion.div animate={{ height: [12, 24, 12] }} transition={{ repeat: Infinity, duration: 0.8, delay: 0.2 }} className="w-1 bg-black rounded-full" />
                    <motion.div animate={{ height: [8, 16, 8] }} transition={{ repeat: Infinity, duration: 0.8, delay: 0.4 }} className="w-1 bg-black rounded-full" />
                  </div>
                  <span>Listening...</span>
                </>
              ) : (
                <>
                  <Mic className="w-5 h-5" />
                  <span>Tap to Speak</span>
                </>
              )}
            </button>
          </div>

        </div>
      </div>
    </div>
  );
}
