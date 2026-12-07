import React, { useState } from 'react';
import { 
  Sparkles, 
  ExternalLink, 
  ShieldCheck, 
  Bot, 
  ArrowRight, 
  Lock, 
  CheckCircle2, 
  RefreshCw,
  Mail,
  KeyRound,
  Eye,
  EyeOff
} from 'lucide-react';
import { SecretIndicator } from '../components/SecretIndicator';
import { api } from '../lib/api';
import { supabase, getDeviceIdentifier } from '../lib/supabase';

interface MobileWelcomeViewProps {
  onOpenBrowserLogin: () => void;
  onAuthenticated: (user: any) => void;
  isWaitingForCallback?: boolean;
}

export const MobileWelcomeView: React.FC<MobileWelcomeViewProps> = ({
  onOpenBrowserLogin,
  onAuthenticated,
  isWaitingForCallback = false,
}) => {
  const [opening, setOpening] = useState(false);
  const [showInAppLogin, setShowInAppLogin] = useState(false);

  // In-app direct login state
  const [email, setEmail] = useState('thoufikurrahaman@gmail.com');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const device = getDeviceIdentifier();

  const handleInAppLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password) {
      setError('Please enter your password.');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const res = await api.login({
        email,
        password,
        device_name: device.name,
        device_type: device.type,
        device_identifier: device.id,
      });

      if (res.conflict) {
        // Auto force-switch device
        const forceRes = await api.forceLogin({
          email,
          password,
          device_name: device.name,
          device_type: device.type,
          device_identifier: device.id,
        });
        if (forceRes.status === 'success') {
          localStorage.setItem('chatpilot_access_token', forceRes.session?.access_token || '');
          localStorage.setItem('chatpilot_user', JSON.stringify(forceRes.user));
          onAuthenticated(forceRes.user);
          return;
        }
      }

      if (res.status === 'success') {
        localStorage.setItem('chatpilot_access_token', res.session?.access_token || '');
        localStorage.setItem('chatpilot_user', JSON.stringify(res.user));
        onAuthenticated(res.user);
        return;
      }
    } catch (err: any) {
      console.warn('[MobileWelcomeView] api.login failed, trying direct Supabase fallback:', err.message);
      try {
        const { data: supaData, error: supaErr } = await supabase.auth.signInWithPassword({
          email,
          password
        });
        if (supaErr) throw supaErr;
        if (supaData?.user && supaData?.session) {
          const directUser = {
            id: supaData.user.id,
            email: supaData.user.email,
            name:
              supaData.user.user_metadata?.full_name ||
              supaData.user.user_metadata?.name ||
              supaData.user.email?.split('@')[0] ||
              'Thoufikur',
          };
          localStorage.setItem('chatpilot_access_token', supaData.session.access_token);
          if (supaData.session.refresh_token) {
            localStorage.setItem('chatpilot_refresh_token', supaData.session.refresh_token);
          }
          localStorage.setItem('chatpilot_user', JSON.stringify(directUser));
          onAuthenticated(directUser);
          return;
        }
      } catch (directErr: any) {
        setError(directErr.message || err.message || 'Login failed. Please check your password.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleBrowserClick = () => {
    setOpening(true);
    onOpenBrowserLogin();
    setTimeout(() => setOpening(false), 3000);
  };

  return (
    <div className="min-h-screen w-full bg-[#0B0B0D] text-[#F4F0EB] flex flex-col justify-between p-6 relative overflow-hidden select-none">
      {/* Subtle top obsidian-crimson ambiance */}
      <div className="absolute -top-40 left-1/2 -translate-x-1/2 w-[360px] h-[220px] rounded-full bg-[#C51F3A]/[0.09] blur-[100px] pointer-events-none" />

      {/* Top Bar */}
      <div className="flex items-center justify-between z-10 pt-2">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-[#C51F3A] text-[#F4F0EB] flex items-center justify-center shadow-[0_2px_12px_rgba(197,31,58,0.35)]">
            <Bot className="w-4 h-4" />
          </div>
          <span className="font-serif font-semibold text-base tracking-tight text-[#F4F0EB]">
            ChatPilot AI
          </span>
        </div>
        <SecretIndicator compact />
      </div>

      {/* Center Hero & Branding or In-App Form */}
      <div className="flex-1 flex flex-col items-center justify-center text-center max-w-sm mx-auto my-auto z-10 py-6 w-full">
        {/* Brand Emblem */}
        <div className="relative mb-5">
          <div className="w-16 h-16 rounded-2xl bg-[#151518] border border-white/[0.1] text-[#F4F0EB] flex items-center justify-center shadow-[0_12px_32px_rgba(0,0,0,0.6)]">
            <Sparkles className="w-7 h-7 text-[#C51F3A]" />
          </div>
          <div className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-[#263024] border border-[#334434] flex items-center justify-center">
            <ShieldCheck className="w-3 h-3 text-[#9BC49E]" />
          </div>
        </div>

        {/* Title */}
        <h1 className="font-serif text-3xl font-semibold tracking-[-0.02em] text-[#F4F0EB] mb-1.5 leading-tight">
          Welcome to <span className="italic text-[#C51F3A]">ChatPilot AI</span>
        </h1>
        <p className="font-sans text-xs text-[#96939A] leading-relaxed mb-6 px-2">
          Personal AI Companion for WhatsApp &amp; Conversation Intelligence.
        </p>

        {showInAppLogin ? (
          /* Direct In-App Login Form */
          <form onSubmit={handleInAppLogin} className="w-full space-y-3.5 text-left bg-[#151518] border border-white/[0.08] rounded-2xl p-5">
            {error && (
              <div className="p-2.5 bg-[#C51F3A]/15 border border-[#C51F3A]/35 rounded-xl text-xs text-[#F28B9C] text-center font-sans">
                {error}
              </div>
            )}

            <div className="space-y-1.5">
              <label className="font-mono text-[10px] text-[#96939A] uppercase font-semibold tracking-wider">
                Account Email
              </label>
              <div className="relative flex items-center">
                <Mail className="w-4 h-4 text-[#6B6870] absolute left-3.5 pointer-events-none" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@company.com"
                  className="w-full pl-10 pr-3 py-2.5 bg-[#101013] border border-white/[0.1] rounded-xl text-xs text-[#F4F0EB] placeholder-[#6B6870] focus:outline-none focus:border-[#C51F3A]"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="font-mono text-[10px] text-[#96939A] uppercase font-semibold tracking-wider">
                Master Password
              </label>
              <div className="relative flex items-center">
                <KeyRound className="w-4 h-4 text-[#6B6870] absolute left-3.5 pointer-events-none" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full pl-10 pr-10 py-2.5 bg-[#101013] border border-white/[0.1] rounded-xl text-xs text-[#F4F0EB] placeholder-[#6B6870] focus:outline-none focus:border-[#C51F3A]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 text-[#96939A] hover:text-[#F4F0EB]"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 px-4 rounded-xl bg-[#C51F3A] hover:bg-[#D62845] active:scale-[0.99] text-[#F4F0EB] font-sans text-sm font-semibold shadow-[0_2px_14px_rgba(197,31,58,0.3)] flex items-center justify-center gap-2 transition disabled:opacity-60"
            >
              {loading ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Signing In...</span>
                </>
              ) : (
                <>
                  <span>Sign In to Workspace</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setShowInAppLogin(false)}
              className="w-full py-1.5 text-center font-mono text-[11px] text-[#96939A] hover:text-[#F4F0EB] transition"
            >
              ← Back to Overview
            </button>
          </form>
        ) : (
          /* Primary Welcome Options */
          <div className="w-full space-y-3">
            <button
              type="button"
              onClick={() => setShowInAppLogin(true)}
              className="w-full py-3.5 px-5 rounded-xl bg-[#C51F3A] hover:bg-[#D62845] active:scale-[0.99] text-[#F4F0EB] font-sans text-sm font-semibold shadow-[0_2px_16px_rgba(197,31,58,0.32)] flex items-center justify-center gap-2 transition group"
            >
              <span>Sign In with Email &amp; Password</span>
              <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
            </button>

            <button
              type="button"
              onClick={handleBrowserClick}
              disabled={opening}
              className="w-full py-3 px-5 rounded-xl bg-[#151518] border border-white/[0.1] hover:bg-[#1B1B20] active:scale-[0.99] text-[#F4F0EB] font-sans text-xs font-semibold flex items-center justify-center gap-2 transition"
            >
              {opening ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin text-[#C51F3A]" />
                  <span>Opening System Browser...</span>
                </>
              ) : isWaitingForCallback ? (
                <>
                  <ExternalLink className="w-4 h-4 text-[#C51F3A]" />
                  <span>Re-open Browser Sign-In</span>
                </>
              ) : (
                <>
                  <ExternalLink className="w-4 h-4 text-[#96939A]" />
                  <span>Continue with Browser (Google / GitHub)</span>
                </>
              )}
            </button>

            {isWaitingForCallback && (
              <div className="p-3.5 rounded-xl bg-[#292115] border border-[#4A3921] text-[#DFAC5C] text-xs font-mono">
                <p className="flex items-center justify-center gap-1.5 font-semibold mb-0.5">
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  Awaiting browser authentication...
                </p>
                <p className="text-[10px] text-[#DFAC5C]/80">
                  Complete sign-in in Chrome and you will automatically return here.
                </p>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Bottom Footer & Security Message */}
      <div className="text-center z-10 space-y-2 pb-1 max-w-xs mx-auto">
        <p className="font-mono text-[10px] text-[#96939A] flex items-center justify-center gap-1.5 leading-normal">
          <Lock className="w-3 h-3 text-[#6E9A74] shrink-0" />
          <span>Connected to Supabase Cloud &amp; ChatPilot API.</span>
        </p>
      </div>
    </div>
  );
};
