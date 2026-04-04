import { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { loginWithEmail, registerWithEmail, signInWithGoogle } from '../firebase';

export default function LoginView({ onLogin }: { onLogin: () => void }) {
  const [loading, setLoading] = useState(false);
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      if (isLogin) {
        await loginWithEmail(email, password);
      } else {
        await registerWithEmail(email, password);
      }
      onLogin();
    } catch (err: any) {
      setError(err.message || 'Authentication failed');
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setLoading(true);
    setError('');
    try {
      await signInWithGoogle();
      onLogin();
    } catch (err: any) {
      setError(err.message || 'Google login failed');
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
          className="relative w-full aspect-square max-w-[250px] md:max-w-[350px] flex items-center justify-center"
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
            className="relative z-20 w-48 h-48 md:w-64 md:h-64 rounded-full overflow-hidden liquid-glass-strong p-2 shadow-[0_0_60px_rgba(129,236,255,0.2)]"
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
          className="text-center mt-4 space-y-2 max-w-2xl"
        >
          <h1 className="font-headline text-4xl md:text-5xl font-bold tracking-tight text-transparent bg-clip-text bg-gradient-to-b from-gray-900 to-gray-600 leading-[1.1]">
            Ethereal Intelligence
          </h1>
          <p className="text-gray-600 text-base md:text-lg font-medium leading-relaxed px-4">
            Your personal AI companion for limitless creativity and productivity.
          </p>
        </motion.div>
      </section>

      {/* Interaction Area */}
      <motion.footer 
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.8, delay: 0.4, ease: "easeOut" }}
        className="relative z-10 w-full max-w-md space-y-8 mt-8"
      >
        <div className="flex flex-col gap-4 p-6 rounded-[2rem] bg-white/80 backdrop-blur-2xl shadow-xl border border-gray-200">
          <AnimatePresence mode="wait">
            <motion.form 
              key={isLogin ? 'login' : 'register'}
              initial={{ opacity: 0, x: isLogin ? -20 : 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: isLogin ? 20 : -20 }}
              transition={{ duration: 0.3 }}
              onSubmit={handleEmailAuth}
              className="flex flex-col gap-4"
            >
              <h2 className="text-2xl font-bold text-gray-800 mb-2 text-center">
                {isLogin ? 'Welcome Back' : 'Create Account'}
              </h2>
              
              {error && (
                <div className="p-3 bg-red-50 text-red-600 text-sm rounded-xl border border-red-100 text-center">
                  {error}
                </div>
              )}

              <input
                type="email"
                placeholder="Email address"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-white/50 focus:bg-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all"
              />
              
              <input
                type="password"
                placeholder="Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-white/50 focus:bg-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all"
              />

              <motion.button 
                whileHover={{ scale: 1.02, filter: "brightness(1.05)" }}
                whileTap={{ scale: 0.98 }}
                type="submit"
                disabled={loading}
                className="relative overflow-hidden text-white font-bold text-lg py-3 px-10 rounded-xl w-full transition-all disabled:opacity-50 group mt-2"
                style={{ 
                  background: 'linear-gradient(135deg, #3b82f6 0%, #8b5cf6 100%)',
                  boxShadow: '0 10px 30px rgba(59, 130, 246, 0.3)'
                }}
              >
                <span className="relative z-10 flex items-center justify-center gap-2">
                  {loading ? (
                    <>
                      <motion.div animate={{ rotate: 360 }} transition={{ duration: 1, repeat: Infinity, ease: "linear" }} className="w-5 h-5 border-2 border-white border-t-transparent rounded-full" />
                      Processing...
                    </>
                  ) : (isLogin ? 'Log In' : 'Sign Up')}
                </span>
              </motion.button>
            </motion.form>
          </AnimatePresence>

          <div className="relative flex items-center py-2">
            <div className="flex-grow border-t border-gray-200"></div>
            <span className="flex-shrink-0 mx-4 text-gray-400 text-sm">or</span>
            <div className="flex-grow border-t border-gray-200"></div>
          </div>

          <button
            onClick={handleGoogleLogin}
            disabled={loading}
            className="flex items-center justify-center gap-3 w-full py-3 px-4 bg-white border border-gray-200 rounded-xl hover:bg-gray-50 transition-colors text-gray-700 font-medium disabled:opacity-50"
          >
            <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" alt="Google" className="w-5 h-5" />
            Continue with Google
          </button>
          
          <button 
            onClick={() => { setIsLogin(!isLogin); setError(''); }}
            disabled={loading}
            className="flex items-center justify-center gap-2 text-gray-600 font-medium py-2 w-full transition-colors hover:text-blue-600 disabled:opacity-50 mt-2 text-sm"
          >
            <span>{isLogin ? "Don't have an account?" : "Already have an account?"}</span>
            <span className="text-blue-600 underline underline-offset-4">{isLogin ? "Sign Up" : "Log In"}</span>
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
