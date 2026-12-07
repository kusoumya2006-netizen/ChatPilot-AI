import React, { useState, useRef, useEffect } from 'react';
import {
  Lock,
  Mail,
  User,
  Phone,
  Eye,
  EyeOff,
  ArrowRight,
  AlertTriangle,
  CheckCircle2,
  Smartphone,
  Monitor,
  LogOut,
  Sparkles,
  Zap,
  Layers,
  LayoutGrid,
  KeyRound,
  Check
} from 'lucide-react';
import { api } from '../lib/api';
import { supabase, getDeviceIdentifier } from '../lib/supabase';
import { MobileWelcomeView } from './MobileWelcomeView';
import { isNativeApp, openAuthInSystemBrowser } from '../lib/authBrowser';

interface AuthViewProps {
  onAuthenticated: (user: any) => void;
  initialRevocationMessage?: string | null;
}

export const AuthView: React.FC<AuthViewProps> = ({
  onAuthenticated,
  initialRevocationMessage
}) => {
  const [mode, setMode] = useState<'login' | 'register' | 'forgot' | 'link-sent' | 'create-new-password' | 'recovery-success'>('login');

  // Fields
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [resendCooldown, setResendCooldown] = useState(0);

  // New Password fields
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [recoveryToken, setRecoveryToken] = useState<string | null>(null);

  // States
  const [loading, setLoading] = useState(false);
  const [socialLoading, setSocialLoading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(initialRevocationMessage || null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Native Mobile Welcome & Browser Auth State
  const [isNative] = useState(() => isNativeApp());
  const [showDirectLogin, setShowDirectLogin] = useState(false);
  const [isWaitingForCallback, setIsWaitingForCallback] = useState(false);
  const [redirectingToApp, setRedirectingToApp] = useState<string | null>(null);

  // Active Device Conflict Dialog state
  const [conflictModal, setConflictModal] = useState<{
    isOpen: boolean;
    activeDevice: { device_name: string; device_type: string; last_active_at?: string };
    credentials: { email: string; password: string };
  } | null>(null);

  // OAuth Blocked / Setup Required Modal
  const [oauthBlockedModal, setOauthBlockedModal] = useState<{
    provider: string;
    errorMsg: string;
    callbackUrl: string;
  } | null>(null);

  const device = getDeviceIdentifier();

  // Cooldown timer for reset link resend
  useEffect(() => {
    if (resendCooldown > 0) {
      const timer = setTimeout(() => setResendCooldown(resendCooldown - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [resendCooldown]);

  // Supabase Password Reset Link Recovery Listener & Web OAuth Relay Listener
  useEffect(() => {
    // 0. Detect returning from OAuth with return_to for Mobile App bounce
    const params = new URLSearchParams(window.location.search);
    const returnTo = params.get('return_to') || sessionStorage.getItem('chatpilot_return_to');
    const hash = window.location.hash;

    if (returnTo && returnTo.startsWith('chatpilot://')) {
      if (hash && (hash.includes('access_token=') || hash.includes('refresh_token='))) {
        sessionStorage.removeItem('chatpilot_return_to');
        const target = `${returnTo}${hash}`;
        console.log('[AuthView] Bouncing OAuth callback to native app:', target);
        setRedirectingToApp(target);
        setTimeout(() => {
          window.location.href = target;
        }, 300);
        return;
      }
    }

    // 1. Detect returning from Supabase password reset link (via URL hash)
    if (hash && (hash.includes('type=recovery') || (hash.includes('access_token=') && hash.includes('type=recovery')))) {
      const urlParams = new URLSearchParams(hash.replace('#', ''));
      const token = urlParams.get('access_token');
      if (token) {
        setRecoveryToken(token);
        setMode('create-new-password');
      }
    }

    // 2. Listen for Supabase PASSWORD_RECOVERY event
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') {
        if (session?.access_token) {
          setRecoveryToken(session.access_token);
        }
        setMode('create-new-password');
      } else if (event === 'SIGNED_IN' && session) {
        // If logged in on hosted web with return_to, bounce to app
        const currentReturnTo = new URLSearchParams(window.location.search).get('return_to') || sessionStorage.getItem('chatpilot_return_to');
        if (currentReturnTo && currentReturnTo.startsWith('chatpilot://')) {
          sessionStorage.removeItem('chatpilot_return_to');
          const target = `${currentReturnTo}#access_token=${session.access_token}&refresh_token=${session.refresh_token || ''}&type=bearer`;
          setRedirectingToApp(target);
          setTimeout(() => {
            window.location.href = target;
          }, 300);
        }
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  const handleSuccessfulAuth = (authedUser: any, token: string, refreshToken?: string) => {
    const params = new URLSearchParams(window.location.search);
    const returnTo = params.get('return_to') || sessionStorage.getItem('chatpilot_return_to');
    if (returnTo && returnTo.startsWith('chatpilot://')) {
      sessionStorage.removeItem('chatpilot_return_to');
      const callbackTarget = `${returnTo}#access_token=${token}&refresh_token=${refreshToken || ''}&user=${encodeURIComponent(JSON.stringify(authedUser))}`;
      setRedirectingToApp(callbackTarget);
      setTimeout(() => {
        window.location.href = callbackTarget;
      }, 300);
      return;
    }
    onAuthenticated(authedUser);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await api.login({
        email,
        password,
        device_name: device.name,
        device_type: device.type,
        device_identifier: device.id,
      });

      if (res.conflict) {
        setConflictModal({
          isOpen: true,
          activeDevice: res.active_device || { device_name: 'Other Device', device_type: 'desktop' },
          credentials: { email, password }
        });
        setLoading(false);
        return;
      }

      if (res.status === 'success') {
        localStorage.setItem('chatpilot_access_token', res.session?.access_token || '');
        localStorage.setItem('chatpilot_user', JSON.stringify(res.user));
        handleSuccessfulAuth(res.user, res.session?.access_token || '', res.session?.refresh_token);
        return;
      }
    } catch (err: any) {
      console.warn('[AuthView] api.login failed, attempting direct Supabase Auth fallback:', err.message);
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
          handleSuccessfulAuth(directUser, supaData.session.access_token, supaData.session.refresh_token);
          return;
        }
      } catch (directErr: any) {
        setError(directErr.message || err.message || 'Login failed. Please verify your credentials.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleForceLogin = async () => {
    if (!conflictModal) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.forceLogin({
        email: conflictModal.credentials.email,
        password: conflictModal.credentials.password,
        device_name: device.name,
        device_type: device.type,
        device_identifier: device.id,
      });

      if (res.status === 'success') {
        localStorage.setItem('chatpilot_access_token', res.session?.access_token || '');
        localStorage.setItem('chatpilot_user', JSON.stringify(res.user));
        setConflictModal(null);
        onAuthenticated(res.user);
      }
    } catch (err: any) {
      setError(err.message || 'Force sign-in failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (password !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    setLoading(true);
    try {
      const res = await api.register({
        email,
        password,
        full_name: fullName,
        phone,
        device_name: device.name,
        device_type: device.type,
        device_identifier: device.id,
      });

      if (res.status === 'success') {
        localStorage.setItem('chatpilot_access_token', res.session?.access_token || '');
        localStorage.setItem('chatpilot_user', JSON.stringify(res.user));
        handleSuccessfulAuth(res.user, res.session?.access_token || '', res.session?.refresh_token);
      }
    } catch (err: any) {
      setError(err.message || 'Registration failed.');
    } finally {
      setLoading(false);
    }
  };

  // Screen 1: Send Password Reset Link Email
  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!email) {
      setError('Please enter your email address.');
      return;
    }
    setLoading(true);
    try {
      const redirectUrl = window.location.origin;
      await api.forgotPassword({ email, redirect_to: redirectUrl });
      setSuccessMsg(null);
      setResendCooldown(60);
      setMode('link-sent');
    } catch (err: any) {
      setError(err.message || 'Failed to send password reset link.');
    } finally {
      setLoading(false);
    }
  };

  // Resend Reset Link
  const handleResendLink = async () => {
    if (resendCooldown > 0) return;
    setError(null);
    setLoading(true);
    try {
      const redirectUrl = window.location.origin;
      await api.forgotPassword({ email, redirect_to: redirectUrl });
      setSuccessMsg(`New reset link sent to ${email}`);
      setResendCooldown(60);
    } catch (err: any) {
      setError(err.message || 'Failed to resend reset link.');
    } finally {
      setLoading(false);
    }
  };

  // Screen 3: Create New Password
  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (newPassword.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }

    if (newPassword !== confirmNewPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      const res = await api.resetPassword({
        email,
        new_password: newPassword,
        access_token: recoveryToken && recoveryToken !== 'verified' ? recoveryToken : undefined,
      });

      if (res.status === 'success') {
        setSuccessMsg(null);
        setMode('recovery-success');
      }
    } catch (err: any) {
      setError(err.message || 'Failed to update password.');
    } finally {
      setLoading(false);
    }
  };

  // Social Login with Provider Blocked Check & Deep Linking
  const handleSocialLogin = async (provider: 'google' | 'github') => {
    setError(null);
    setSocialLoading(provider);

    const params = new URLSearchParams(window.location.search);
    const returnTo = params.get('return_to');
    if (returnTo) {
      sessionStorage.setItem('chatpilot_return_to', returnTo);
    }

    // Platform-aware redirect URL:
    // If running in browser or relaying to mobile app, use origin callback
    let redirectUrl = window.location.origin;
    if (isNative) {
      redirectUrl = 'chatpilot://auth';
    } else if (returnTo) {
      redirectUrl = `${window.location.origin}${window.location.pathname}?return_to=${encodeURIComponent(returnTo)}`;
    }

    try {
      const { data, error: oauthErr } = await supabase.auth.signInWithOAuth({
        provider: provider as any,
        options: {
          redirectTo: redirectUrl,
          skipBrowserRedirect: false
        }
      });

      if (oauthErr) {
        throw oauthErr;
      }
    } catch (err: any) {
      const msg = err.message || '';
      logger_check: {
        // If provider not enabled in Supabase, show the setup instructions
        setOauthBlockedModal({
          provider: provider.charAt(0).toUpperCase() + provider.slice(1),
          errorMsg: msg.includes('not enabled') || msg.includes('validation_failed') || msg.includes('400')
            ? `${provider.toUpperCase()} provider is not enabled in your Supabase Auth project dashboard.`
            : msg,
          callbackUrl: 'https://bxtqwqarxddrnkshwezg.supabase.co/auth/v1/callback'
        });
      }
      setSocialLoading(null);
    }
  };

  if (isNative && !showDirectLogin) {
    return (
      <MobileWelcomeView
        onOpenBrowserLogin={() => {
          setIsWaitingForCallback(true);
          openAuthInSystemBrowser();
        }}
        onAuthenticated={onAuthenticated}
        isWaitingForCallback={isWaitingForCallback}
      />
    );
  }

  return (
    <div className="min-h-screen w-full bg-[#0B0B0D] text-[#F4F0EB] flex items-center justify-center p-4 sm:p-8 font-sans relative overflow-hidden selection:bg-[#C51F3A] selection:text-[#F4F0EB]">
      {/* Subtle architectural grid & ambient obsidian crimson glow */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <div className="absolute -top-48 left-1/3 w-[560px] h-[340px] bg-[#C51F3A]/[0.08] rounded-full blur-[130px]" />
        <div className="absolute -bottom-48 right-1/4 w-[480px] h-[300px] bg-white/[0.02] rounded-full blur-[120px]" />
      </div>

      {/* Main Split Card */}
      <div className="w-full max-w-5xl bg-[#151518] border border-white/[0.09] rounded-3xl shadow-[0_24px_80px_rgba(0,0,0,0.75)] overflow-hidden relative z-10 grid grid-cols-1 lg:grid-cols-12 min-h-[640px]">

        {/* ==================== LEFT HERO PANEL ==================== */}
        <div className="lg:col-span-6 p-8 md:p-11 flex flex-col justify-between relative bg-[#101013] border-b lg:border-b-0 lg:border-r border-white/[0.08]">
          {/* Brand Header */}
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#C51F3A] text-[#F4F0EB] flex items-center justify-center shadow-[0_4px_18px_rgba(197,31,58,0.35)]">
              <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                <path d="M8 10h8" />
                <path d="M8 14h5" />
              </svg>
            </div>
            <div>
              <h1 className="font-serif text-xl font-semibold tracking-tight text-[#F4F0EB] leading-tight">
                ChatPilot AI
              </h1>
              <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#96939A]">
                Conversation Intelligence
              </p>
            </div>
          </div>

          {/* Center Signal Preview Card */}
          <div className="my-8 space-y-5">
            <div className="rounded-2xl bg-[#151518] border border-white/[0.08] p-5 space-y-4">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#96939A]">
                  Commitment Radar // Active
                </span>
                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-[#1D261D] border border-[#334434] font-mono text-[10px] text-[#9BC49E]">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#6E9A74]" />
                  Live
                </span>
              </div>

              <div className="space-y-2.5">
                <div className="p-3 rounded-xl bg-[#101013] border border-white/[0.06] flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-[#F4F0EB] truncate">Send Q4 proposal deck before 5 PM</p>
                    <p className="font-mono text-[10px] text-[#96939A] mt-0.5">WhatsApp · Verified evidence</p>
                  </div>
                  <span className="px-2 py-0.5 rounded-md bg-[#C51F3A]/15 border border-[#C51F3A]/35 font-mono text-[10px] font-semibold text-[#F28B9C] shrink-0">
                    Today
                  </span>
                </div>

                <div className="p-3 rounded-xl bg-[#101013] border border-white/[0.06] flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-[#F4F0EB] truncate">Draft approval · Reply Inbox</p>
                    <p className="font-mono text-[10px] text-[#96939A] mt-0.5">Guarded dispatch · 2s gate</p>
                  </div>
                  <span className="px-2 py-0.5 rounded-md bg-[#292115] border border-[#4A3921] font-mono text-[10px] font-semibold text-[#DFAC5C] shrink-0">
                    Review
                  </span>
                </div>
              </div>
            </div>

            {/* Editorial Headline */}
            <div className="space-y-2.5">
              <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#F4F0EB] tracking-[-0.02em] leading-[1.12]">
                Make every conversation{' '}
                <span className="italic text-[#C51F3A]">count.</span>
              </h2>
              <p className="text-sm text-[#96939A] leading-relaxed max-w-md">
                Extract commitments, stage verified replies, and supervise autonomous WhatsApp workflows in one calm workspace.
              </p>
            </div>
          </div>

          {/* Feature Badges Footer */}
          <div className="pt-5 grid grid-cols-3 gap-2.5 border-t border-white/[0.08]">
            <div className="flex flex-col items-start p-3 rounded-xl bg-[#151518] border border-white/[0.06]">
              <Zap className="w-4 h-4 text-[#C51F3A] mb-1.5" />
              <span className="font-sans text-xs font-semibold text-[#F4F0EB]">Auto Reply</span>
              <span className="font-mono text-[10px] text-[#6B6870]">Guarded dispatch</span>
            </div>
            <div className="flex flex-col items-start p-3 rounded-xl bg-[#151518] border border-white/[0.06]">
              <Layers className="w-4 h-4 text-[#C51F3A] mb-1.5" />
              <span className="font-sans text-xs font-semibold text-[#F4F0EB]">Multi-Model</span>
              <span className="font-mono text-[10px] text-[#6B6870]">Auto failover</span>
            </div>
            <div className="flex flex-col items-start p-3 rounded-xl bg-[#151518] border border-white/[0.06]">
              <LayoutGrid className="w-4 h-4 text-[#C51F3A] mb-1.5" />
              <span className="font-sans text-xs font-semibold text-[#F4F0EB]">Action Radar</span>
              <span className="font-mono text-[10px] text-[#6B6870]">Dry-run safe</span>
            </div>
          </div>
        </div>

        {/* ==================== RIGHT FORM PANEL ==================== */}
        <div className="lg:col-span-6 p-6 sm:p-10 md:p-12 flex flex-col justify-center bg-[#151518]">
          <div className="max-w-md w-full mx-auto space-y-6">

            {isNative && showDirectLogin && (
              <button
                type="button"
                onClick={() => setShowDirectLogin(false)}
                className="text-xs font-mono text-[#C51F3A] hover:underline flex items-center gap-1 mb-2"
              >
                ← Back to Mobile Welcome Screen
              </button>
            )}

            {/* Form Header */}
            <div>
              <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#96939A] mb-2">
                {mode === 'login' ? 'Workspace Access'
                  : mode === 'register' ? 'New Operator Enrollment'
                    : mode === 'forgot' ? 'Credential Recovery'
                      : mode === 'link-sent' ? 'Dispatch Confirmed'
                        : mode === 'create-new-password' ? 'Security Reset'
                          : 'Access Restored'}
              </div>
              <h2 className="font-serif text-3xl sm:text-[2rem] font-semibold tracking-[-0.02em] text-[#F4F0EB]">
                {mode === 'login' ? 'Welcome back'
                  : mode === 'register' ? 'Create Account'
                    : mode === 'forgot' ? 'Forgot your password?'
                      : mode === 'link-sent' ? 'Reset Link Sent'
                        : mode === 'create-new-password' ? 'Create New Password'
                          : 'Password Updated'}
              </h2>
              <p className="text-xs sm:text-sm text-[#96939A] mt-1.5 font-sans">
                {mode === 'login' ? 'Sign in to resume your personal AI workspace.'
                  : mode === 'register' ? 'Join ChatPilot AI to automate replies and track commitments.'
                    : mode === 'forgot' ? 'Enter your registered email address to receive a password reset link.'
                      : mode === 'link-sent' ? `We sent a reset link to ${email || 'your email'}. Open the link to update your password.`
                        : mode === 'create-new-password' ? 'Set a strong new password for your account.'
                          : 'Your credentials have been securely updated.'}
              </p>
            </div>

            {/* Error or Success Alerts */}
            {error && (
              <div className="p-3 bg-[#C51F3A]/15 border border-[#C51F3A]/35 rounded-xl flex items-center gap-2.5 text-xs text-[#F28B9C]">
                <AlertTriangle className="w-4 h-4 text-[#C51F3A] shrink-0" />
                <span>{error}</span>
              </div>
            )}
            {successMsg && (
              <div className="p-3 bg-[#1D261D] border border-[#334434] rounded-xl flex items-center gap-2.5 text-xs text-[#9BC49E]">
                <CheckCircle2 className="w-4 h-4 text-[#6E9A74] shrink-0" />
                <span>{successMsg}</span>
              </div>
            )}

            {/* Login Form */}
            {mode === 'login' && (
              <form onSubmit={handleLogin} className="space-y-4">
                <div className="relative flex items-center">
                  <Mail className="w-4 h-4 text-[#6B6870] absolute left-3.5 pointer-events-none" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Email address"
                    className="w-full pl-10 pr-4 py-3 bg-[#101013] border border-white/[0.1] rounded-xl text-sm text-[#F4F0EB] placeholder:text-[#6B6870] focus:outline-none focus:border-[#C51F3A] transition"
                  />
                </div>

                <div className="relative flex items-center">
                  <Lock className="w-4 h-4 text-[#6B6870] absolute left-3.5 pointer-events-none" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Password"
                    className="w-full pl-10 pr-11 py-3 bg-[#101013] border border-white/[0.1] rounded-xl text-sm text-[#F4F0EB] placeholder:text-[#6B6870] focus:outline-none focus:border-[#C51F3A] transition"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3.5 text-[#96939A] hover:text-[#F4F0EB] transition p-1"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>

                <div className="flex items-center justify-between text-xs pt-0.5">
                  <label className="flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                      className="hidden"
                    />
                    <div
                      className={`w-4 h-4 rounded-md border flex items-center justify-center transition ${
                        rememberMe ? 'bg-[#C51F3A] border-[#C51F3A] text-[#F4F0EB]' : 'border-white/[0.2] bg-[#101013]'
                      }`}
                    >
                      {rememberMe && <Check className="w-3 h-3 stroke-[3]" />}
                    </div>
                    <span className="text-[#96939A] font-medium">Remember me</span>
                  </label>

                  <button
                    type="button"
                    onClick={() => {
                      setMode('forgot');
                      setError(null);
                    }}
                    className="text-[#C51F3A] hover:text-[#D62845] font-semibold"
                  >
                    Forgot password?
                  </button>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3.5 rounded-xl bg-[#C51F3A] hover:bg-[#D62845] active:scale-[0.99] text-[#F4F0EB] font-sans text-sm font-semibold tracking-wide shadow-[0_4px_18px_rgba(197,31,58,0.32)] flex items-center justify-center gap-2 transition disabled:opacity-50"
                >
                  <span>{loading ? 'Signing in...' : 'Sign In'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>
            )}

            {/* Register Form */}
            {mode === 'register' && (
              <form onSubmit={handleRegister} className="space-y-3.5">
                <div className="relative flex items-center">
                  <User className="w-4 h-4 text-[#6B6870] absolute left-3.5 pointer-events-none" />
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Full name"
                    className="w-full pl-10 pr-4 py-3 bg-[#101013] border border-white/[0.1] rounded-xl text-sm text-[#F4F0EB] placeholder:text-[#6B6870] focus:outline-none focus:border-[#C51F3A] transition"
                  />
                </div>

                <div className="relative flex items-center">
                  <Mail className="w-4 h-4 text-[#6B6870] absolute left-3.5 pointer-events-none" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Email address"
                    className="w-full pl-10 pr-4 py-3 bg-[#101013] border border-white/[0.1] rounded-xl text-sm text-[#F4F0EB] placeholder:text-[#6B6870] focus:outline-none focus:border-[#C51F3A] transition"
                  />
                </div>

                <div className="relative flex items-center">
                  <Phone className="w-4 h-4 text-[#6B6870] absolute left-3.5 pointer-events-none" />
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="WhatsApp phone number"
                    className="w-full pl-10 pr-4 py-3 bg-[#101013] border border-white/[0.1] rounded-xl text-sm text-[#F4F0EB] placeholder:text-[#6B6870] focus:outline-none focus:border-[#C51F3A] transition"
                  />
                </div>

                <div className="relative flex items-center">
                  <Lock className="w-4 h-4 text-[#6B6870] absolute left-3.5 pointer-events-none" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Password"
                    className="w-full pl-10 pr-4 py-3 bg-[#101013] border border-white/[0.1] rounded-xl text-sm text-[#F4F0EB] placeholder:text-[#6B6870] focus:outline-none focus:border-[#C51F3A] transition"
                  />
                </div>

                <div className="relative flex items-center">
                  <Lock className="w-4 h-4 text-[#6B6870] absolute left-3.5 pointer-events-none" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Confirm password"
                    className="w-full pl-10 pr-4 py-3 bg-[#101013] border border-white/[0.1] rounded-xl text-sm text-[#F4F0EB] placeholder:text-[#6B6870] focus:outline-none focus:border-[#C51F3A] transition"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3.5 rounded-xl bg-[#C51F3A] hover:bg-[#D62845] text-[#F4F0EB] font-sans text-sm font-semibold tracking-wide shadow-[0_4px_18px_rgba(197,31,58,0.32)] flex items-center justify-center gap-2 transition disabled:opacity-50"
                >
                  <span>{loading ? 'Creating Account...' : 'Create Account'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>
            )}

            {/* SCREEN 1: FORGOT PASSWORD */}
            {mode === 'forgot' && (
              <form onSubmit={handleForgotPassword} className="space-y-4">
                <div className="relative flex items-center">
                  <Mail className="w-4 h-4 text-[#6B6870] absolute left-3.5 pointer-events-none" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Enter registered email address"
                    className="w-full pl-10 pr-4 py-3 bg-[#101013] border border-white/[0.1] rounded-xl text-sm text-[#F4F0EB] placeholder:text-[#6B6870] focus:outline-none focus:border-[#C51F3A] transition"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3.5 rounded-xl bg-[#C51F3A] hover:bg-[#D62845] text-[#F4F0EB] font-sans text-sm font-semibold tracking-wide shadow-[0_4px_18px_rgba(197,31,58,0.32)] flex items-center justify-center gap-2 transition disabled:opacity-50"
                >
                  <span>{loading ? 'Sending link...' : 'Send Reset Link'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setError(null);
                  }}
                  className="w-full text-center text-xs text-[#96939A] hover:text-[#F4F0EB] transition"
                >
                  ← Back to Sign In
                </button>
              </form>
            )}

            {/* SCREEN 2: RESET LINK SENT */}
            {mode === 'link-sent' && (
              <div className="space-y-6 text-center py-2">
                <div className="w-16 h-16 mx-auto rounded-2xl bg-[#C51F3A]/15 border border-[#C51F3A]/35 flex items-center justify-center">
                  <Mail className="w-7 h-7 text-[#C51F3A]" />
                </div>
                <div className="space-y-2">
                  <h3 className="font-serif text-2xl font-semibold text-[#F4F0EB]">
                    Check your email inbox
                  </h3>
                  <p className="text-xs sm:text-sm text-[#96939A] leading-relaxed max-w-sm mx-auto">
                    We sent a password reset link to <strong className="text-[#F4F0EB] font-mono">{email}</strong>.
                    Open the link in your email to choose your new password.
                  </p>
                </div>

                <div className="p-3 bg-[#101013] border border-white/[0.08] rounded-xl flex items-center justify-between text-xs text-[#96939A]">
                  <span>Didn&apos;t receive the email?</span>
                  {resendCooldown > 0 ? (
                    <span className="font-mono text-[#C51F3A] font-semibold">Resend in {resendCooldown}s</span>
                  ) : (
                    <button
                      type="button"
                      onClick={handleResendLink}
                      disabled={loading}
                      className="text-[#C51F3A] hover:underline font-semibold"
                    >
                      Resend link
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setError(null);
                  }}
                  className="w-full text-center text-xs text-[#96939A] hover:text-[#F4F0EB] transition pt-2"
                >
                  ← Back to Sign In
                </button>
              </div>
            )}

            {/* SCREEN 3: CREATE NEW PASSWORD */}
            {mode === 'create-new-password' && (
              <form onSubmit={handleResetPassword} className="space-y-4">
                <div className="relative flex items-center">
                  <Lock className="w-4 h-4 text-[#6B6870] absolute left-3.5 pointer-events-none" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="New password (min 6 characters)"
                    className="w-full pl-10 pr-11 py-3 bg-[#101013] border border-white/[0.1] rounded-xl text-sm text-[#F4F0EB] placeholder:text-[#6B6870] focus:outline-none focus:border-[#C51F3A] transition"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3.5 text-[#96939A] hover:text-[#F4F0EB] transition p-1"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>

                <div className="relative flex items-center">
                  <Lock className="w-4 h-4 text-[#6B6870] absolute left-3.5 pointer-events-none" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={confirmNewPassword}
                    onChange={(e) => setConfirmNewPassword(e.target.value)}
                    placeholder="Confirm new password"
                    className="w-full pl-10 pr-11 py-3 bg-[#101013] border border-white/[0.1] rounded-xl text-sm text-[#F4F0EB] placeholder:text-[#6B6870] focus:outline-none focus:border-[#C51F3A] transition"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3.5 rounded-xl bg-[#C51F3A] hover:bg-[#D62845] text-[#F4F0EB] font-sans text-sm font-semibold tracking-wide shadow-[0_4px_18px_rgba(197,31,58,0.32)] flex items-center justify-center gap-2 transition disabled:opacity-50"
                >
                  <span>{loading ? 'Updating password...' : 'Update Password'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>
            )}

            {/* SCREEN 4: SUCCESS */}
            {mode === 'recovery-success' && (
              <div className="space-y-6 text-center py-4">
                <div className="w-16 h-16 mx-auto rounded-2xl bg-[#1D261D] border border-[#334434] flex items-center justify-center">
                  <CheckCircle2 className="w-8 h-8 text-[#9BC49E]" />
                </div>
                <div>
                  <h3 className="font-serif text-2xl font-semibold text-[#F4F0EB]">
                    Password updated successfully.
                  </h3>
                  <p className="text-xs text-[#96939A] mt-1.5 max-w-xs mx-auto">
                    Your password has been changed securely. You can now sign in with your new credentials.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setError(null);
                    setSuccessMsg('Please sign in with your new password.');
                  }}
                  className="w-full py-3.5 rounded-xl bg-[#C51F3A] hover:bg-[#D62845] text-[#F4F0EB] font-sans text-sm font-semibold transition"
                >
                  Return to Login
                </button>
              </div>
            )}

            {/* Social Logins Divider */}
            {(mode === 'login' || mode === 'register') && (
              <div className="space-y-4 pt-1">
                <div className="relative flex items-center justify-center">
                  <div className="border-t border-white/[0.08] w-full" />
                  <span className="bg-[#151518] px-3 text-[10px] font-mono text-[#6B6870] uppercase tracking-wider relative">
                    or continue with
                  </span>
                </div>

                {/* Desktop Social Login */}
                <div className="hidden sm:grid sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => handleSocialLogin('google')}
                    disabled={Boolean(socialLoading)}
                    className="py-2.5 px-4 bg-[#101013] hover:bg-[#1B1B20] border border-white/[0.1] rounded-xl flex items-center justify-center gap-2.5 text-xs font-semibold text-[#F4F0EB] transition"
                  >
                    <svg className="w-4 h-4" viewBox="0 0 24 24">
                      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                    </svg>
                    <span>Google</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleSocialLogin('github')}
                    disabled={Boolean(socialLoading)}
                    className="py-2.5 px-4 bg-[#101013] hover:bg-[#1B1B20] border border-white/[0.1] rounded-xl flex items-center justify-center gap-2.5 text-xs font-semibold text-[#F4F0EB] transition"
                  >
                    <svg className="w-4 h-4 fill-current text-[#F4F0EB]" viewBox="0 0 24 24">
                      <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0024 12c0-6.63-5.37-12-12-12z" />
                    </svg>
                    <span>GitHub</span>
                  </button>
                </div>

                {/* Mobile Social Badges */}
                <div className="sm:hidden flex items-center justify-center gap-3.5 pt-1">
                  <button
                    type="button"
                    onClick={() => handleSocialLogin('google')}
                    disabled={Boolean(socialLoading)}
                    className="w-12 h-12 bg-[#101013] hover:bg-[#1B1B20] border border-white/[0.1] rounded-xl flex items-center justify-center transition"
                    title="Sign in with Google"
                  >
                    <svg className="w-5 h-5" viewBox="0 0 24 24">
                      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                    </svg>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleSocialLogin('github')}
                    disabled={Boolean(socialLoading)}
                    className="w-12 h-12 bg-[#101013] hover:bg-[#1B1B20] border border-white/[0.1] rounded-xl flex items-center justify-center transition"
                    title="Sign in with GitHub"
                  >
                    <svg className="w-5 h-5 fill-current text-[#F4F0EB]" viewBox="0 0 24 24">
                      <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0024 12c0-6.63-5.37-12-12-12z" />
                    </svg>
                  </button>
                </div>

                {/* Footer Switcher */}
                <div className="pt-2 text-center text-xs text-[#96939A]">
                  {mode === 'login' ? (
                    <p>
                      Don&apos;t have an account?{' '}
                      <button
                        type="button"
                        onClick={() => {
                          setMode('register');
                          setError(null);
                        }}
                        className="text-[#C51F3A] font-semibold hover:underline"
                      >
                        Create Account
                      </button>
                    </p>
                  ) : (
                    <p>
                      Already have an account?{' '}
                      <button
                        type="button"
                        onClick={() => {
                          setMode('login');
                          setError(null);
                        }}
                        className="text-[#C51F3A] font-semibold hover:underline"
                      >
                        Sign In
                      </button>
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ==================== OAUTH BLOCKED MODAL ==================== */}
      {oauthBlockedModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="bg-[#151518] border border-white/[0.1] rounded-2xl max-w-lg w-full p-6 sm:p-8 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-white/[0.08]">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#292115] border border-[#4A3921] flex items-center justify-center text-[#DFAC5C]">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-serif text-lg font-semibold text-[#F4F0EB]">
                    {oauthBlockedModal.provider} Login Blocked
                  </h3>
                  <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-mono font-semibold bg-[#292115] border border-[#4A3921] text-[#DFAC5C]">
                    BLOCKED — SETUP REQUIRED
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOauthBlockedModal(null)}
                className="text-[#96939A] hover:text-[#F4F0EB] p-1 rounded-lg"
              >
                ✕
              </button>
            </div>

            <p className="text-xs text-[#96939A] leading-relaxed">
              Real OAuth requires registered client credentials. Supabase reported:
            </p>
            <div className="p-3 bg-[#C51F3A]/15 border border-[#C51F3A]/35 rounded-xl font-mono text-xs text-[#F28B9C]">
              {oauthBlockedModal.errorMsg}
            </div>

            <div className="space-y-3 pt-1 text-xs text-[#96939A]">
              <div className="font-semibold text-[#F4F0EB]">Required Provider Setup Steps:</div>
              <ol className="list-decimal pl-4 space-y-1.5 text-[11px] text-[#96939A]">
                <li>Open your <strong className="text-[#F4F0EB]">Supabase Dashboard</strong> &rarr; <em>Authentication</em> &rarr; <em>Providers</em>.</li>
                <li>Find <strong className="text-[#F4F0EB]">{oauthBlockedModal.provider}</strong> and toggle it <strong className="text-[#F4F0EB]">ON</strong>.</li>
                <li>Enter your Client ID and Client Secret from your {oauthBlockedModal.provider} Developer Console.</li>
                <li>Set the authorized OAuth Redirect URI to the address below:</li>
              </ol>

              <div className="p-3 bg-[#101013] border border-white/[0.08] rounded-xl flex items-center justify-between gap-2 font-mono text-[11px] text-[#F4F0EB]">
                <span className="truncate">{oauthBlockedModal.callbackUrl}</span>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(oauthBlockedModal.callbackUrl);
                    setSuccessMsg('Callback URL copied to clipboard!');
                    setTimeout(() => setSuccessMsg(null), 3000);
                  }}
                  className="px-2.5 py-1 bg-[#151518] hover:bg-[#1B1B20] border border-white/[0.1] rounded-lg text-xs font-sans font-semibold transition shrink-0"
                >
                  Copy URL
                </button>
              </div>
            </div>

            <div className="pt-2">
              <button
                type="button"
                onClick={() => setOauthBlockedModal(null)}
                className="w-full py-2.5 rounded-xl bg-[#C51F3A] hover:bg-[#D62845] text-[#F4F0EB] text-xs font-sans font-semibold transition"
              >
                I Understand
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== SINGLE-DEVICE CONFLICT MODAL ==================== */}
      {conflictModal?.isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="bg-[#151518] border border-white/[0.1] rounded-2xl max-w-md w-full p-6 space-y-5 shadow-2xl">
            <div className="flex items-center gap-3 text-[#DFAC5C]">
              <div className="w-10 h-10 rounded-xl bg-[#292115] border border-[#4A3921] flex items-center justify-center">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-serif text-lg font-semibold text-[#F4F0EB]">Active Session Detected</h3>
                <p className="text-xs text-[#96939A] font-sans">Single-device policy enforcement</p>
              </div>
            </div>

            <p className="text-xs text-[#96939A] leading-relaxed">
              Your account is currently active on <strong className="text-[#F4F0EB]">{conflictModal.activeDevice.device_name}</strong> ({conflictModal.activeDevice.device_type}).
              ChatPilot maintains one active device session at a time.
            </p>

            <div className="p-3 bg-[#101013] rounded-xl border border-white/[0.08] text-xs text-[#96939A] space-y-1 font-mono">
              <div>DEVICE: {conflictModal.activeDevice.device_name}</div>
              <div>TYPE: {conflictModal.activeDevice.device_type.toUpperCase()}</div>
              <div>STATUS: ACTIVE SESSION</div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConflictModal(null)}
                className="flex-1 py-2.5 rounded-xl border border-white/[0.1] text-xs font-semibold text-[#96939A] hover:text-[#F4F0EB] hover:bg-[#1B1B20] transition"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleForceLogin}
                disabled={loading}
                className="flex-1 py-2.5 rounded-xl bg-[#C51F3A] hover:bg-[#D62845] text-[#F4F0EB] text-xs font-sans font-semibold transition flex items-center justify-center gap-1.5"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign In Here (Switch)</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Redirecting to Native Mobile App Banner */}
      {redirectingToApp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="bg-[#151518] border border-white/[0.1] rounded-2xl max-w-sm w-full p-6 text-center space-y-4 shadow-2xl">
            <div className="w-14 h-14 rounded-2xl bg-[#1D261D] border border-[#334434] text-[#9BC49E] flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-7 h-7" />
            </div>
            <h3 className="font-serif text-xl font-semibold text-[#F4F0EB]">Sign-In Verified!</h3>
            <p className="text-xs text-[#96939A] leading-relaxed">
              Your credentials are authenticated. Returning to your ChatPilot AI mobile application...
            </p>
            <a
              href={redirectingToApp}
              className="block w-full py-3 px-4 rounded-xl bg-[#C51F3A] hover:bg-[#D62845] text-[#F4F0EB] font-sans text-sm font-semibold transition"
            >
              Open ChatPilot AI App
            </a>
          </div>
        </div>
      )}
    </div>
  );
};
