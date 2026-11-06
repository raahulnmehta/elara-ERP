import React, { useState, useEffect } from 'react';
import {
  ShieldCheck,
  Lock,
  AlertTriangle,
  Globe,
  Copy,
  Check,
  ExternalLink,
  ArrowRight,
  RefreshCw,
  Info,
} from 'lucide-react';
import {
  loginWithGoogle,
  loginWithGoogleRedirect,
  checkRedirectResult,
  formatAuthErrorMessage,
  AuthErrorInfo,
} from '../../firebase/config';
import firebaseConfig from '../../../firebase-applet-config.json';

interface LoginPageProps {
  onLoginSuccess: () => void;
  initialError?: string | null;
}

export function LoginPage({ onLoginSuccess, initialError }: LoginPageProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [isRedirecting, setIsRedirecting] = useState(false);
  const [authError, setAuthError] = useState<AuthErrorInfo | null>(
    initialError ? formatAuthErrorMessage(initialError) : null
  );
  const [copied, setCopied] = useState(false);

  const currentHostname = typeof window !== 'undefined' ? window.location.hostname : 'elaraliving-erp.vercel.app';

  // Check for incoming redirect authentication results or redirect errors on mount
  useEffect(() => {
    let isMounted = true;
    checkRedirectResult()
      .then((cred) => {
        if (isMounted && cred?.user) {
          onLoginSuccess();
        }
      })
      .catch((err) => {
        if (isMounted) {
          console.error('Redirect sign-in failure detected:', err);
          setAuthError(formatAuthErrorMessage(err));
        }
      });

    return () => {
      isMounted = false;
    };
  }, [onLoginSuccess]);

  // Standard Popup Sign-In (with automatic fallback to redirect if popup is blocked)
  const handleGoogleSignInPopup = async () => {
    setIsLoading(true);
    setAuthError(null);
    try {
      const result = await loginWithGoogle(true);
      if (result?.user) {
        onLoginSuccess();
      }
    } catch (err: any) {
      console.error('Login error:', err);
      setAuthError(formatAuthErrorMessage(err));
    } finally {
      setIsLoading(false);
    }
  };

  // Direct Redirect Sign-In
  const handleGoogleSignInRedirect = async () => {
    setIsRedirecting(true);
    setAuthError(null);
    try {
      await loginWithGoogleRedirect();
    } catch (err: any) {
      console.error('Redirect init error:', err);
      setAuthError(formatAuthErrorMessage(err));
      setIsRedirecting(false);
    }
  };

  const handleCopyHostname = () => {
    navigator.clipboard.writeText(currentHostname);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  return (
    <div className="min-h-screen bg-[#080d1a] text-slate-100 flex flex-col justify-between p-4 sm:p-6 antialiased selection:bg-amber-500 selection:text-slate-950">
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
      <main className="relative z-10 max-w-lg w-full mx-auto my-8 bg-[#0c1427]/95 border border-slate-800 rounded-2xl p-6 sm:p-8 shadow-2xl backdrop-blur-md">
        <div className="text-center space-y-2 mb-6">
          <span className="inline-block px-3 py-1 bg-amber-500/10 text-amber-400 border border-amber-500/20 rounded-full text-[11px] font-semibold tracking-wider uppercase">
            Internal Enterprise Portal
          </span>
          <h2 className="text-2xl font-serif font-bold text-white tracking-tight">Staff Authentication</h2>
          <p className="text-xs text-slate-400 leading-relaxed max-w-sm mx-auto">
            Authorized single sign-on for designers, store managers, procurement teams, and project engineers.
          </p>
        </div>

        {/* Specialized Diagnostic Banner for auth/unauthorized-domain */}
        {authError?.isUnauthorizedDomain && (
          <div className="mb-6 p-4 bg-amber-500/10 border border-amber-500/30 rounded-xl text-left space-y-3">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
              <div>
                <h4 className="text-xs font-bold text-amber-300 uppercase tracking-wide">
                  Domain Not Authorized in Firebase Console
                </h4>
                <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                  Firebase Authentication has blocked login because the current domain{' '}
                  <code className="px-1.5 py-0.5 bg-slate-900 border border-slate-700 text-amber-300 rounded font-mono text-[11px]">
                    {currentHostname}
                  </code>{' '}
                  is not yet on the authorized OAuth domains list for project{' '}
                  <strong className="text-white font-mono">{firebaseConfig.projectId}</strong>.
                </p>
              </div>
            </div>

            <div className="p-3 bg-slate-900/90 rounded-lg border border-slate-800 text-[11px] space-y-2">
              <div className="font-semibold text-slate-200 flex items-center justify-between">
                <span>How to authorize this domain (1 minute):</span>
                <button
                  onClick={handleCopyHostname}
                  className="inline-flex items-center gap-1 px-2 py-0.5 bg-slate-800 hover:bg-slate-700 text-amber-400 border border-slate-700 rounded text-[10px] transition-colors"
                  title="Copy hostname to clipboard"
                >
                  {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                  <span>{copied ? 'Copied!' : 'Copy Domain'}</span>
                </button>
              </div>
              <ol className="list-decimal list-inside space-y-1 text-slate-400 text-[10px] leading-relaxed">
                <li>
                  Open{' '}
                  <a
                    href={`https://console.firebase.google.com/project/${firebaseConfig.projectId}/authentication/settings`}
                    target="_blank"
                    rel="noreferrer"
                    className="text-amber-400 underline hover:text-amber-300 inline-flex items-center gap-0.5"
                  >
                    Firebase Console &gt; Authentication &gt; Settings
                    <ExternalLink className="w-2.5 h-2.5 ml-0.5 inline" />
                  </a>
                </li>
                <li>
                  Scroll down to the <strong>&quot;Authorized domains&quot;</strong> section and click <strong>&quot;Add domain&quot;</strong>.
                </li>
                <li>
                  Paste <strong className="text-amber-300 font-mono">{currentHostname}</strong> and click <strong>Save</strong>.
                </li>
                <li>Return here and click Sign In below.</li>
              </ol>
            </div>
          </div>
        )}

        {/* General Error Alert */}
        {authError && !authError.isUnauthorizedDomain && (
          <div className="mb-6 p-3.5 bg-rose-500/10 border border-rose-500/30 text-rose-300 rounded-xl text-xs space-y-1">
            <div className="flex items-center gap-2 font-semibold text-rose-200">
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
              <span>{authError.title}</span>
            </div>
            <p className="text-slate-300 pl-6 leading-relaxed text-[11px]">{authError.message}</p>
            {authError.recommendedAction && (
              <p className="text-amber-300/90 pl-6 text-[10px] font-medium pt-1">
                Recommendation: {authError.recommendedAction}
              </p>
            )}
          </div>
        )}

        {/* Primary and Secondary Sign-In Actions */}
        <div className="space-y-3">
          <button
            onClick={handleGoogleSignInPopup}
            disabled={isLoading || isRedirecting}
            className="w-full py-3.5 px-4 bg-white hover:bg-slate-100 text-slate-900 font-bold text-xs rounded-xl transition-all shadow-md flex items-center justify-center gap-3 active:scale-[0.99] disabled:opacity-50 cursor-pointer"
          >
            {isLoading ? (
              <RefreshCw className="w-4 h-4 animate-spin text-slate-700" />
            ) : (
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
            )}
            <span>
              {isLoading
                ? 'Connecting to Google Identity...'
                : 'Sign In with Google Account'}
            </span>
          </button>

          {/* Fallback Redirect Option for popup-blocked / mobile environments */}
          <div className="pt-2 text-center">
            <button
              onClick={handleGoogleSignInRedirect}
              disabled={isLoading || isRedirecting}
              className="inline-flex items-center gap-1.5 text-[11px] text-slate-400 hover:text-amber-400 transition-colors font-medium cursor-pointer disabled:opacity-50"
            >
              {isRedirecting ? (
                <>
                  <RefreshCw className="w-3 h-3 animate-spin" />
                  <span>Redirecting to Google Sign-In...</span>
                </>
              ) : (
                <>
                  <span>Having popup issues? Use Full-Page Redirect</span>
                  <ArrowRight className="w-3 h-3" />
                </>
              )}
            </button>
          </div>
        </div>

        {/* Security & Initial Admin Policy */}
        <div className="mt-8 pt-6 border-t border-slate-800/80 space-y-3 text-[11px] text-slate-400 leading-normal">
          <div className="flex items-start gap-2">
            <Lock className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
            <span>
              <strong>Closed Registration Policy:</strong> Public self-signup is disabled. Employee accounts must be invited by an authorized administrator.
            </span>
          </div>

          <div className="p-3 bg-slate-900/80 rounded-lg border border-slate-800/80 text-[10px] font-mono text-slate-400 space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-amber-400 font-bold">BOOTSTRAP SUPER ADMIN:</span>
              <span className="text-[9px] px-1.5 py-0.2 bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 rounded">
                Verified
              </span>
            </div>
            <p className="text-slate-300">
              Signing in with <strong className="text-amber-200">furniturelanesindia@gmail.com</strong> initializes Super Admin ownership without hardcoded credentials.
            </p>
          </div>

          {/* Project Environment Details */}
          <div className="flex items-center justify-between text-[10px] text-slate-500 font-mono pt-1">
            <span className="flex items-center gap-1">
              <Globe className="w-3 h-3 text-slate-600" />
              <span>Project: {firebaseConfig.projectId}</span>
            </span>
            <span className="text-slate-600">Auth: {firebaseConfig.authDomain}</span>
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
