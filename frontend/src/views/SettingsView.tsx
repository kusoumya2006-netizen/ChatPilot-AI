import React, { useState, useEffect } from 'react';
import { 
  Settings as SettingsIcon, 
  Smartphone, 
  ShieldCheck, 
  Check, 
  Lock, 
  Unlock, 
  Radio, 
  AlertTriangle,
  RefreshCw,
  User,
  Key,
  LogOut,
  Monitor
} from 'lucide-react';
import { api } from '../lib/api';
import { supabase, getDeviceIdentifier } from '../lib/supabase';

interface SettingsViewProps {
  onLogout?: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({ onLogout }) => {
  const [activeTab, setActiveTab] = useState<'general' | 'account' | 'companion'>('general');
  const [autoReply, setAutoReply] = useState(false);
  const [replyDelay, setReplyDelay] = useState(2);
  const [language, setLanguage] = useState('Tanglish / English');
  const [accountSafetyStatus, setAccountSafetyStatus] = useState('nominal');
  const [saved, setSaved] = useState(false);
  const [activeDevice, setActiveDevice] = useState<any>(null);
  const [androidDiag, setAndroidDiag] = useState<any>(null);
  const [safeTestResult, setSafeTestResult] = useState<string | null>(null);
  const [testingPipeline, setTestingPipeline] = useState(false);
  const [activeModel, setActiveModel] = useState<any>({ provider_name: 'groq', model_name: 'qwen/qwen3.8-27b' });
  const [modelSaving, setModelSaving] = useState(false);
  const [resettingListener, setResettingListener] = useState(false);
  const [resetSuccess, setResetSuccess] = useState(false);

  const AI_MODEL_OPTIONS = [
    { label: 'Groq: Qwen 3.8-27b', provider: 'groq', model: 'qwen/qwen3.8-27b', badge: 'Default Fast (0.8s)', desc: 'High-speed local dialect Tanglish & presence replies' },
    { label: 'Gemini: Flash Lite Latest', provider: 'gemini', model: 'gemini-flash-lite-latest', badge: '1M Context', desc: 'Google Cloud ultra-low latency & deep multimodal understanding' },
    { label: 'OpenRouter: DeepSeek Chat', provider: 'openrouter', model: 'deepseek/deepseek-chat', badge: 'Deep Reasoning', desc: 'Logical decision reasoning & complex query parsing' },
    { label: 'OpenRouter: Llama 3.3 70B', provider: 'openrouter', model: 'meta-llama/llama-3.3-70b-instruct', badge: 'Flagship Open', desc: 'Versatile 70B open weight instruction tuned model' }
  ];

  const refreshAndroidDiag = () => {
    try {
      const bridge = (window as any).AndroidApp;
      if (bridge && typeof bridge.getNotificationDiagnostics === 'function') {
        const parsed = JSON.parse(bridge.getNotificationDiagnostics());
        setAndroidDiag(parsed);
      }
    } catch (e) {
      console.error('Android diagnostics read note:', e);
    }
  };

  const handleResetNotificationEngine = () => {
    setResettingListener(true);
    setResetSuccess(false);
    try {
      const bridge = (window as any).AndroidApp;
      if (bridge && typeof bridge.resetNotificationListener === 'function') {
        bridge.resetNotificationListener();
        setResetSuccess(true);
        setTimeout(() => setResetSuccess(false), 4000);
      } else {
        alert('Notification listener reset is only active inside the Android APK.');
      }
      setTimeout(() => refreshAndroidDiag(), 1200);
    } catch (e: any) {
      console.error('Reset listener error:', e);
      alert('Error triggering reset: ' + e?.message);
    } finally {
      setResettingListener(false);
    }
  };

  const handleSelectActiveModel = async (provider: string, model: string) => {
    setModelSaving(true);
    setActiveModel({ provider_name: provider, model_name: model });
    try {
      await api.setActiveModel({ provider_name: provider, model_name: model });
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch (e) {
      console.error('Failed to set active model:', e);
    } finally {
      setModelSaving(false);
    }
  };

  const runSafePipelineTest = async () => {
    setTestingPipeline(true);
    setSafeTestResult(null);
    try {
      const res = await fetch(`${(await import('../lib/api')).API_BASE}/webhooks/whatsapp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sender: 'Parveen',
          title: 'Parveen',
          message: 'Safe diagnostic ping',
          platform: 'android',
          source: 'android_diagnostics_safe_test',
          has_native_reply_action: true,
          test_mode: true
        })
      });
      const data = await res.json();
      setSafeTestResult(`HTTP ${res.status} — ${data.pipeline_status || data.status} (${data.reason || 'ok'})`);
      refreshAndroidDiag();
    } catch (e: any) {
      setSafeTestResult(`Test failed: ${e?.message || 'Network error'}`);
    } finally {
      setTestingPipeline(false);
    }
  };

  // Change password form
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwMsg, setPwMsg] = useState<{ text: string; error: boolean } | null>(null);
  const [pwLoading, setPwLoading] = useState(false);

  const device = getDeviceIdentifier();
  const storedUser = JSON.parse(localStorage.getItem('chatpilot_user') || '{"name": "Thoufikur Rahman", "email": "thoufikur@chatpilot.local"}');

  useEffect(() => {
    loadSettings();
    api.getActiveDevice().then(setActiveDevice).catch(() => {});
    refreshAndroidDiag();
  }, []);

  const loadSettings = async () => {
    try {
      const s = await api.getSettings();
      if (s) {
        if (s.auto_reply !== undefined) setAutoReply(s.auto_reply);
        if (s.reply_delay_seconds !== undefined) setReplyDelay(s.reply_delay_seconds);
        if (s.default_language) setLanguage(s.default_language);
        if (s.account_safety_status) setAccountSafetyStatus(s.account_safety_status);
      }
      const st = await api.getAutoReplyStatus();
      if (st && typeof st.auto_reply_enabled === 'boolean') {
        setAutoReply(st.auto_reply_enabled);
      }
      try {
        const am = await api.getActiveModel();
        if (am && am.provider_name) setActiveModel(am);
      } catch {}
    } catch (e) {
      console.error(e);
    }
  };

  const handleToggleAutoReply = async () => {
    const nextVal = !autoReply;
    setAutoReply(nextVal);
    try {
      await api.toggleAutoReply(nextVal);
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch (e) {
      console.error(e);
      setAutoReply(!nextVal);
    }
  };

  const handleSaveDelay = async (val: number) => {
    setReplyDelay(val);
    try {
      await api.updateSettings({
        auto_reply: autoReply,
        reply_delay_seconds: val,
        default_language: language,
        account_safety_status: accountSafetyStatus
      });
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch (e) {
      console.error(e);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwMsg(null);
    if (newPassword !== confirmPassword) {
      setPwMsg({ text: 'New passwords do not match.', error: true });
      return;
    }
    if (newPassword.length < 6) {
      setPwMsg({ text: 'Password must be at least 6 characters.', error: true });
      return;
    }
    setPwLoading(true);
    try {
      await api.changePassword({
        email: storedUser.email,
        current_password: currentPassword,
        new_password: newPassword
      });
      setPwMsg({ text: 'Password successfully updated!', error: false });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err: any) {
      setPwMsg({ text: err.message || 'Failed to update password.', error: true });
    } finally {
      setPwLoading(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await api.logout({ device_identifier: device.id, user_id: storedUser.id });
    } catch {}
    try {
      await supabase.auth.signOut();
    } catch {}
    localStorage.removeItem('chatpilot_access_token');
    localStorage.removeItem('chatpilot_user');
    sessionStorage.clear();
    Object.keys(localStorage).forEach(key => {
      if (key.startsWith('sb-') || key.startsWith('chatpilot_')) {
        localStorage.removeItem(key);
      }
    });
    if (onLogout) onLogout();
    else window.location.reload();
  };

  const handleEmergencyStop = async () => {
    try {
      await api.emergencyStopParveen();
      setAutoReply(false);
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <div className="min-h-full w-full bg-[#0B0B0D] text-[#F4F0EB] p-4 sm:p-6 lg:p-8">
      <div className="max-w-[1360px] mx-auto space-y-6">
        {/* Masthead Header */}
        <header className="pb-5 border-b border-white/[0.08] flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1.5 min-w-0">
            <div className="flex items-center gap-2 font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-[#96939A]">
              <span className="w-1.5 h-1.5 rounded-full bg-[#C51F3A]" />
              <span>System // Account &amp; Active Device Policies</span>
            </div>
            <h1 className="font-serif text-2xl sm:text-3xl font-semibold tracking-[-0.02em] text-[#F4F0EB] leading-[1.12]">
              Settings &amp; Operator Profile
            </h1>
            <p className="font-sans text-sm text-[#96939A] max-w-2xl leading-relaxed">
              Manage single-device subscription access, global auto-reply gates, active AI routing, and dispatch delay.
            </p>
          </div>

          <div className="flex items-center gap-3 self-start sm:self-auto">
            {saved && (
              <span className="font-mono text-[10px] font-semibold uppercase px-2.5 py-1 rounded-lg bg-[#1D261D] text-[#9BC49E] border border-[#334434]">
                Saved
              </span>
            )}
            <div className="inline-flex p-1 bg-[#101013] border border-white/[0.08] rounded-xl font-mono text-[11px] font-semibold">
              {(['general', 'account', 'companion'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setActiveTab(tab)}
                  className={`px-3.5 py-1.5 rounded-lg uppercase tracking-wider transition-colors ${
                    activeTab === tab
                      ? 'bg-[#C51F3A] text-[#F4F0EB] shadow-[0_1px_10px_rgba(197,31,58,0.28)]'
                      : 'text-[#96939A] hover:text-[#F4F0EB] hover:bg-[#1B1B20]'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>
          </div>
        </header>

        {/* Main Settings Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left Column */}
          <div className="lg:col-span-6 space-y-5">
            {/* General Tab: Reply Behavior & Delay */}
            {activeTab === 'general' && (
              <>
                {/* Master Dispatch Switch */}
                <div className="bg-[#151518] border border-white/[0.08] rounded-2xl p-5 space-y-4">
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <h3 className="font-serif font-semibold text-base text-[#F4F0EB]">Master Auto-Reply Gate</h3>
                      <p className="font-sans text-xs text-[#96939A] mt-0.5">Failsafe gate across Android and Desktop sessions</p>
                    </div>
                    <button
                      type="button"
                      onClick={handleToggleAutoReply}
                      aria-label="Toggle Master Auto-Reply Gate"
                      className={`relative inline-flex h-7 w-13 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                        autoReply ? 'bg-[#C51F3A]' : 'bg-[#2A2A32]'
                      }`}
                    >
                      <span
                        className={`inline-block h-5 w-5 transform rounded-full bg-[#F4F0EB] transition-transform ${
                          autoReply ? 'translate-x-7' : 'translate-x-1'
                        }`}
                      />
                    </button>
                  </div>

                  <div className="p-3.5 bg-[#101013] rounded-xl border border-white/[0.06] font-mono text-xs">
                    <span className="text-[#6B6870] block text-[10px] font-semibold uppercase tracking-wider mb-1">
                      Status Directive
                    </span>
                    <p className={`leading-relaxed font-medium ${autoReply ? 'text-[#9BC49E]' : 'text-[#DFAC5C]'}`}>
                      {autoReply
                        ? 'ARMED // ACTIVE: Evaluates authorized selected contacts. Rejects unselected contacts.'
                        : 'AUTO-REPLY PAUSED: Contact preferences are saved, but automatic WhatsApp replies are currently paused.'}
                    </p>
                  </div>
                </div>

                {/* Reply Delay Card */}
                <div className="bg-[#151518] border border-white/[0.08] rounded-2xl p-5 space-y-4">
                  <div className="flex items-center justify-between pb-3 border-b border-white/[0.06] gap-3">
                    <div>
                      <h3 className="font-serif font-semibold text-base text-[#F4F0EB]">Authoritative Reply Delay</h3>
                      <p className="font-sans text-xs text-[#96939A] mt-0.5">Holding duration after safety clearance before transmission</p>
                    </div>
                    <span className="font-mono text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-[#101013] text-[#F4F0EB] border border-white/[0.08] shrink-0">
                      {replyDelay}s DELAY
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {[1, 2, 3, 5].map((sec) => (
                      <button
                        key={sec}
                        type="button"
                        onClick={() => handleSaveDelay(sec)}
                        className={`py-2.5 px-2 rounded-xl font-mono text-[11px] font-semibold uppercase border transition ${
                          replyDelay === sec
                            ? 'bg-[#C51F3A] text-[#F4F0EB] border-[#C51F3A] shadow-[0_1px_10px_rgba(197,31,58,0.28)]'
                            : 'bg-[#101013] text-[#96939A] border-white/[0.08] hover:text-[#F4F0EB] hover:bg-[#1B1B20]'
                        }`}
                      >
                        {sec}s{sec === 2 ? ' (Default)' : ''}
                      </button>
                    ))}
                  </div>
                  <p className="font-mono text-[10px] text-[#6B6870]">
                    Synchronized automatically between desktop workspace and Android companion.
                  </p>
                </div>

                {/* Cap Removal & Safety Status */}
                <div className="bg-[#151518] border border-white/[0.08] rounded-2xl p-5 space-y-3 font-mono text-xs">
                  <div className="flex justify-between items-center py-1.5 border-b border-white/[0.06]">
                    <span className="text-[#96939A]">APPLICATION DAILY CAP</span>
                    <span className="text-[#9BC49E] font-semibold">UNLIMITED AUTHORIZED</span>
                  </div>
                  <div className="flex justify-between items-center py-1.5 border-b border-white/[0.06]">
                    <span className="text-[#96939A]">ACCOUNT SAFETY STATUS</span>
                    <span className="text-[#F4F0EB] font-semibold uppercase">{accountSafetyStatus}</span>
                  </div>
                  <div className="flex justify-between items-center py-1.5">
                    <span className="text-[#96939A]">DUPLICATE REJECTION</span>
                    <span className="text-[#F4F0EB] font-semibold">90s HASH-LOCK ACTIVE</span>
                  </div>
                </div>

                {/* AI Model Selection & Token Failover Card */}
                <div className="bg-[#151518] border border-white/[0.08] rounded-2xl p-5 space-y-4">
                  <div className="flex items-center justify-between pb-3 border-b border-white/[0.06] gap-2">
                    <div>
                      <h3 className="font-serif font-semibold text-base text-[#F4F0EB]">Global Active AI Model</h3>
                      <p className="font-sans text-xs text-[#96939A] mt-0.5">Controls both Ask ChatPilot chat and WhatsApp auto-replies</p>
                    </div>
                    <span className="px-2.5 py-1 rounded-md bg-[#1D261D] border border-[#334434] text-[#9BC49E] font-mono text-[10px] font-semibold uppercase tracking-wider shrink-0">
                      Failover On
                    </span>
                  </div>

                  <div className="space-y-2.5">
                    {AI_MODEL_OPTIONS.map((opt) => {
                      const isSelected = activeModel.provider_name === opt.provider && activeModel.model_name === opt.model;
                      return (
                        <button
                          type="button"
                          key={opt.model}
                          onClick={() => handleSelectActiveModel(opt.provider, opt.model)}
                          className={`w-full text-left p-3.5 rounded-xl border transition cursor-pointer flex items-start justify-between gap-3 ${
                            isSelected
                              ? 'bg-[#1B1B20] border-[#C51F3A]/60 shadow-[0_0_0_1px_rgba(197,31,58,0.2)]'
                              : 'bg-[#101013] border-white/[0.08] hover:border-white/[0.16]'
                          }`}
                        >
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-serif font-semibold text-sm text-[#F4F0EB]">{opt.label}</span>
                              <span className="px-2 py-0.5 rounded-md bg-[#151518] border border-white/[0.08] text-[#96939A] font-mono text-[9px] font-semibold">
                                {opt.badge}
                              </span>
                            </div>
                            <p className="font-sans text-xs text-[#96939A]">{opt.desc}</p>
                          </div>
                          <div
                            className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 mt-0.5 ${
                              isSelected ? 'border-[#C51F3A] bg-[#C51F3A]' : 'border-white/[0.25]'
                            }`}
                          >
                            {isSelected && <div className="w-1.5 h-1.5 rounded-full bg-[#F4F0EB]" />}
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  <div className="p-3.5 bg-[#101013] border border-white/[0.06] rounded-xl font-sans text-xs text-[#96939A] space-y-1">
                    <div className="flex items-center gap-1.5 font-mono text-[10px] font-semibold text-[#F4F0EB] uppercase">
                      <ShieldCheck className="w-3.5 h-3.5 text-[#6E9A74]" />
                      <span>Automatic Token &amp; Rate Limit Failover</span>
                    </div>
                    <p className="leading-relaxed">
                      If your chosen model hits token or rate limits (HTTP 429), ChatPilot automatically switches to the next healthy provider.
                    </p>
                  </div>
                </div>

                {/* Notification Listener Auto-Heal & Reset Card */}
                <div className="bg-[#151518] border border-white/[0.08] rounded-2xl p-5 space-y-3.5">
                  <div className="flex items-center justify-between pb-2.5 border-b border-white/[0.06] gap-2">
                    <div className="flex items-center gap-2">
                      <Smartphone className="w-4 h-4 text-[#C51F3A]" />
                      <h3 className="font-serif font-semibold text-base text-[#F4F0EB]">Notification Engine Health</h3>
                    </div>
                    {resetSuccess ? (
                      <span className="px-2.5 py-0.5 rounded-md bg-[#1D261D] border border-[#334434] text-[#9BC49E] font-mono text-[10px] font-semibold">
                        RECONNECTED
                      </span>
                    ) : (
                      <span className="px-2.5 py-0.5 rounded-md bg-[#101013] border border-white/[0.08] text-[#96939A] font-mono text-[10px] font-semibold">
                        HYPEROS AUTO-HEAL
                      </span>
                    )}
                  </div>

                  <p className="font-sans text-xs text-[#96939A] leading-relaxed">
                    If Android battery management suspends the background notification reader, force-cycle and rebind the service below.
                  </p>

                  <button
                    type="button"
                    onClick={handleResetNotificationEngine}
                    disabled={resettingListener}
                    className="w-full py-2.5 px-4 bg-[#1B1B20] hover:bg-[#24242A] border border-white/[0.12] text-[#F4F0EB] rounded-xl font-sans text-xs font-semibold transition flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 text-[#C51F3A] ${resettingListener ? 'animate-spin' : ''}`} />
                    <span>{resettingListener ? 'Rebinding Service...' : 'Auto-Heal & Reset Notification Engine'}</span>
                  </button>
                </div>
              </>
            )}

            {/* Account Tab */}
            {activeTab === 'account' && (
              <>
                <div className="bg-[#151518] border border-white/[0.08] rounded-2xl p-5 space-y-4">
                  <div className="flex items-center gap-3.5 pb-4 border-b border-white/[0.06]">
                    <div className="w-11 h-11 rounded-xl bg-[#C51F3A] text-[#F4F0EB] flex items-center justify-center font-serif text-base font-semibold">
                      {(storedUser.name || storedUser.email || 'CP')
                        .trim()
                        .split(/\s+/)
                        .map((part: string) => part[0])
                        .join('')
                        .slice(0, 2)
                        .toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <h2 className="font-serif font-semibold text-base text-[#F4F0EB] truncate">
                        {storedUser.name || 'Workspace Operator'}
                      </h2>
                      <span className="font-mono text-xs text-[#96939A] truncate block">{storedUser.email}</span>
                    </div>
                  </div>

                  <div className="space-y-2.5 font-mono text-xs">
                    <div className="flex justify-between py-1.5 border-b border-white/[0.06]">
                      <span className="text-[#96939A]">STATUS</span>
                      <span className="font-semibold text-[#9BC49E]">VERIFIED OPERATOR</span>
                    </div>
                    <div className="flex justify-between py-1.5">
                      <span className="text-[#96939A]">AUTH PROVIDER</span>
                      <span className="font-semibold text-[#F4F0EB]">Supabase Auth</span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="w-full py-2.5 bg-[#101013] hover:bg-[#C51F3A]/15 hover:text-[#F28B9C] hover:border-[#C51F3A]/35 border border-white/[0.1] text-[#F4F0EB] rounded-xl font-sans text-xs font-semibold transition flex items-center justify-center gap-2"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>Sign Out of ChatPilot AI</span>
                  </button>
                </div>

                {/* Change Password Form */}
                <form onSubmit={handleChangePassword} className="bg-[#151518] border border-white/[0.08] rounded-2xl p-5 space-y-4">
                  <h3 className="font-serif font-semibold text-base text-[#F4F0EB] flex items-center gap-2">
                    <Key className="w-4 h-4 text-[#C51F3A]" />
                    <span>Change Password</span>
                  </h3>

                  {pwMsg && (
                    <div
                      className={`p-3 rounded-xl font-mono text-xs border ${
                        pwMsg.error
                          ? 'bg-[#C51F3A]/15 border-[#C51F3A]/35 text-[#F28B9C]'
                          : 'bg-[#1D261D] border-[#334434] text-[#9BC49E]'
                      }`}
                    >
                      {pwMsg.text}
                    </div>
                  )}

                  <div>
                    <label className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#96939A] block mb-1.5">
                      Current Password
                    </label>
                    <input
                      type="password"
                      required
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-[#101013] border border-white/[0.1] rounded-xl font-mono text-xs text-[#F4F0EB] focus:outline-none focus:border-[#C51F3A]"
                    />
                  </div>

                  <div>
                    <label className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#96939A] block mb-1.5">
                      New Password
                    </label>
                    <input
                      type="password"
                      required
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-[#101013] border border-white/[0.1] rounded-xl font-mono text-xs text-[#F4F0EB] focus:outline-none focus:border-[#C51F3A]"
                    />
                  </div>

                  <div>
                    <label className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#96939A] block mb-1.5">
                      Confirm New Password
                    </label>
                    <input
                      type="password"
                      required
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-[#101013] border border-white/[0.1] rounded-xl font-mono text-xs text-[#F4F0EB] focus:outline-none focus:border-[#C51F3A]"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={pwLoading}
                    className="w-full py-2.5 bg-[#C51F3A] hover:bg-[#D62845] text-[#F4F0EB] rounded-xl font-sans text-xs font-semibold transition disabled:opacity-50"
                  >
                    {pwLoading ? 'Updating Password...' : 'Update Password'}
                  </button>
                </form>
              </>
            )}

            {/* Companion Tab */}
            {activeTab === 'companion' && (
              <div className="space-y-4">
                <div className="bg-[#151518] border border-white/[0.08] rounded-2xl p-5 space-y-4">
                  <div className="flex items-center justify-between pb-3 border-b border-white/[0.06]">
                    <div className="flex items-center gap-2.5">
                      <Smartphone className="w-4 h-4 text-[#C51F3A]" />
                      <h2 className="font-serif font-semibold text-base text-[#F4F0EB]">Android Notification Diagnostics</h2>
                    </div>
                    <button
                      type="button"
                      onClick={refreshAndroidDiag}
                      className="px-3 py-1.5 rounded-lg bg-[#101013] hover:bg-[#1B1B20] border border-white/[0.1] font-mono text-[10px] font-semibold text-[#F4F0EB] flex items-center gap-1.5"
                    >
                      <RefreshCw className="w-3 h-3 text-[#96939A]" />
                      <span>Refresh</span>
                    </button>
                  </div>

                  <div className="space-y-2 font-mono text-xs">
                    <div className="flex justify-between py-1.5 border-b border-white/[0.06]">
                      <span className="text-[#96939A]">NOTIFICATION ACCESS</span>
                      <span className={`font-semibold ${androidDiag?.notification_access_enabled ? 'text-[#9BC49E]' : 'text-[#F28B9C]'}`}>
                        {androidDiag ? (androidDiag.notification_access_enabled ? 'ON' : 'OFF') : 'N/A (Web)'}
                      </span>
                    </div>
                    <div className="flex justify-between py-1.5 border-b border-white/[0.06]">
                      <span className="text-[#96939A]">APP NOTIFICATIONS</span>
                      <span className={`font-semibold ${androidDiag?.post_notifications_enabled ? 'text-[#9BC49E]' : 'text-[#F28B9C]'}`}>
                        {androidDiag ? (androidDiag.post_notifications_enabled ? 'ON' : 'OFF') : 'N/A (Web)'}
                      </span>
                    </div>
                    <div className="flex justify-between py-1.5 border-b border-white/[0.06]">
                      <span className="text-[#96939A]">LISTENER SERVICE</span>
                      <span className={`font-semibold ${androidDiag?.listener_connected ? 'text-[#9BC49E]' : 'text-[#DFAC5C]'}`}>
                        {androidDiag ? (androidDiag.listener_connected ? 'CONNECTED' : 'DISCONNECTED') : 'N/A (Web)'}
                      </span>
                    </div>
                    <div className="flex justify-between py-1.5 border-b border-white/[0.06]">
                      <span className="text-[#96939A]">GLOBAL AUTO-REPLY</span>
                      <span className={`font-semibold ${autoReply ? 'text-[#9BC49E]' : 'text-[#DFAC5C]'}`}>
                        {autoReply ? 'ON' : 'OFF'}
                      </span>
                    </div>
                    <div className="flex justify-between py-1.5 border-b border-white/[0.06]">
                      <span className="text-[#96939A]">LAST WHATSAPP EVENT</span>
                      <span className="font-semibold text-[#F4F0EB]">
                        {androidDiag?.last_notification_time
                          ? `${new Date(androidDiag.last_notification_time).toLocaleTimeString()} (${androidDiag.last_sender_masked || '-'})`
                          : 'None yet'}
                      </span>
                    </div>
                    <div className="flex justify-between py-1.5 border-b border-white/[0.06]">
                      <span className="text-[#96939A]">LAST BACKEND / HTTP</span>
                      <span className="font-semibold text-[#F4F0EB]">
                        {androidDiag?.last_backend_status ? `${androidDiag.last_backend_status} (${androidDiag.last_http_code || '-'})` : '-'}
                      </span>
                    </div>
                    <div className="flex justify-between py-1.5 border-b border-white/[0.06]">
                      <span className="text-[#96939A]">LAST AI STATUS</span>
                      <span className="font-semibold text-[#F4F0EB]">{androidDiag?.last_ai_status || '-'}</span>
                    </div>
                    <div className="flex justify-between py-1.5 border-b border-white/[0.06]">
                      <span className="text-[#96939A]">LAST REPLY ACTION</span>
                      <span className="font-semibold text-[#F4F0EB]">{androidDiag?.last_reply_action_status || '-'}</span>
                    </div>
                    <div className="flex justify-between py-1.5">
                      <span className="text-[#96939A]">PENDING RETRY QUEUE</span>
                      <span className="font-semibold text-[#F4F0EB]">{androidDiag?.pending_retry_count ?? 0}</span>
                    </div>
                  </div>

                  <div className="pt-2 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => (window as any).AndroidApp?.openNotificationAccessSettings?.()}
                      className="flex-1 py-2 px-3 bg-[#1B1B20] hover:bg-[#24242A] border border-white/[0.1] text-[#F4F0EB] rounded-xl font-mono text-[10px] font-semibold uppercase transition"
                    >
                      Notification Access
                    </button>
                    <button
                      type="button"
                      onClick={() => (window as any).AndroidApp?.openAppNotificationSettings?.()}
                      className="flex-1 py-2 px-3 bg-[#101013] border border-white/[0.1] text-[#F4F0EB] hover:bg-[#1B1B20] rounded-xl font-mono text-[10px] font-semibold uppercase transition"
                    >
                      App Notification Settings
                    </button>
                    <button
                      type="button"
                      onClick={() => (window as any).AndroidApp?.openBatteryOptimizationSettings?.()}
                      className="w-full py-2 px-3 bg-[#101013] border border-white/[0.1] text-[#96939A] hover:text-[#F4F0EB] hover:bg-[#1B1B20] rounded-xl font-mono text-[10px] font-semibold uppercase transition"
                    >
                      Battery Saver: Set to &ldquo;No restrictions&rdquo;
                    </button>
                  </div>

                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={runSafePipelineTest}
                      disabled={testingPipeline}
                      className="w-full py-2.5 px-3 bg-[#C51F3A] hover:bg-[#D62845] text-[#F4F0EB] rounded-xl font-sans text-xs font-semibold transition disabled:opacity-50"
                    >
                      {testingPipeline ? 'Testing Cloud Pipeline...' : 'Run Safe Pipeline Test (No WhatsApp Send)'}
                    </button>
                    {safeTestResult && (
                      <p className="mt-2.5 p-3 rounded-xl bg-[#101013] border border-white/[0.08] font-mono text-[11px] text-[#F4F0EB]">
                        {safeTestResult}
                      </p>
                    )}
                  </div>
                </div>

                <div className="bg-[#151518] border border-white/[0.08] rounded-2xl p-5 space-y-2.5">
                  <h3 className="font-serif font-semibold text-sm text-[#F4F0EB]">Redmi / HyperOS Background Checklist</h3>
                  <ul className="font-sans text-xs text-[#96939A] space-y-1.5 list-disc pl-4 leading-relaxed">
                    <li><strong className="text-[#F4F0EB]">Notification Access:</strong> Settings &rarr; Apps &rarr; Special app access &rarr; Notification access &rarr; Enable <em>ChatPilot AI Notification Service</em>.</li>
                    <li><strong className="text-[#F4F0EB]">App Notifications:</strong> App Info &rarr; Notifications &rarr; Allow notifications.</li>
                    <li><strong className="text-[#F4F0EB]">Autostart &amp; Battery Saver:</strong> App Info &rarr; enable <em>Autostart</em> and set Battery Saver to <em>No restrictions</em>.</li>
                    <li><strong className="text-[#F4F0EB]">WhatsApp Previews:</strong> Keep WhatsApp notifications unmuted and message previews visible.</li>
                  </ul>
                </div>
              </div>
            )}
          </div>

          {/* Right Column: Single Active Device Registry & Safety Stop */}
          <div className="lg:col-span-6 space-y-5">
            {/* Active Device Session Dossier */}
            <div className="bg-[#151518] border border-white/[0.08] rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-white/[0.06] gap-2">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#6E9A74]" />
                  <h3 className="font-serif font-semibold text-base text-[#F4F0EB]">Single Active Device Session</h3>
                </div>
                <span className="font-mono text-[9px] font-semibold px-2.5 py-0.5 rounded-md bg-[#1D261D] border border-[#334434] text-[#9BC49E] shrink-0">
                  ONE-DEVICE LOCK
                </span>
              </div>

              <p className="font-sans text-xs text-[#96939A] leading-relaxed">
                One user account maintains a single exclusive active session. Logging in from another device prompts to transfer and sign out the prior session.
              </p>

              <div className="p-4 bg-[#101013] rounded-xl border border-white/[0.06] font-mono text-xs space-y-2.5">
                <div className="flex justify-between gap-2">
                  <span className="text-[#96939A]">CURRENT ACTIVE DEVICE</span>
                  <span className="font-semibold text-[#F4F0EB] text-right">{activeDevice?.device_name || device.name}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[#96939A]">PLATFORM</span>
                  <span className="font-semibold uppercase text-[#F4F0EB]">{activeDevice?.device_type || device.type}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[#96939A]">STATUS</span>
                  <span className="font-semibold text-[#9BC49E]">EXCLUSIVE ACTIVE SESSION</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[#96939A]">LAST PING</span>
                  <span className="font-semibold text-[#F4F0EB]">{new Date().toLocaleTimeString()}</span>
                </div>
              </div>
            </div>

            {/* Emergency Safety Stop */}
            <div className="bg-[#151518] border border-[#C51F3A]/30 rounded-2xl p-5 space-y-3.5">
              <h3 className="font-serif font-semibold text-base text-[#F4F0EB] flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-[#C51F3A]" />
                <span>Failsafe Emergency Stop</span>
              </h3>
              <p className="font-sans text-xs text-[#96939A] leading-relaxed">
                Immediately halts all automated processing across desktop and mobile without altering saved contact preferences.
              </p>
              <button
                type="button"
                onClick={handleEmergencyStop}
                className="w-full py-2.5 px-4 bg-[#C51F3A] hover:bg-[#D62845] text-[#F4F0EB] font-sans text-xs font-semibold rounded-xl flex items-center justify-center gap-2 transition shadow-[0_2px_14px_rgba(197,31,58,0.28)]"
              >
                <AlertTriangle className="w-4 h-4" />
                <span>Emergency Halt Automation</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
