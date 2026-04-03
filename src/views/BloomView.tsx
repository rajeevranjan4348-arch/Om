import React, { useState } from 'react';
import { Sparkles, Download, Wand2, BookOpen, ArrowRight, Twitter, Linkedin, Instagram, Menu, X } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';

export default function BloomView() {
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  return (
    <div className="relative min-h-screen w-full overflow-hidden font-['Poppins'] bg-black text-white selection:bg-white/30 flex flex-row">
      {/* Background Video */}
      <video
        autoPlay
        loop
        muted
        playsInline
        className="absolute inset-0 w-full h-full object-cover z-0"
        src="https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20260315_073750_51473149-4350-4920-ae24-c8214286f323.mp4"
      />

      {/* Content Overlay */}
      <div className="relative z-10 flex flex-row min-h-screen w-full p-4 lg:p-6 gap-6">
        
        {/* Left Panel */}
        <div className="relative w-full lg:w-[52%] flex flex-col">
          <div className="absolute inset-0 liquid-glass-strong rounded-3xl z-0"></div>
          
          <div className="relative z-10 flex flex-col h-full p-6 lg:p-10">
            {/* Nav */}
            <nav className="flex items-center justify-between w-full relative">
              <div className="flex items-center gap-3">
                <img src="/logo.png" alt="Logo" className="w-8 h-8 object-contain" onError={(e) => { e.currentTarget.style.display = 'none'; e.currentTarget.nextElementSibling?.classList.remove('hidden'); }} />
                <div className="w-8 h-8 rounded-full bg-white/10 hidden items-center justify-center overflow-hidden">
                  <Sparkles className="w-4 h-4 text-white" />
                </div>
                <span className="font-semibold text-2xl tracking-tighter text-white">bloom</span>
              </div>
              <div className="relative">
                <button 
                  onClick={() => setIsMenuOpen(!isMenuOpen)}
                  className="liquid-glass px-4 py-2 rounded-full flex items-center gap-2 hover:scale-105 transition-transform active:scale-95 z-50 relative"
                >
                  <span className="text-sm font-medium">{isMenuOpen ? 'Close' : 'Menu'}</span>
                  {isMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
                </button>

                <AnimatePresence>
                  {isMenuOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: -10, scale: 0.95 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: -10, scale: 0.95 }}
                      transition={{ duration: 0.2, ease: "easeOut" }}
                      className="absolute right-0 top-full mt-2 w-48 liquid-glass-strong rounded-2xl p-2 flex flex-col gap-1 z-40 origin-top-right"
                    >
                      {['About Bloom', 'Features', 'Contact Us', 'Sign Up'].map((item) => (
                        <button 
                          key={item}
                          className="text-left px-4 py-2.5 text-sm font-medium text-white/80 hover:text-white hover:bg-white/10 rounded-xl transition-colors"
                          onClick={() => setIsMenuOpen(false)}
                        >
                          {item}
                        </button>
                      ))}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </nav>

            {/* Hero Center */}
            <div className="flex-1 flex flex-col justify-center items-start mt-12 lg:mt-0">
              <img src="/logo.png" alt="Logo Large" className="w-20 h-20 object-contain mb-8" onError={(e) => { e.currentTarget.style.display = 'none'; e.currentTarget.nextElementSibling?.classList.remove('hidden'); }} />
              <div className="w-20 h-20 rounded-full bg-white/10 hidden items-center justify-center mb-8 overflow-hidden">
                <Sparkles className="w-10 h-10 text-white" />
              </div>
              
              <h1 className="text-6xl lg:text-7xl font-medium tracking-[-0.05em] text-white leading-[1.1] mb-10">
                Innovating the <br />
                <span className="font-['Source_Serif_4'] italic text-white/80 font-normal">spirit of bloom</span> AI
              </h1>

              <button className="liquid-glass-strong rounded-full pl-6 pr-2 py-2 flex items-center gap-4 hover:scale-105 active:scale-95 transition-transform group mb-12">
                <span className="font-medium">Explore Now</span>
                <div className="w-7 h-7 rounded-full bg-white/15 flex items-center justify-center group-hover:bg-white/25 transition-colors">
                  <Download className="w-4 h-4" />
                </div>
              </button>

              <div className="flex flex-wrap gap-3">
                <span className="liquid-glass rounded-full px-4 py-2 text-xs text-white/80">Artistic Gallery</span>
                <span className="liquid-glass rounded-full px-4 py-2 text-xs text-white/80">AI Generation</span>
                <span className="liquid-glass rounded-full px-4 py-2 text-xs text-white/80">3D Structures</span>
              </div>
            </div>

            {/* Bottom Quote */}
            <div className="mt-12 lg:mt-auto pt-8">
              <div className="text-xs tracking-widest uppercase text-white/50 mb-4">
                VISIONARY DESIGN
              </div>
              <p className="text-xl lg:text-2xl font-medium text-white/90 mb-6">
                "We imagined a realm <span className="font-['Source_Serif_4'] italic font-normal text-white/80">with no ending.</span>"
              </p>
              <div className="flex items-center gap-4">
                <div className="h-[1px] w-8 bg-white/20"></div>
                <span className="text-xs tracking-widest uppercase text-white/60">MARCUS AURELIO</span>
                <div className="h-[1px] w-8 bg-white/20"></div>
              </div>
            </div>
          </div>
        </div>

        {/* Right Panel (Desktop Only) */}
        <div className="hidden lg:flex w-[48%] flex-col">
          {/* Top Bar */}
          <div className="flex items-center justify-between w-full">
            <div className="liquid-glass rounded-full p-1 flex items-center gap-1">
              <a href="#" className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center text-white hover:text-white/80 transition-colors hover:scale-105">
                <Twitter className="w-4 h-4" />
              </a>
              <a href="#" className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center text-white hover:text-white/80 transition-colors hover:scale-105">
                <Linkedin className="w-4 h-4" />
              </a>
              <a href="#" className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center text-white hover:text-white/80 transition-colors hover:scale-105">
                <Instagram className="w-4 h-4" />
              </a>
              <div className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center ml-1">
                <ArrowRight className="w-4 h-4" />
              </div>
            </div>
            
            <button className="liquid-glass w-10 h-10 rounded-full flex items-center justify-center hover:scale-105 transition-transform">
              <Sparkles className="w-5 h-5" />
            </button>
          </div>

          {/* Community Card */}
          <div className="liquid-glass w-56 rounded-3xl p-5 self-end mt-12 hover:scale-105 transition-transform cursor-pointer">
            <h3 className="font-medium text-white mb-1">Enter our ecosystem</h3>
            <p className="text-xs text-white/60 leading-relaxed">
              Join a community of digital botanists and AI artists shaping the future of floral design.
            </p>
          </div>

          {/* Bottom Feature Section */}
          <div className="mt-auto liquid-glass rounded-[2.5rem] p-4 flex flex-col gap-4">
            <div className="flex gap-4">
              <div className="flex-1 liquid-glass rounded-3xl p-5 hover:scale-105 transition-transform cursor-pointer group">
                <div className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center mb-4 group-hover:bg-white/20 transition-colors">
                  <Wand2 className="w-5 h-5" />
                </div>
                <h4 className="font-medium text-white">Processing</h4>
              </div>
              <div className="flex-1 liquid-glass rounded-3xl p-5 hover:scale-105 transition-transform cursor-pointer group">
                <div className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center mb-4 group-hover:bg-white/20 transition-colors">
                  <BookOpen className="w-5 h-5" />
                </div>
                <h4 className="font-medium text-white">Growth Archive</h4>
              </div>
            </div>
            
            <div className="liquid-glass rounded-3xl p-4 flex items-center gap-4 hover:scale-[1.02] transition-transform cursor-pointer group">
              <div className="w-24 h-16 rounded-2xl overflow-hidden bg-white/10 shrink-0">
                <img 
                  src="https://images.unsplash.com/photo-1613143323490-5026010fa25e?auto=format&fit=crop&q=80&w=200&h=150" 
                  alt="Flower thumbnail" 
                  className="w-full h-full object-cover opacity-80 group-hover:opacity-100 transition-opacity"
                />
              </div>
              <div className="flex-1">
                <h4 className="font-medium text-white text-sm mb-1">Advanced Plant Sculpting</h4>
                <p className="text-xs text-white/60">Explore new generative models</p>
              </div>
              <div className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center shrink-0 group-hover:bg-white/20 transition-colors">
                <span className="text-xl font-light">+</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
