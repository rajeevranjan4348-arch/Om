import { useState } from 'react';
import { motion } from 'motion/react';

export default function LoginView({ onLogin }: { onLogin: () => void }) {
  const [loading, setLoading] = useState(false);

  const handleLogin = async () => {
    setLoading(true);
    try {
      await onLogin();
    } catch (err) {
      console.error(err);
      setLoading(false);
    }
  };

  return (
    <div className="relative flex flex-col items-center justify-between min-h-screen px-6 py-12 md:px-12 md:py-20 bg-gray-50 text-gray-900 font-body selection:bg-blue-500/30 antialiased overflow-hidden">
      {/* Background Layers */}
      <div className="fixed inset-0 z-0 bg-gray-50 pointer-events-none">
        <motion.div 
          animate={{ 
            scale: [1, 1.1, 1],
            opacity: [0.3, 0.5, 0.3]
          }}
          transition={{ duration: 8, repeat: Infinity, ease: "easeInOut" }}
          className="absolute top-[-10%] right-[-10%] w-[60%] h-[60%] bg-purple-500/10 blur-[120px] rounded-full"
        />
        <motion.div 
          animate={{ 
            scale: [1, 1.2, 1],
            opacity: [0.2, 0.4, 0.2]
          }}
          transition={{ duration: 10, repeat: Infinity, ease: "easeInOut", delay: 1 }}
          className="absolute bottom-[-5%] left-[-5%] w-[40%] h-[40%] bg-blue-500/10 blur-[100px] rounded-full"
        />
      </div>

      {/* Header / Identity */}
      <motion.header 
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.8, ease: "easeOut" }}
        className="relative z-10 w-full max-w-7xl flex justify-between items-center"
      >
        <div className="flex items-center gap-3">
          <motion.span 
            animate={{ rotate: 360 }}
            transition={{ duration: 20, repeat: Infinity, ease: "linear" }}
            className="material-symbols-outlined text-blue-600 text-3xl" 
            style={{ fontVariationSettings: "'FILL' 1" }}
          >
            blur_on
          </motion.span>
          <span className="font-headline text-lg font-bold tracking-[0.1em] uppercase text-blue-600">Ethereal Intelligence</span>
        </div>
      </motion.header>

      {/* Hero Section / 3D Visualization Placeholder */}
      <section className="relative z-10 flex-1 flex flex-col items-center justify-center w-full max-w-4xl mt-8">
        <motion.div 
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 1, ease: "easeOut" }}
          className="relative w-full aspect-square max-w-[350px] md:max-w-[450px] flex items-center justify-center"
        >
          {/* Abstract Intelligence Orb Render */}
          <motion.div 
            animate={{ scale: [1, 1.05, 1], opacity: [0.5, 0.8, 0.5] }}
            transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
            className="absolute inset-0 rounded-full" 
            style={{ background: 'radial-gradient(circle, rgba(129, 236, 255, 0.2) 0%, rgba(172, 138, 255, 0.1) 50%, transparent 100%)' }}
          />
          <motion.div 
            animate={{ y: [-10, 10, -10] }}
            transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
            className="relative z-20 w-64 h-64 md:w-80 md:h-80 rounded-full overflow-hidden liquid-glass-strong p-2 shadow-[0_0_60px_rgba(129,236,255,0.2)]"
          >
            <img 
              alt="Abstract 3D intelligence orb" 
              className="w-full h-full object-cover mix-blend-screen opacity-90 scale-110 rounded-full" 
              src="https://lh3.googleusercontent.com/aida-public/AB6AXuAhU5ze4dj9_xIBMtR2w-z5W-webJZaJuW_FxT5MI_eTxF9jvKNNwnHTob_t_moW-1raLLbYH-_thkrc6p9gpn5TGCSrIx7o5MlPa-3s5n_5plep-UeKVmy3XQ3pynGTl37jhhWoHVhF76pWTe3c9iT1Vh8UIFjSYL3IudZcymCL4quOpfF4MD-MweU9njtt9Xjjt2CmugHFmvKKjwpuVPLgqMoNxKGCf0DkW_bPQYjblVEdAU038Zqwgk--XGkOPdZhj6fOk8EkQk"
            />
          </motion.div>
          
          {/* Floating Decorative Elements */}
          <motion.div animate={{ y: [-20, 20, -20], x: [-10, 10, -10] }} transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }} className="absolute top-1/4 left-0 w-3 h-3 bg-blue-400 rounded-full blur-[1px] opacity-60"></motion.div>
          <motion.div animate={{ y: [20, -20, 20], x: [10, -10, 10] }} transition={{ duration: 7, repeat: Infinity, ease: "easeInOut" }} className="absolute bottom-1/3 right-4 w-4 h-4 bg-purple-400 rounded-full blur-[2px] opacity-40"></motion.div>
          <motion.div animate={{ scale: [1, 1.5, 1], opacity: [0.2, 0.6, 0.2] }} transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }} className="absolute top-10 right-20 w-1.5 h-1.5 bg-gray-300 rounded-full"></motion.div>
        </motion.div>

        {/* Copy */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.2, ease: "easeOut" }}
          className="text-center mt-8 space-y-4 max-w-2xl"
        >
          <h1 className="font-headline text-5xl md:text-7xl font-bold tracking-tight text-transparent bg-clip-text bg-gradient-to-b from-gray-900 to-gray-600 leading-[1.1]">
            Ethereal Intelligence
          </h1>
          <p className="text-gray-600 text-lg md:text-xl font-medium leading-relaxed px-4">
            Your personal AI companion for limitless creativity and productivity.
          </p>
        </motion.div>
      </section>

      {/* Interaction Area */}
      <motion.footer 
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.8, delay: 0.4, ease: "easeOut" }}
        className="relative z-10 w-full max-w-md space-y-8 mt-12"
      >
        <div className="flex flex-col gap-4 p-6 rounded-[2rem] bg-white/80 backdrop-blur-2xl shadow-xl border border-gray-200">
          {/* Primary Action */}
          <motion.button 
            whileHover={{ scale: 1.02, filter: "brightness(1.05)" }}
            whileTap={{ scale: 0.98 }}
            onClick={handleLogin}
            disabled={loading}
            className="relative overflow-hidden text-white font-bold text-lg py-4 px-10 rounded-xl w-full transition-all disabled:opacity-50 group"
            style={{ 
              background: 'linear-gradient(135deg, #3b82f6 0%, #8b5cf6 100%)',
              boxShadow: '0 10px 30px rgba(59, 130, 246, 0.3)'
            }}
          >
            <span className="relative z-10 flex items-center justify-center gap-2">
              {loading ? (
                <>
                  <motion.div animate={{ rotate: 360 }} transition={{ duration: 1, repeat: Infinity, ease: "linear" }} className="w-5 h-5 border-2 border-on-primary-fixed border-t-transparent rounded-full" />
                  Connecting...
                </>
              ) : 'Get Started'}
            </span>
            {/* Shimmer effect */}
            <motion.div 
              initial={{ x: '-100%' }}
              animate={{ x: '200%' }}
              transition={{ duration: 2, repeat: Infinity, ease: "easeInOut", repeatDelay: 1 }}
              className="absolute inset-0 w-1/2 bg-gradient-to-r from-transparent via-white/40 to-transparent skew-x-12" 
            />
          </motion.button>
          
          {/* Secondary Action */}
          <button 
            onClick={handleLogin}
            disabled={loading}
            className="flex items-center justify-center gap-2 text-gray-700 font-semibold py-3 w-full transition-colors hover:text-blue-600 disabled:opacity-50"
          >
            <span>Already have an account?</span>
            <span className="text-blue-600 underline underline-offset-4">Log In</span>
          </button>
        </div>

        {/* Meta/Policy */}
        <div className="text-center">
          <span className="font-label text-[10px] uppercase tracking-[0.2em] text-gray-400">
            Terms of Neural Service • Privacy Protocol
          </span>
        </div>
      </motion.footer>

      {/* Decorative Corner Gradient */}
      <div className="fixed top-0 left-0 w-full h-px bg-gradient-to-r from-transparent via-blue-500/30 to-transparent pointer-events-none"></div>
    </div>
  );
}
