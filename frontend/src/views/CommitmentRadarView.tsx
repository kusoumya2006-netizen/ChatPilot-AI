import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Inbox,
  MessageSquareQuote,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { useActionsContext } from '../context/ActionsContext';
import {
  BUCKET_WEIGHT,
  PRIORITY_WEIGHT,
  formatDeadlineRelative,
  formatTimestamp,
  getConversationDisplayName,
} from '../lib/actionUtils';
import type { ActionPriority, ActionStatus, EnrichedAction } from '../types/actions';
import { ActionDetailDrawer } from '../components/ui/ActionDetailDrawer';
import { NoticeBanner } from '../components/ui/NoticeBanner';
import { PageHeader } from '../components/ui/PageHeader';
import { ActionStatusBadge, PriorityBadge } from '../components/ui/StatusBadge';

interface CommitmentRadarViewProps {
  onOpenTracker: (openScanner?: boolean) => void;
  initialActionId?: string | null;
}

type HorizonFilter =
  | 'board'
  | 'next7'
  | 'overdue'
  | 'today'
  | 'upcoming'
  | 'unscheduled'
  | 'resolved';

type SortOption = 'urgency' | 'due_asc' | 'confidence_desc' | 'newest';

export const CommitmentRadarView: React.FC<CommitmentRadarViewProps> = ({
  onOpenTracker,
  initialActionId = null,
}) => {
  const {
    actions,
    conversations,
    counts,
    loading,
    refreshing,
    error,
    busyActionId,
    notice,
    setNotice,
    refresh,
    confirmAction,
    completeAction,
    dismissAction,
    updateActionDetails,
    removeAction,
  } = useActionsContext();

  const [horizon, setHorizon] = useState<HorizonFilter>('board');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | ActionStatus>('all');
  const [priorityFilter, setPriorityFilter] = useState<'all' | 'high_urgent' | ActionPriority>('all');
  const [conversationFilter, setConversationFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<SortOption>('urgency');
  const [showResolvedDrawer, setShowResolvedDrawer] = useState(false);
  const [selectedActionId, setSelectedActionId] = useState<string | null>(initialActionId);

  const selectedAction = useMemo(
    () => actions.find((a) => a.id === selectedActionId) || null,
    [actions, selectedActionId]
  );

  const filteredActions = useMemo(() => {
    const q = search.trim().toLowerCase();
    const now = Date.now();
    const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;

    const list = actions.filter((action) => {
      if (horizon === 'next7') {
        if (action.bucket === 'resolved') return false;
        if (action.bucket === 'upcoming' && action.due_at) {
          const dueMs = new Date(action.due_at).getTime();
          if (dueMs - now > sevenDaysMs) return false;
        }
      } else if (horizon === 'overdue' && action.bucket !== 'overdue') {
        return false;
      } else if (horizon === 'today' && action.bucket !== 'today') {
        return false;
      } else if (horizon === 'upcoming' && action.bucket !== 'upcoming') {
        return false;
      } else if (horizon === 'unscheduled' && action.bucket !== 'unscheduled') {
        return false;
      } else if (horizon === 'resolved' && action.bucket !== 'resolved') {
        return false;
      }

      if (statusFilter !== 'all' && action.status !== statusFilter) {
        return false;
      }

      if (priorityFilter === 'high_urgent') {
        if (action.priority !== 'urgent' && action.priority !== 'high') return false;
      } else if (priorityFilter !== 'all' && action.priority !== priorityFilter) {
        return false;
      }

      if (conversationFilter !== 'all' && action.conversation_id !== conversationFilter) {
        return false;
      }

      if (q) {
        const hay = [
          action.title,
          action.description,
          action.evidence.contactName,
          action.evidence.sourceMessage?.body,
          action.due_date_text,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }

      return true;
    });

    const sorted = [...list].sort((a, b) => {
      if (sortBy === 'urgency') {
        const bDiff = BUCKET_WEIGHT[a.bucket] - BUCKET_WEIGHT[b.bucket];
        if (bDiff !== 0) return bDiff;
        const pDiff = PRIORITY_WEIGHT[a.priority] - PRIORITY_WEIGHT[b.priority];
        if (pDiff !== 0) return pDiff;
      }

      if (sortBy === 'due_asc' || sortBy === 'urgency') {
        const aDue = a.due_at ? new Date(a.due_at).getTime() : Number.MAX_SAFE_INTEGER;
        const bDue = b.due_at ? new Date(b.due_at).getTime() : Number.MAX_SAFE_INTEGER;
        if (aDue !== bDue) return aDue - bDue;
      }

      if (sortBy === 'confidence_desc') {
        const cDiff = (b.extraction_confidence || 0) - (a.extraction_confidence || 0);
        if (cDiff !== 0) return cDiff;
      }

      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });

    return sorted;
  }, [actions, horizon, search, statusFilter, priorityFilter, conversationFilter, sortBy]);

  const todayItems = useMemo(
    () => filteredActions.filter((a) => a.bucket === 'today'),
    [filteredActions]
  );
  const upcomingItems = useMemo(
    () => filteredActions.filter((a) => a.bucket === 'upcoming'),
    [filteredActions]
  );
  const overdueItems = useMemo(
    () => filteredActions.filter((a) => a.bucket === 'overdue'),
    [filteredActions]
  );
  const unscheduledItems = useMemo(
    () => filteredActions.filter((a) => a.bucket === 'unscheduled'),
    [filteredActions]
  );
  const resolvedItems = useMemo(
    () => actions.filter((a) => a.bucket === 'resolved'),
    [actions]
  );

  const hasActiveFilters =
    search.trim() !== '' ||
    statusFilter !== 'all' ||
    priorityFilter !== 'all' ||
    conversationFilter !== 'all';

  const resetFilters = () => {
    setSearch('');
    setStatusFilter('all');
    setPriorityFilter('all');
    setConversationFilter('all');
  };

  const renderCommitmentCard = (action: EnrichedAction, compact = false) => {
    const isBusy = busyActionId === action.id;
    const isActive = action.status === 'suggested' || action.status === 'confirmed';
    const deadline = formatDeadlineRelative(action.due_at, action.due_date_text);
    const quote = action.evidence.sourceMessage?.body?.trim();
    const quoteTime =
      action.evidence.sourceMessage?.message_timestamp ||
      action.evidence.sourceMessage?.created_at;

    return (
      <article
        key={action.id}
        className={`group rounded-xl border bg-[#101013] transition-all duration-150 ${
          action.bucket === 'overdue'
            ? 'border-[#611E2A] hover:border-[#C51F3A]'
            : 'border-white/[0.08] hover:border-white/[0.18]'
        } ${compact ? 'p-3.5' : 'p-4'}`}
      >
        <div className="flex items-start gap-3">
          {/* Quick Complete Checkbox */}
          <button
            type="button"
            disabled={isBusy || !isActive}
            onClick={() => isActive && completeAction(action.id)}
            title={isActive ? 'Mark as completed' : `Status: ${action.status}`}
            aria-label={isActive ? `Complete ${action.title}` : action.title}
            className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition ${
              action.status === 'completed'
                ? 'bg-[#263024] border-[#455A42] text-[#9BC49E]'
                : action.status === 'dismissed'
                ? 'bg-[#151518] border-white/[0.08] text-[#6B6870] cursor-default'
                : 'border-white/[0.2] bg-[#151518] hover:border-[#6E9A74] hover:bg-[#263024] text-transparent hover:text-[#9BC49E]'
            } disabled:opacity-60`}
          >
            <Check className="w-3.5 h-3.5" />
          </button>

          {/* Main Content */}
          <div className="flex-1 min-w-0 space-y-2">
            <div className="flex items-start justify-between gap-2">
              <button
                type="button"
                onClick={() => setSelectedActionId(action.id)}
                className="text-left font-sans text-sm font-semibold text-[#F4F0EB] hover:text-[#F28B9B] transition leading-snug"
              >
                {action.title}
              </button>
              <PriorityBadge priority={action.priority} reason={action.priorityReason} compact />
            </div>

            {/* Deadline & Status Metadata */}
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span
                className={`inline-flex items-center gap-1 font-mono text-[11px] font-medium ${
                  deadline.isOverdue && isActive
                    ? 'text-[#F28B9B]'
                    : action.bucket === 'today'
                    ? 'text-[#F4F0EB]'
                    : 'text-[#96939A]'
                }`}
              >
                <Calendar className="w-3 h-3 shrink-0" />
                <span>{deadline.primary}</span>
              </span>
              <ActionStatusBadge status={action.status} compact />
              <span className="font-mono text-[10px] text-[#6B6870]">
                {Math.round((action.extraction_confidence || 0) * 100)}% conf.
              </span>
            </div>

            {/* Original Conversation Evidence */}
            <div
              onClick={() => setSelectedActionId(action.id)}
              className="cursor-pointer rounded-lg bg-[#151518] border border-white/[0.07] border-l-2 border-l-[#C51F3A] px-3 py-2 space-y-1 hover:bg-[#19191E] transition"
            >
              <div className="flex items-center justify-between gap-2 text-[11px] text-[#96939A]">
                <span className="inline-flex items-center gap-1 font-medium truncate">
                  <MessageSquareQuote className="w-3 h-3 text-[#C51F3A] shrink-0" />
                  <span className="truncate">{action.evidence.contactName}</span>
                </span>
                {quoteTime && (
                  <span className="font-mono text-[10px] text-[#6B6870] shrink-0">
                    {formatTimestamp(quoteTime)}
                  </span>
                )}
              </div>
              <p className="text-xs text-[#F4F0EB]/85 line-clamp-2 italic leading-relaxed">
                {quote
                  ? `"${quote}"`
                  : action.evidence.evidenceStatus === 'loading'
                  ? 'Loading source message...'
                  : 'Source message outside latest 100-message window — click to inspect ID.'}
              </p>
            </div>

            {/* Clear Status Controls */}
            <div className="pt-1 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {action.status === 'suggested' && (
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => confirmAction(action.id)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#1B1B20] hover:bg-[#24242C] border border-white/[0.12] text-[#F4F0EB] text-[11px] font-semibold transition disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-3 h-3 text-[#DFAC5C]" />
                    <span>Confirm</span>
                  </button>
                )}

                {isActive && (
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => completeAction(action.id)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#263024] hover:bg-[#313E2E] text-[#D7EAD8] border border-[#455A42] text-[11px] font-semibold transition disabled:opacity-50"
                  >
                    <Check className="w-3 h-3" />
                    <span>Complete</span>
                  </button>
                )}

                {isActive && (
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => dismissAction(action.id)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#151518] hover:bg-[#1B1B20] text-[#96939A] hover:text-[#F4F0EB] border border-white/[0.1] text-[11px] font-medium transition disabled:opacity-50"
                  >
                    <X className="w-3 h-3" />
                    <span>Dismiss</span>
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => setSelectedActionId(action.id)}
                className="inline-flex items-center gap-1 font-mono text-[10px] font-semibold text-[#96939A] hover:text-[#F28B9B] transition"
              >
                <span>Details</span>
                <ArrowRight className="w-3 h-3" />
              </button>
            </div>
          </div>
        </div>
      </article>
    );
  };

  return (
    <div className="min-h-full bg-[#0B0B0D] text-[#F4F0EB] p-4 sm:p-6 lg:p-8 space-y-6">
      <PageHeader
        eyebrow="COMMITMENT RADAR"
        title="Your commitments, at a glance."
        subtitle="A focused view of what needs your attention across today, upcoming deadlines, and overdue follow-ups."
        actions={
          <>
            <button
              type="button"
              onClick={refresh}
              disabled={refreshing}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-white/[0.1] bg-[#151518] hover:bg-[#1B1B20] text-xs font-semibold text-[#F4F0EB] transition disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin text-[#C51F3A]' : ''}`} />
              <span>{refreshing ? 'Syncing...' : 'Refresh'}</span>
            </button>

            <button
              type="button"
              onClick={() => onOpenTracker(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#C51F3A] hover:bg-[#D62845] text-[#F4F0EB] text-xs font-semibold shadow-[0_2px_14px_rgba(197,31,58,0.28)] transition"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Analyze Conversation</span>
            </button>
          </>
        }
      />

      <NoticeBanner notice={notice} onDismiss={() => setNotice(null)} />

      {/* Summary Cards Strip matching Crimson Reference */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <button
          type="button"
          onClick={() => setHorizon('today')}
          className="text-left p-4 rounded-xl bg-[#151518] border border-white/[0.08] border-t-2 border-t-[#C51F3A] hover:bg-[#19191E] transition"
        >
          <div className="flex items-center justify-between mb-1">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#F28B9B]">
              Due Today
            </span>
            <Clock className="w-3.5 h-3.5 text-[#C51F3A]" />
          </div>
          <div className="font-sans text-2xl font-bold text-[#F4F0EB]">{counts.today}</div>
        </button>

        <button
          type="button"
          onClick={() => setHorizon('upcoming')}
          className="text-left p-4 rounded-xl bg-[#151518] border border-white/[0.08] border-t-2 border-t-[#D4983D] hover:bg-[#19191E] transition"
        >
          <div className="flex items-center justify-between mb-1">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#DFAC5C]">
              Upcoming
            </span>
            <Calendar className="w-3.5 h-3.5 text-[#D4983D]" />
          </div>
          <div className="font-sans text-2xl font-bold text-[#F4F0EB]">{counts.upcoming}</div>
        </button>

        <button
          type="button"
          onClick={() => setHorizon('resolved')}
          className="text-left p-4 rounded-xl bg-[#151518] border border-white/[0.08] border-t-2 border-t-[#6E9A74] hover:bg-[#19191E] transition"
        >
          <div className="flex items-center justify-between mb-1">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#9BC49E]">
              Completed
            </span>
            <CheckCircle2 className="w-3.5 h-3.5 text-[#6E9A74]" />
          </div>
          <div className="font-sans text-2xl font-bold text-[#F4F0EB]">{counts.completed}</div>
        </button>
      </section>

      {/* Error State */}
      {error && (
        <div className="p-4 rounded-xl bg-[#251216] border border-[#611E2A] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-sm text-[#F28B9B]">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">Unable to load commitments</p>
              <p className="text-xs opacity-90">{error}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={refresh}
            className="px-3.5 py-1.5 rounded-lg bg-[#C51F3A] text-[#F4F0EB] text-xs font-semibold hover:bg-[#D62845] self-start sm:self-auto"
          >
            Retry
          </button>
        </div>
      )}

      {/* Horizon & Filter Bar */}
      <section className="bg-[#151518] border border-white/[0.08] rounded-2xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Horizon Tabs */}
          <div className="inline-flex flex-wrap gap-1 p-1 bg-[#101013] border border-white/[0.07] rounded-xl">
            {(
              [
                { id: 'board', label: 'Radar Board', count: counts.today + counts.upcoming + counts.overdue },
                { id: 'next7', label: 'Next 7 Days', count: undefined },
                { id: 'today', label: 'Due Today', count: counts.today },
                { id: 'upcoming', label: 'Upcoming', count: counts.upcoming },
                { id: 'overdue', label: 'Overdue', count: counts.overdue },
                { id: 'unscheduled', label: 'Unscheduled', count: counts.unscheduled },
                { id: 'resolved', label: 'Resolved', count: counts.resolved },
              ] as const
            ).map((tab) => {
              const active = horizon === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setHorizon(tab.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                    active
                      ? 'bg-[#C51F3A] text-[#F4F0EB]'
                      : 'text-[#96939A] hover:text-[#F4F0EB] hover:bg-white/[0.05]'
                  }`}
                >
                  <span>{tab.label}</span>
                  {tab.count !== undefined && (
                    <span
                      className={`px-1.5 py-0.2 rounded-full font-mono text-[10px] ${
                        active
                          ? 'bg-black/25 text-[#F4F0EB]'
                          : tab.id === 'overdue' && tab.count > 0
                          ? 'bg-[#2C1319] text-[#F28B9B]'
                          : 'bg-[#1B1B20] text-[#96939A]'
                      }`}
                    >
                      {tab.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Sort Dropdown */}
          <div className="flex items-center gap-2">
            <label htmlFor="radar-sort" className="font-mono text-[10px] font-semibold uppercase text-[#96939A]">
              Sort
            </label>
            <select
              id="radar-sort"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              className="px-3 py-1.5 rounded-lg border border-white/[0.1] bg-[#101013] text-xs font-medium text-[#F4F0EB]"
            >
              <option value="urgency">Urgency & Deadline</option>
              <option value="due_asc">Deadline (Soonest)</option>
              <option value="confidence_desc">Highest Confidence</option>
              <option value="newest">Newest Extracted</option>
            </select>
          </div>
        </div>

        {/* Search & Secondary Filters */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5 pt-2 border-t border-white/[0.06]">
          <div className="lg:col-span-5 flex items-center gap-2 px-3 py-2 rounded-xl bg-[#101013] border border-white/[0.08]">
            <Search className="w-4 h-4 text-[#6B6870] shrink-0" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search commitment title, contact, or quoted message..."
              className="w-full bg-transparent text-xs text-[#F4F0EB] placeholder:text-[#6B6870] border-none outline-none focus:ring-0"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="text-[#96939A] hover:text-[#F4F0EB]"
                aria-label="Clear search"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | ActionStatus)}
            className="lg:col-span-2 px-3 py-2 rounded-xl border border-white/[0.09] bg-[#101013] text-xs font-medium text-[#F4F0EB]"
          >
            <option value="all">Status: All</option>
            <option value="suggested">Suggested</option>
            <option value="confirmed">Confirmed</option>
            <option value="completed">Completed</option>
            <option value="dismissed">Dismissed</option>
          </select>

          <select
            aria-label="Filter by priority"
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value as any)}
            className="lg:col-span-2 px-3 py-2 rounded-xl border border-white/[0.09] bg-[#101013] text-xs font-medium text-[#F4F0EB]"
          >
            <option value="all">Priority: All</option>
            <option value="high_urgent">Urgent & High</option>
            <option value="normal">Medium</option>
            <option value="low">Low</option>
          </select>

          <select
            aria-label="Filter by conversation"
            value={conversationFilter}
            onChange={(e) => setConversationFilter(e.target.value)}
            className="lg:col-span-3 px-3 py-2 rounded-xl border border-white/[0.09] bg-[#101013] text-xs font-medium text-[#F4F0EB]"
          >
            <option value="all">All Conversations</option>
            {conversations.map((conv) => (
              <option key={conv.id} value={conv.id}>
                {getConversationDisplayName(conv)}
              </option>
            ))}
          </select>
        </div>

        {hasActiveFilters && (
          <div className="flex items-center justify-between text-xs text-[#96939A] pt-1">
            <span>
              Showing <strong className="text-[#F4F0EB]">{filteredActions.length}</strong> matching commitments
            </span>
            <button
              type="button"
              onClick={resetFilters}
              className="font-mono text-[11px] font-semibold text-[#F28B9B] hover:underline"
            >
              Reset filters
            </button>
          </div>
        )}
      </section>

      {/* Loading State */}
      {loading ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {[0, 1, 2].map((col) => (
            <div key={col} className="bg-[#151518] border border-white/[0.08] rounded-2xl p-5 space-y-3 animate-pulse">
              <div className="h-5 w-32 bg-[#1B1B20] rounded" />
              <div className="h-24 bg-[#101013] rounded-xl" />
              <div className="h-24 bg-[#101013] rounded-xl" />
            </div>
          ))}
        </div>
      ) : actions.length === 0 ? (
        /* Global Empty State */
        <div className="bg-[#151518] border border-white/[0.08] rounded-2xl p-10 sm:p-14 text-center max-w-2xl mx-auto space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-[#101013] border border-white/[0.09] flex items-center justify-center mx-auto text-[#C51F3A]">
            <Inbox className="w-6 h-6" />
          </div>
          <div className="space-y-1.5">
            <h2 className="font-serif text-xl font-semibold text-[#F4F0EB]">
              No commitments tracked yet
            </h2>
            <p className="text-sm text-[#96939A] max-w-md mx-auto leading-relaxed">
              Scan a WhatsApp conversation in the Action Tracker using dry-run extraction, then save the suggestions you want to track here.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onOpenTracker(true)}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#C51F3A] hover:bg-[#D62845] text-[#F4F0EB] text-xs font-semibold shadow-[0_2px_14px_rgba(197,31,58,0.28)] transition"
          >
            <Sparkles className="w-4 h-4" />
            <span>Scan Conversations for Actions</span>
          </button>
        </div>
      ) : horizon === 'board' || horizon === 'next7' ? (
        /* Three-Column Signature Commitment Radar Board */
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
            {/* Column 1: Due Today */}
            <section className="bg-[#151518] border border-white/[0.08] border-t-2 border-t-[#F4F0EB] rounded-2xl p-4 sm:p-5 space-y-3.5">
              <div className="flex items-center justify-between pb-2.5 border-b border-white/[0.07]">
                <div>
                  <h2 className="font-sans text-base font-semibold text-[#F4F0EB]">
                    Due Today ({todayItems.length})
                  </h2>
                  <p className="text-[11px] text-[#96939A]">Needs attention before end of day</p>
                </div>
                <Clock className="w-4 h-4 text-[#F4F0EB]" />
              </div>

              {todayItems.length === 0 ? (
                <div className="p-6 rounded-xl bg-[#101013] border border-dashed border-white/[0.09] text-center space-y-1">
                  <p className="text-xs font-semibold text-[#F4F0EB]">Clear for today</p>
                  <p className="text-[11px] text-[#96939A]">No active commitments due before midnight.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {todayItems.map((item) => renderCommitmentCard(item, true))}
                </div>
              )}
            </section>

            {/* Column 2: Upcoming */}
            <section className="bg-[#151518] border border-white/[0.08] border-t-2 border-t-[#D4983D] rounded-2xl p-4 sm:p-5 space-y-3.5">
              <div className="flex items-center justify-between pb-2.5 border-b border-white/[0.07]">
                <div>
                  <h2 className="font-sans text-base font-semibold text-[#DFAC5C]">
                    Upcoming ({upcomingItems.length})
                  </h2>
                  <p className="text-[11px] text-[#96939A]">
                    {horizon === 'next7' ? 'Scheduled within next 7 days' : 'Future scheduled deadlines'}
                  </p>
                </div>
                <Calendar className="w-4 h-4 text-[#D4983D]" />
              </div>

              {upcomingItems.length === 0 ? (
                <div className="p-6 rounded-xl bg-[#101013] border border-dashed border-white/[0.09] text-center space-y-1">
                  <p className="text-xs font-semibold text-[#F4F0EB]">No upcoming deadlines</p>
                  <p className="text-[11px] text-[#96939A]">Future commitments will appear here.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {upcomingItems.map((item) => renderCommitmentCard(item, true))}
                </div>
              )}
            </section>

            {/* Column 3: Overdue */}
            <section className="bg-[#151518] border border-white/[0.08] border-t-2 border-t-[#C51F3A] rounded-2xl p-4 sm:p-5 space-y-3.5">
              <div className="flex items-center justify-between pb-2.5 border-b border-white/[0.07]">
                <div>
                  <h2 className="font-sans text-base font-semibold text-[#F28B9B]">
                    Overdue ({overdueItems.length})
                  </h2>
                  <p className="text-[11px] text-[#96939A]">Past deadline · prioritize or dismiss</p>
                </div>
                <AlertTriangle className="w-4 h-4 text-[#C51F3A]" />
              </div>

              {overdueItems.length === 0 ? (
                <div className="p-6 rounded-xl bg-[#1D261D]/45 border border-dashed border-[#334434] text-center space-y-1">
                  <p className="text-xs font-semibold text-[#9BC49E]">Zero overdue items</p>
                  <p className="text-[11px] text-[#6E9A74]">You are caught up on past deadlines.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {overdueItems.map((item) => renderCommitmentCard(item, true))}
                </div>
              )}
            </section>
          </div>

          {/* Unscheduled Commitments Section (if any) */}
          {unscheduledItems.length > 0 && (
            <section className="bg-[#151518] border border-white/[0.08] rounded-2xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/[0.07]">
                <div>
                  <h2 className="font-sans text-base font-semibold text-[#F4F0EB]">
                    Needs Deadline ({unscheduledItems.length})
                  </h2>
                  <p className="text-xs text-[#96939A]">
                    Active commitments without a parsed deadline yet. Click Details to assign a due date.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setHorizon('unscheduled')}
                  className="font-mono text-[11px] font-semibold text-[#F28B9B] hover:underline"
                >
                  Focus Unscheduled →
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {unscheduledItems.map((item) => renderCommitmentCard(item, true))}
              </div>
            </section>
          )}

          {/* Collapsible Resolved History */}
          {resolvedItems.length > 0 && (
            <section className="bg-[#151518] border border-white/[0.08] rounded-2xl overflow-hidden">
              <button
                type="button"
                onClick={() => setShowResolvedDrawer((v) => !v)}
                className="w-full px-5 py-3.5 flex items-center justify-between text-left hover:bg-[#19191E] transition"
              >
                <div className="flex items-center gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-[#6E9A74]" />
                  <span className="font-sans text-sm font-semibold text-[#F4F0EB]">
                    Resolved Commitments ({resolvedItems.length})
                  </span>
                  <span className="text-xs text-[#96939A]">
                    Completed and dismissed items
                  </span>
                </div>
                <span className="font-mono text-[11px] font-semibold text-[#96939A]">
                  {showResolvedDrawer ? 'Hide' : 'Show'}
                </span>
              </button>
              {showResolvedDrawer && (
                <div className="p-5 pt-2 border-t border-white/[0.07] grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {resolvedItems.map((item) => renderCommitmentCard(item, true))}
                </div>
              )}
            </section>
          )}
        </div>
      ) : (
        /* Focused Single-Horizon List View */
        <section className="bg-[#151518] border border-white/[0.08] rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-white/[0.07]">
            <h2 className="font-sans text-base font-semibold text-[#F4F0EB] capitalize">
              {horizon === 'today' ? 'Due Today' : horizon} ({filteredActions.length})
            </h2>
            <button
              type="button"
              onClick={() => setHorizon('board')}
              className="font-mono text-[11px] font-semibold text-[#F28B9B] hover:underline"
            >
              ← Back to Radar Board
            </button>
          </div>

          {filteredActions.length === 0 ? (
            <div className="p-10 text-center space-y-2">
              <p className="text-sm font-semibold text-[#F4F0EB]">
                No commitments match this view
              </p>
              <p className="text-xs text-[#96939A]">
                {hasActiveFilters
                  ? 'Try clearing your search or filters.'
                  : 'All commitments in this horizon are cleared.'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredActions.map((item) => renderCommitmentCard(item, false))}
            </div>
          )}
        </section>
      )}

      {/* Priority Legend Footer */}
      <footer className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#6B6870] pt-1">
        <span>
          Attention priority is computed from deadline proximity, confirmation status, and extraction confidence.
        </span>
        <span className="font-mono text-[#96939A]">
          {counts.open} open · {counts.completed} completed · {counts.dismissed} dismissed
        </span>
      </footer>

      <ActionDetailDrawer
        action={selectedAction}
        busy={Boolean(selectedAction && busyActionId === selectedAction.id)}
        onClose={() => setSelectedActionId(null)}
        onConfirm={confirmAction}
        onComplete={completeAction}
        onDismiss={dismissAction}
        onUpdate={updateActionDetails}
        onDelete={removeAction}
      />
    </div>
  );
};
