import React, { useState } from 'react';
import { LogIn, ShieldCheck, Lock, Sparkles, Building2, CheckCircle2 } from 'lucide-react';
import { loginWithGoogle } from '../../firebase/config';

interface LoginPageProps {
  onLoginSuccess: () => void;
}

export function LoginPage({ onLoginSuccess }: LoginPageProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const handleGoogleSignIn = async () => {
    setIsLoading(true);
    setErrorMessage('');
    try {
      await loginWithGoogle();
      onLoginSuccess();
    } catch (err: any) {
      console.error('Login error:', err);
      setErrorMessage(err.message || 'Google Sign-in failed. Please check popup permissions.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#080d1a] text-slate-100 flex flex-col justify-between p-6 antialiased selection:bg-amber-500 selection:text-slate-950">
      {/* Background architectural aura */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden">
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-[600px] h-[600px] bg-amber-500/5 rounded-full blur-3xl" />
        <div className="absolute bottom-10 right-10 w-[400px] h-[400px] bg-blue-500/5 rounded-full blur-3xl" />
      </div>

      {/* Top Navbar */}
      <header className="relative z-10 max-w-6xl w-full mx-auto flex items-center justify-between py-4 border-b border-slate-800/60">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-amber-500 to-amber-700 flex items-center justify-center text-slate-950 font-serif font-black text-xl shadow-lg shadow-amber-950/40">
            E
          </div>
          <div>
            <h1 className="font-serif font-bold text-white tracking-widest text-base">ELARA LIVING</h1>
            <p className="text-[10px] text-amber-400 font-sans tracking-widest uppercase font-semibold">
              Interior Design &amp; Modular Living ERP
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs text-slate-400 font-mono">
          <ShieldCheck className="w-4 h-4 text-emerald-400" />
          <span className="hidden sm:inline">Zero-Trust Protected</span>
        </div>
      </header>

      {/* Center Hero & Login Box */}
      <main className="relative z-10 max-w-md w-full mx-auto my-12 bg-[#0c1427]/90 border border-slate-800 rounded-2xl p-8 shadow-2xl backdrop-blur-md">
        <div className="text-center space-y-2 mb-8">
          <span className="inline-block px-3 py-1 bg-amber-500/10 text-amber-400 border border-amber-500/20 rounded-full text-[11px] font-semibold tracking-wider uppercase">
            Internal Enterprise Portal
          </span>
          <h2 className="text-2xl font-serif font-bold text-white tracking-tight">Staff Authentication</h2>
          <p className="text-xs text-slate-400 leading-relaxed max-w-xs mx-auto">
            Authorized access for architects, design partners, store managers and project execution engineers.
          </p>
        </div>

        {errorMessage && (
          <div className="mb-6 p-3 bg-rose-500/10 border border-rose-500/30 text-rose-300 rounded-xl text-xs flex items-start gap-2">
            <span className="text-rose-400 font-bold">✕</span>
            <span>{errorMessage}</span>
          </div>
        )}

        <div className="space-y-4">
          <button
            onClick={handleGoogleSignIn}
            disabled={isLoading}
            className="w-full py-3 px-4 bg-white hover:bg-slate-100 text-slate-900 font-bold text-xs rounded-xl transition-all shadow-md flex items-center justify-center gap-3 active:scale-[0.99]"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24">
              <path
                fill="#4285F4"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              />
              <path
                fill="#34A853"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              />
              <path
                fill="#FBBC05"
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
              />
              <path
                fill="#EA4335"
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
              />
            </svg>
            <span>{isLoading ? 'Verifying Credentials...' : 'Sign In with Google Account'}</span>
          </button>
        </div>

        {/* Security & Initial Admin Policy */}
        <div className="mt-8 pt-6 border-t border-slate-800/80 space-y-3 text-[11px] text-slate-400 leading-normal">
          <div className="flex items-start gap-2">
            <Lock className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
            <span>
              <strong>Closed Registration Policy:</strong> Public sign-up is disabled. Accounts must be pre-invited by an authorized administrator.
            </span>
          </div>

          <div className="p-3 bg-slate-900/80 rounded-lg border border-slate-800/80 text-[10px] font-mono text-slate-400">
            <span className="text-amber-400 font-bold block mb-1">INITIAL ADMIN BOOTSTRAP:</span>
            Signing in with <strong className="text-slate-200">furniturelanesindia@gmail.com</strong> initializes Super Admin ownership without hardcoded credentials.
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="relative z-10 max-w-6xl w-full mx-auto py-4 border-t border-slate-800/60 flex flex-col sm:flex-row items-center justify-between text-xs text-slate-500 gap-2">
        <div>&copy; {new Date().getFullYear()} Elara Living India Pvt. Ltd. All rights reserved.</div>
        <div className="flex items-center gap-4 text-[11px]">
          <span>Indiranagar • Whitefield • Jubilee Hills • Gurgaon</span>
        </div>
      </footer>
    </div>
  );
}
