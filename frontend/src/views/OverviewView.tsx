import React, { useState, useEffect, useMemo } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  Bot,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Compass,
  MessageSquare,
  MessageSquareQuote,
  Radio,
  RefreshCw,
  Users,
} from 'lucide-react';
import { api } from '../lib/api';
import { useActionsContext } from '../context/ActionsContext';
import { BUCKET_WEIGHT, PRIORITY_WEIGHT, formatDeadlineRelative } from '../lib/actionUtils';
import { PriorityBadge } from '../components/ui/StatusBadge';

interface OverviewViewProps {
  onNavigate?: (
    tab: string,
    options?: { openScanner?: boolean; actionId?: string; prompt?: string }
  ) => void;
}

export const OverviewView: React.FC<OverviewViewProps> = ({ onNavigate }) => {
  const [contacts, setContacts] = useState<any[]>([]);
  const [pendingReplies, setPendingReplies] = useState<any[]>([]);
  const [activities, setActivities] = useState<any[]>([]);
  const [providers, setProviders] = useState<any[]>([]);
  const [isAutoReplyOn, setIsAutoReplyOn] = useState<boolean>(() => {
    try {
      return localStorage.getItem('chatpilot_global_auto_reply') === 'true';
    } catch {
      return false;
    }
  });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<string>('');
  const [pullDistance, setPullDistance] = useState(0);
  const [touchStartY, setTouchStartY] = useState<number | null>(null);
  const [toggling, setToggling] = useState(false);
  const [aiQuickPrompt, setAiQuickPrompt] = useState('');

  const {
    actions,
    counts: actionCounts,
    loading: actionsLoading,
    busyActionId,
    refresh: refreshActions,
    confirmAction,
    completeAction,
  } = useActionsContext();

  const loadData = async (retryCount = 1) => {
    try {
      const [c, r, a, p] = await Promise.all([
        api.getContacts().catch(() => []),
        api.getReplies('pending').catch(() => []),
        api.getActivity().catch(() => []),
        api.getProviders().catch(() => []),
      ]);
      const loadedContacts = Array.isArray(c) ? c : [];
      setContacts(loadedContacts);
      setPendingReplies(Array.isArray(r) ? r : []);
      setActivities(Array.isArray(a) ? a : []);
      setProviders(Array.isArray(p) ? p : []);

      if (loadedContacts.length === 0 && retryCount > 0) {
        setTimeout(() => loadData(retryCount - 1), 2000);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const refreshAll = async (silent = false) => {
    if (!silent) setRefreshing(true);
    try {
      await Promise.all([
        loadData(0),
        refreshActions(),
        api
          .getAutoReplyStatus()
          .then((res) => {
            if (res && typeof res.auto_reply_enabled === 'boolean') {
              setIsAutoReplyOn(res.auto_reply_enabled);
              localStorage.setItem('chatpilot_global_auto_reply', String(res.auto_reply_enabled));
            }
          })
          .catch(() => {}),
      ]);
      setLastUpdated(
        new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
      );
    } finally {
      if (!silent) setRefreshing(false);
    }
  };

  useEffect(() => {
    refreshAll(false);
    const interval = setInterval(() => refreshAll(true), 15000);
    return () => clearInterval(interval);
  }, []);

  const handleToggleAutoReply = async () => {
    setToggling(true);
    const nextVal = !isAutoReplyOn;
    setIsAutoReplyOn(nextVal);
    localStorage.setItem('chatpilot_global_auto_reply', String(nextVal));
    try {
      await api.toggleAutoReply(nextVal);
    } catch (e) {
      console.error('Error toggling auto-reply:', e);
      setIsAutoReplyOn(!nextVal);
      localStorage.setItem('chatpilot_global_auto_reply', String(!nextVal));
    } finally {
      setToggling(false);
    }
  };

  const selectedContacts = contacts.filter((c) => c.is_selected);
  const totalContacts = contacts.length;
  const activeCount = selectedContacts.length;
  const pendingCount = pendingReplies.length;

  const attentionActions = useMemo(() => {
    return actions
      .filter((a) => a.status === 'suggested' || a.status === 'confirmed')
      .sort((a, b) => {
        const bDiff = BUCKET_WEIGHT[a.bucket] - BUCKET_WEIGHT[b.bucket];
        if (bDiff !== 0) return bDiff;
        const pDiff = PRIORITY_WEIGHT[a.priority] - PRIORITY_WEIGHT[b.priority];
        if (pDiff !== 0) return pDiff;
        const aDue = a.due_at ? new Date(a.due_at).getTime() : Number.MAX_SAFE_INTEGER;
        const bDue = b.due_at ? new Date(b.due_at).getTime() : Number.MAX_SAFE_INTEGER;
        return aDue - bDue;
      })
      .slice(0, 3);
  }, [actions]);

  const totalBarCount = Math.max(actionCounts.total, 1);

  const handleTouchStart = (e: React.TouchEvent) => {
    if (window.scrollY <= 5) {
      setTouchStartY(e.touches[0].clientY);
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (touchStartY === null) return;
    const diff = e.touches[0].clientY - touchStartY;
    if (diff > 0 && window.scrollY <= 5) {
      setPullDistance(Math.min(diff * 0.5, 80));
    }
  };

  const handleTouchEnd = () => {
    if (pullDistance >= 50) {
      refreshAll(false);
    }
    setTouchStartY(null);
    setPullDistance(0);
  };

  return (
    <div
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      className="min-h-full bg-[#0B0B0D] text-[#F4F0EB] p-4 sm:p-6 lg:p-8 space-y-6"
    >
      {(pullDistance > 15 || refreshing) && (
        <div className="flex items-center justify-center gap-2 py-1.5 px-4 bg-[#151518] border border-white/[0.1] rounded-full shadow-lg w-fit mx-auto font-mono text-[11px] font-semibold text-[#F28B9B]">
          <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
          <span>
            {refreshing
              ? 'Syncing workspace...'
              : pullDistance >= 50
              ? 'Release to refresh'
              : 'Pull down to refresh'}
          </span>
        </div>
      )}

      {/* Editorial Obsidian & Crimson Hero */}
      <section className="relative overflow-hidden bg-[#121215] border border-white/[0.08] rounded-2xl p-6 sm:p-8">
        {/* Subtle Architectural Crimson-Ivory Light Arc (matches approved reference) */}
        <svg
          aria-hidden="true"
          viewBox="0 0 600 320"
          className="pointer-events-none absolute -right-12 -bottom-10 w-[440px] h-[260px] opacity-65"
          fill="none"
        >
          <defs>
            <linearGradient id="cpHeroArcCrimson" x1="0" y1="1" x2="1" y2="0">
              <stop offset="0%" stopColor="#C51F3A" stopOpacity="0" />
              <stop offset="55%" stopColor="#C51F3A" stopOpacity="0.45" />
              <stop offset="100%" stopColor="#F4F0EB" stopOpacity="0.18" />
            </linearGradient>
            <linearGradient id="cpHeroArcIvory" x1="0" y1="1" x2="1" y2="0">
              <stop offset="0%" stopColor="#F4F0EB" stopOpacity="0" />
              <stop offset="65%" stopColor="#F4F0EB" stopOpacity="0.16" />
              <stop offset="100%" stopColor="#C51F3A" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path
            d="M40 310 C 170 270, 320 175, 580 55"
            stroke="url(#cpHeroArcCrimson)"
            strokeWidth="1.5"
          />
          <path
            d="M110 318 C 235 280, 380 195, 595 92"
            stroke="url(#cpHeroArcIvory)"
            strokeWidth="1"
          />
        </svg>

        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          {/* Left: Editorial Copy & Primary CTA */}
          <div className="lg:col-span-6 space-y-5">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-[#96939A]">
                CONVERSATION INTELLIGENCE
              </span>
              {lastUpdated && (
                <span className="font-mono text-[10px] text-[#6B6870]">
                  · Synced {lastUpdated}
                </span>
              )}
            </div>

            <h1 className="font-serif text-4xl sm:text-[2.85rem] lg:text-[3.15rem] font-semibold tracking-[-0.025em] text-[#F4F0EB] leading-[1.03]">
              Make every
              <br />
              conversation{' '}
              <em className="italic text-[#C51F3A] font-normal">count.</em>
            </h1>

            <p className="text-sm sm:text-[15px] text-[#96939A] leading-relaxed max-w-md">
              Turn conversations into clear commitments. Track, follow up and get things done across every WhatsApp thread.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => onNavigate?.('action-tracker', { openScanner: true })}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#C51F3A] hover:bg-[#D62845] text-[#F4F0EB] text-xs sm:text-sm font-semibold shadow-[0_4px_20px_rgba(197,31,58,0.28)] transition"
              >
                <span>Analyze Conversation</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => onNavigate?.('commitment-radar')}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-white/[0.1] bg-[#151518] hover:bg-[#1B1B20] hover:border-white/[0.18] text-xs sm:text-sm font-semibold text-[#F4F0EB] transition"
              >
                <Compass className="w-4 h-4 text-[#C51F3A]" />
                <span>Commitment Radar</span>
              </button>

              <button
                type="button"
                onClick={() => refreshAll(false)}
                disabled={refreshing}
                aria-label="Refresh dashboard"
                className="p-2.5 rounded-xl border border-white/[0.1] bg-[#151518] hover:bg-[#1B1B20] text-[#96939A] hover:text-[#F4F0EB] transition disabled:opacity-50"
              >
                <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin text-[#C51F3A]' : ''}`} />
              </button>
            </div>
          </div>

          {/* Right: Ask ChatPilot Panel + Global Auto-Reply Gate */}
          <div className="lg:col-span-6 space-y-3.5">
            <div className="bg-[#151518]/95 border border-white/[0.08] rounded-2xl p-4 sm:p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-[#2C1319] border border-[#611E2A] text-[#F28B9B] flex items-center justify-center">
                    <Bot className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="font-sans text-sm font-semibold text-[#F4F0EB] block leading-none">
                      Ask ChatPilot AI
                    </span>
                    <span className="font-mono text-[10px] text-[#96939A] mt-1 block">
                      {providers[0]?.model_name || 'qwen/qwen3.8-27b'} · Online
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate?.('assistant')}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#101013] border border-white/[0.1] hover:border-white/[0.2] font-mono text-[11px] font-semibold text-[#F4F0EB] whitespace-nowrap shrink-0 transition"
                >
                  <span>Open AI</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
              </div>

              {/* Interactive Ask ChatPilot AI Prompt Box */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const q = aiQuickPrompt.trim();
                  onNavigate?.('assistant', q ? { prompt: q } : undefined);
                }}
                className="flex items-center gap-2 p-1.5 pl-3.5 rounded-xl bg-[#101013] border border-white/[0.09] focus-within:border-[#C51F3A]/60 transition"
              >
                <input
                  type="text"
                  value={aiQuickPrompt}
                  onChange={(e) => setAiQuickPrompt(e.target.value)}
                  placeholder="Ask about chats or commitments..."
                  className="flex-1 min-w-0 bg-transparent text-xs text-[#F4F0EB] placeholder:text-[#6B6870] border-none outline-none focus:ring-0"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#C51F3A] hover:bg-[#D62845] text-[#F4F0EB] text-[11px] font-semibold transition shrink-0"
                >
                  <span>Ask AI</span>
                  <ArrowUpRight className="w-3 h-3" />
                </button>
              </form>

              {/* Quick AI Prompts */}
              <div className="flex flex-wrap gap-1.5">
                {[
                  'Summarize overdue commitments',
                  'Draft follow-up for today’s tasks',
                  'Review pending reply drafts',
                ].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => onNavigate?.('assistant', { prompt: preset })}
                    className="px-2.5 py-1 rounded-lg bg-[#101013] hover:bg-[#1B1B20] border border-white/[0.07] text-[11px] font-medium text-[#96939A] hover:text-[#F4F0EB] transition"
                  >
                    {preset}
                  </button>
                ))}
              </div>

              {/* Compact Horizon Progress Bar */}
              <div className="pt-2.5 border-t border-white/[0.07] space-y-2">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#96939A]">
                    Commitment Horizon
                  </span>
                  <button
                    type="button"
                    onClick={() => onNavigate?.('commitment-radar')}
                    className="font-mono text-[10px] font-semibold text-[#F28B9B] hover:underline"
                  >
                    {actionCounts.overdue} overdue · {actionCounts.today} today
                  </button>
                </div>
                <div className="h-1.5 w-full rounded-full bg-[#0B0B0D] overflow-hidden flex border border-white/[0.05]">
                  {actionCounts.overdue > 0 && (
                    <div
                      style={{ width: `${(actionCounts.overdue / totalBarCount) * 100}%` }}
                      className="bg-[#C51F3A] h-full transition-all duration-300"
                      title={`Overdue: ${actionCounts.overdue}`}
                    />
                  )}
                  {actionCounts.today > 0 && (
                    <div
                      style={{ width: `${(actionCounts.today / totalBarCount) * 100}%` }}
                      className="bg-[#F4F0EB] h-full transition-all duration-300"
                      title={`Due Today: ${actionCounts.today}`}
                    />
                  )}
                  {actionCounts.upcoming > 0 && (
                    <div
                      style={{ width: `${(actionCounts.upcoming / totalBarCount) * 100}%` }}
                      className="bg-[#D4983D] h-full transition-all duration-300"
                      title={`Upcoming: ${actionCounts.upcoming}`}
                    />
                  )}
                  {actionCounts.completed > 0 && (
                    <div
                      style={{ width: `${(actionCounts.completed / totalBarCount) * 100}%` }}
                      className="bg-[#6E9A74] h-full transition-all duration-300"
                      title={`Completed: ${actionCounts.completed}`}
                    />
                  )}
                </div>
              </div>
            </div>

            {/* Global Auto-Reply Gate */}
            <div className="bg-[#151518] px-4 py-3 rounded-xl border border-white/[0.08] flex items-center justify-between gap-4">
              <div>
                <span className="font-mono text-[11px] uppercase font-semibold tracking-wider text-[#F4F0EB] block">
                  Global Auto-Reply Gate
                </span>
                <span className="text-xs text-[#96939A]">
                  {isAutoReplyOn
                    ? 'Active · 2s cadence dispatch enabled'
                    : 'Paused · Drafts quarantined in Reply Inbox'}
                </span>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={isAutoReplyOn}
                onClick={handleToggleAutoReply}
                disabled={toggling}
                className={`relative inline-flex h-7 w-12 items-center rounded-full transition-colors duration-200 shrink-0 ${
                  isAutoReplyOn ? 'bg-[#C51F3A]' : 'bg-[#26262E]'
                }`}
                aria-label="Toggle Global Auto-Reply"
              >
                <span
                  className={`inline-block h-5 w-5 transform rounded-full bg-[#F4F0EB] shadow-xs transition-transform duration-200 ${
                    isAutoReplyOn ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>
          </div>
        </div>

        {/* 4 Signature Obsidian KPI Cards (matching reference layout) */}
        <div className="relative z-10 mt-7 grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          <button
            type="button"
            onClick={() => onNavigate?.('action-tracker')}
            className="text-left p-4 rounded-xl bg-[#151518] hover:bg-[#19191E] border border-white/[0.08] hover:border-[#C51F3A]/45 transition group"
          >
            <div className="flex items-center justify-between mb-3">
              <span className="w-7 h-7 rounded-lg bg-[#2C1319] border border-[#611E2A] text-[#F28B9B] flex items-center justify-center">
                <MessageSquare className="w-3.5 h-3.5" />
              </span>
              <ArrowUpRight className="w-3.5 h-3.5 text-[#6B6870] group-hover:text-[#F4F0EB] transition" />
            </div>
            <div className="font-sans text-2xl sm:text-3xl font-bold tracking-tight text-[#F4F0EB]">
              {actionCounts.total}
            </div>
            <div className="text-xs font-medium text-[#96939A] mt-0.5">
              Total Actions
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate?.('action-tracker')}
            className="text-left p-4 rounded-xl bg-[#151518] hover:bg-[#19191E] border border-white/[0.08] hover:border-[#6E9A74]/45 transition group"
          >
            <div className="flex items-center justify-between mb-3">
              <span className="w-7 h-7 rounded-lg bg-[#1D261D] border border-[#334434] text-[#9BC49E] flex items-center justify-center">
                <CheckCircle2 className="w-3.5 h-3.5" />
              </span>
              <ArrowUpRight className="w-3.5 h-3.5 text-[#6B6870] group-hover:text-[#F4F0EB] transition" />
            </div>
            <div className="font-sans text-2xl sm:text-3xl font-bold tracking-tight text-[#F4F0EB]">
              {actionCounts.completed}
            </div>
            <div className="text-xs font-medium text-[#96939A] mt-0.5">
              Completed
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate?.('commitment-radar')}
            className="text-left p-4 rounded-xl bg-[#151518] hover:bg-[#19191E] border border-white/[0.08] hover:border-[#C51F3A]/45 transition group"
          >
            <div className="flex items-center justify-between mb-3">
              <span className="w-7 h-7 rounded-lg bg-[#2C1319] border border-[#611E2A] text-[#F28B9B] flex items-center justify-center">
                <Calendar className="w-3.5 h-3.5" />
              </span>
              {actionCounts.overdue > 0 && (
                <span className="font-mono text-[10px] font-semibold text-[#F28B9B]">
                  {actionCounts.overdue} overdue
                </span>
              )}
            </div>
            <div className="font-sans text-2xl sm:text-3xl font-bold tracking-tight text-[#F4F0EB]">
              {actionCounts.today}
            </div>
            <div className="text-xs font-medium text-[#96939A] mt-0.5">
              Due Today
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate?.('commitment-radar')}
            className="text-left p-4 rounded-xl bg-[#151518] hover:bg-[#19191E] border border-white/[0.08] hover:border-[#D4983D]/45 transition group"
          >
            <div className="flex items-center justify-between mb-3">
              <span className="w-7 h-7 rounded-lg bg-[#292115] border border-[#4A3921] text-[#DFAC5C] flex items-center justify-center">
                <Clock className="w-3.5 h-3.5" />
              </span>
              <ArrowUpRight className="w-3.5 h-3.5 text-[#6B6870] group-hover:text-[#F4F0EB] transition" />
            </div>
            <div className="font-sans text-2xl sm:text-3xl font-bold tracking-tight text-[#F4F0EB]">
              {actionCounts.upcoming}
            </div>
            <div className="text-xs font-medium text-[#96939A] mt-0.5">
              Upcoming
            </div>
          </button>
        </div>
      </section>

      {/* Operational System Cards (Preserved ChatPilot Telemetry) */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => onNavigate?.('chats')}
          className="text-left bg-[#151518] border border-white/[0.08] hover:border-white/[0.18] rounded-2xl p-4 flex flex-col justify-between transition group"
        >
          <div className="flex items-center justify-between pb-2.5 mb-2.5 border-b border-white/[0.06]">
            <span className="font-mono text-[10px] text-[#96939A] uppercase tracking-[0.14em] font-semibold">
              Registry Channels
            </span>
            <Users className="w-3.5 h-3.5 text-[#6B6870] group-hover:text-[#F4F0EB] transition-colors" />
          </div>
          <div>
            <p className="text-xs font-medium text-[#96939A]">Contacts & Entities</p>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="font-sans text-2xl font-bold text-[#F4F0EB]">
                {loading ? '—' : String(activeCount).padStart(2, '0')}
              </span>
              <span className="font-mono text-[11px] text-[#6B6870]">
                Active / {totalContacts} Total
              </span>
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate?.('reply-inbox')}
          className="text-left bg-[#151518] border border-white/[0.08] hover:border-[#C51F3A]/45 rounded-2xl p-4 flex flex-col justify-between transition group"
        >
          <div className="flex items-center justify-between gap-2 pb-2.5 mb-2.5 border-b border-white/[0.06]">
            <span className="font-mono text-[10px] text-[#F28B9B] uppercase tracking-[0.1em] font-semibold truncate">
              Ratification Docket
            </span>
            <span className="px-2 py-0.5 rounded-full bg-[#2C1319] border border-[#611E2A] text-[#F28B9B] font-mono text-[9px] font-bold shrink-0 whitespace-nowrap">
              HELD
            </span>
          </div>
          <div>
            <p className="text-xs font-medium text-[#96939A]">Pending Drafts</p>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="font-sans text-2xl font-bold text-[#F4F0EB]">
                {loading ? '—' : String(pendingCount).padStart(2, '0')}
              </span>
              <span className="font-mono text-[11px] text-[#6B6870]">
                Awaiting sign-off
              </span>
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate?.('ai-providers')}
          className="text-left bg-[#151518] border border-white/[0.08] hover:border-white/[0.18] rounded-2xl p-4 flex flex-col justify-between transition group"
        >
          <div className="flex items-center justify-between pb-2.5 mb-2.5 border-b border-white/[0.06]">
            <span className="font-mono text-[10px] text-[#96939A] uppercase tracking-[0.14em] font-semibold">
              AI Engine Core
            </span>
            <Bot className="w-3.5 h-3.5 text-[#96939A] group-hover:text-[#F4F0EB] transition-colors" />
          </div>
          <div>
            <p className="text-xs font-medium text-[#96939A]">Primary Model</p>
            <div className="mt-1">
              <span className="font-sans text-base font-semibold text-[#F4F0EB] truncate block">
                {providers[0]?.model_name || 'Groq Qwen-3.8'}
              </span>
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate?.('settings')}
          className="text-left bg-[#151518] border border-white/[0.08] hover:border-white/[0.18] rounded-2xl p-4 flex flex-col justify-between transition group"
        >
          <div className="flex items-center justify-between pb-2.5 mb-2.5 border-b border-white/[0.06]">
            <span className="font-mono text-[10px] text-[#96939A] uppercase tracking-[0.14em] font-semibold">
              Companion Bridge
            </span>
            <Radio className="w-3.5 h-3.5 text-[#C51F3A]" />
          </div>
          <div>
            <p className="text-xs font-medium text-[#96939A]">Active Companion</p>
            <div className="flex items-center justify-between mt-1">
              <span className="font-sans text-base font-semibold text-[#F4F0EB]">
                Redmi Note 13P
              </span>
              <span className="px-2 py-0.5 rounded-full bg-[#1D261D] border border-[#334434] text-[#9BC49E] font-mono text-[9px] font-bold">
                ONLINE
              </span>
            </div>
          </div>
        </button>
      </section>

      {/* Split Lower Workspace: Commitment Radar Queue + Live Telemetry Feed */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Commitment Radar Quick Queue */}
        <section className="lg:col-span-5 bg-[#151518] border border-white/[0.08] rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-3 pb-3 border-b border-white/[0.07]">
            <div className="min-w-0">
              <h2 className="font-serif text-lg font-semibold text-[#F4F0EB]">
                Commitment Radar
              </h2>
              <p className="text-xs text-[#96939A]">
                Prioritized actions with original conversation evidence
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate?.('commitment-radar')}
              className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#101013] hover:bg-[#1B1B20] border border-white/[0.1] font-mono text-[10px] font-semibold text-[#F4F0EB] whitespace-nowrap shrink-0 transition"
            >
              <span>View All</span>
              <ArrowRight className="w-3 h-3" />
            </button>
          </div>

          {actionsLoading ? (
            <div className="space-y-2.5 animate-pulse">
              <div className="h-20 bg-[#1B1B20] rounded-xl" />
              <div className="h-20 bg-[#1B1B20] rounded-xl" />
            </div>
          ) : attentionActions.length === 0 ? (
            <div className="p-8 rounded-xl bg-[#101013] border border-dashed border-white/[0.1] text-center space-y-2">
              <Clock className="w-5 h-5 text-[#96939A] mx-auto" />
              <p className="text-xs font-semibold text-[#F4F0EB]">No urgent commitments</p>
              <p className="text-[11px] text-[#96939A]">
                Run dry-run analysis in the Action Tracker to capture commitments from conversations.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {attentionActions.map((act) => {
                const dl = formatDeadlineRelative(act.due_at, act.due_date_text);
                const isBusy = busyActionId === act.id;
                const quote = act.evidence.sourceMessage?.body?.trim();
                return (
                  <div
                    key={act.id}
                    className="p-3.5 rounded-xl bg-[#101013] border border-white/[0.08] hover:border-white/[0.16] transition space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onNavigate?.('commitment-radar', { actionId: act.id })}
                        className="text-left text-xs sm:text-sm font-semibold text-[#F4F0EB] hover:text-[#F28B9B] transition"
                      >
                        {act.title}
                      </button>
                      <PriorityBadge priority={act.priority} compact />
                    </div>

                    {quote && (
                      <p className="text-[11px] text-[#96939A] italic line-clamp-1 flex items-center gap-1.5">
                        <MessageSquareQuote className="w-3 h-3 text-[#C51F3A] shrink-0" />
                        <span className="truncate">"{quote}"</span>
                      </p>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/[0.06]">
                      <span
                        className={`inline-flex items-center gap-1 font-mono text-[10px] font-medium whitespace-nowrap ${
                          dl.isOverdue ? 'text-[#F28B9B]' : 'text-[#96939A]'
                        }`}
                      >
                        {dl.isOverdue ? (
                          <AlertTriangle className="w-3 h-3 shrink-0" />
                        ) : (
                          <Calendar className="w-3 h-3 shrink-0" />
                        )}
                        <span className="truncate max-w-[180px]">{act.evidence.contactName} · {dl.primary}</span>
                      </span>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {act.status === 'suggested' && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => confirmAction(act.id)}
                            className="px-2 py-0.5 rounded-md bg-[#1B1B20] hover:bg-[#24242C] border border-white/[0.1] text-[#F4F0EB] text-[10px] font-semibold disabled:opacity-50"
                          >
                            Confirm
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => completeAction(act.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-[#263024] hover:bg-[#313E2E] text-[#D7EAD8] border border-[#455A42] text-[10px] font-semibold disabled:opacity-50"
                        >
                          <Check className="w-2.5 h-2.5" />
                          <span>Complete</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Right: Live Inbound Wire & Telemetry Feed (Preserved) */}
        <section className="lg:col-span-7 bg-[#151518] border border-white/[0.08] rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-white/[0.07]">
            <div>
              <h2 className="font-serif text-lg font-semibold text-[#F4F0EB]">
                Live Inbound Wire & Telemetry Feed
              </h2>
              <p className="text-xs text-[#96939A]">
                Chronological notification stream and dispatch log
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate?.('activity')}
              className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#101013] hover:bg-[#1B1B20] border border-white/[0.1] font-mono text-[10px] font-semibold text-[#F4F0EB] transition"
            >
              <span>View All</span>
              <ArrowRight className="w-3 h-3" />
            </button>
          </div>

          <div className="space-y-2.5">
            {activities.length > 0 ? (
              activities.slice(0, 5).map((act, idx) => {
                const incoming = act.metadata?.incoming_message;
                const reply = act.metadata?.reply_text || act.metadata?.draft_text;
                return (
                  <div
                    key={act.id || idx}
                    className="p-3.5 bg-[#101013] rounded-xl border border-white/[0.07] flex flex-col gap-2 text-xs"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 min-w-0">
                        <span className="font-mono text-[10px] text-[#F28B9B] font-semibold shrink-0">
                          [
                          {new Date(act.created_at || Date.now()).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                            second: '2-digit',
                          })}
                          ]
                        </span>
                        <span className="font-semibold text-[#F4F0EB] break-all">
                          {act.action || act.event_type || 'Incoming Transmission'}
                        </span>
                        <span className="text-[#96939A] break-words">
                          {act.details || act.description || 'Logged via gateway'}
                        </span>
                      </div>
                      <span className="font-mono text-[10px] font-semibold px-2 py-0.5 bg-[#151518] rounded-full border border-white/[0.08] text-[#96939A] shrink-0 self-start sm:self-auto">
                        {act.status || 'PROCESSED'}
                      </span>
                    </div>

                    {(incoming || reply) && (
                      <div className="p-2.5 bg-[#151518] rounded-xl border border-white/[0.06] space-y-1">
                        {incoming && (
                          <p className="text-[#96939A]">
                            <span className="font-mono text-[10px] font-semibold text-[#6B6870] uppercase mr-1.5">
                              Inbound:
                            </span>
                            "{incoming}"
                          </p>
                        )}
                        {reply && (
                          <p className="text-[#F4F0EB] font-medium">
                            <span className="font-mono text-[10px] font-semibold text-[#9BC49E] uppercase mr-1.5">
                              Draft:
                            </span>
                            "{reply}"
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                );
              })
            ) : (
              <div className="p-8 bg-[#101013] rounded-xl border border-dashed border-white/[0.1] text-center space-y-1">
                <CheckCircle2 className="w-5 h-5 text-[#6E9A74] mx-auto" />
                <p className="text-xs font-semibold text-[#F4F0EB]">
                  System running in nominal state
                </p>
                <p className="text-[11px] text-[#96939A]">
                  No recent wire signals detected.
                </p>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
