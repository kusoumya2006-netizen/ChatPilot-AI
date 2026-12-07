import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  MessageSquare,
  MessageSquareQuote,
  MoreHorizontal,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { useActionsContext } from '../context/ActionsContext';
import {
  PRIORITY_WEIGHT,
  formatDeadlineRelative,
  formatTimestamp,
  getConversationDisplayName,
  getMessageSenderLabel,
} from '../lib/actionUtils';
import type {
  ActionPriority,
  ActionStatus,
  ActionSuggestion,
  MessageRecord,
} from '../types/actions';
import { ActionDetailDrawer } from '../components/ui/ActionDetailDrawer';
import { NoticeBanner } from '../components/ui/NoticeBanner';
import { PageHeader } from '../components/ui/PageHeader';
import { ActionStatusBadge, PriorityBadge } from '../components/ui/StatusBadge';

interface ActionTrackerViewProps {
  openScannerInitially?: boolean;
  onOpenRadar?: () => void;
  initialActionId?: string | null;
}

type StatusTab = 'all' | 'open' | ActionStatus;
type TrackerSort = 'due_asc' | 'priority' | 'newest' | 'confidence_desc';

export const ActionTrackerView: React.FC<ActionTrackerViewProps> = ({
  openScannerInitially = false,
  onOpenRadar,
  initialActionId = null,
}) => {
  const {
    actions,
    conversations,
    messagesByConv,
    counts,
    loading,
    refreshing,
    error,
    busyActionId,
    notice,
    setNotice,
    refresh,
    fetchConversationMessages,
    confirmAction,
    completeAction,
    dismissAction,
    updateActionDetails,
    removeAction,
    analyzeMessageDryRun,
    persistMessageSuggestions,
  } = useActionsContext();

  const [statusTab, setStatusTab] = useState<StatusTab>('all');
  const [priorityFilter, setPriorityFilter] = useState<'all' | 'high_urgent' | ActionPriority>('all');
  const [sortBy, setSortBy] = useState<TrackerSort>('due_asc');
  const [search, setSearch] = useState('');
  const [selectedActionId, setSelectedActionId] = useState<string | null>(initialActionId);

  // Dry-Run Conversation Scanner State
  const [scannerOverride, setScannerOverride] = useState<boolean | null>(null);
  const scannerOpen = scannerOverride !== null ? scannerOverride : openScannerInitially;
  const [selectedConvIdState, setSelectedConvIdState] = useState<string>('');
  const selectedConvId = selectedConvIdState || conversations[0]?.id || '';
  const [loadingConvId, setLoadingConvId] = useState<string | null>(null);
  const loadingMessages = Boolean(scannerOpen && selectedConvId && loadingConvId === selectedConvId && !messagesByConv[selectedConvId]);
  const [analyzingMessageId, setAnalyzingMessageId] = useState<string | null>(null);
  const [persistingMessageId, setPersistingMessageId] = useState<string | null>(null);
  const [dryRunResult, setDryRunResult] = useState<{
    message: MessageRecord;
    suggestions: ActionSuggestion[];
  } | null>(null);
  const [scannerError, setScannerError] = useState<string | null>(null);

  useEffect(() => {
    if (!scannerOpen || !selectedConvId) return;
    if (messagesByConv[selectedConvId]) return;
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) setLoadingConvId(selectedConvId);
    });
    fetchConversationMessages(selectedConvId).finally(() => {
      if (!cancelled) setLoadingConvId(null);
    });
    return () => {
      cancelled = true;
    };
  }, [scannerOpen, selectedConvId, messagesByConv, fetchConversationMessages]);

  const selectedAction = useMemo(
    () => actions.find((a) => a.id === selectedActionId) || null,
    [actions, selectedActionId]
  );

  const trackedMessageIds = useMemo(() => {
    const set = new Set<string>();
    for (const a of actions) {
      if (a.source_message_id) set.add(a.source_message_id);
    }
    return set;
  }, [actions]);

  const activeConversationMessages = useMemo(() => {
    const list = messagesByConv[selectedConvId] || [];
    return [...list].reverse();
  }, [messagesByConv, selectedConvId]);

  const selectedConversation = useMemo(
    () => conversations.find((c) => c.id === selectedConvId) || null,
    [conversations, selectedConvId]
  );

  const filteredActions = useMemo(() => {
    const q = search.trim().toLowerCase();

    const list = actions.filter((action) => {
      if (statusTab === 'open') {
        if (action.status !== 'suggested' && action.status !== 'confirmed') return false;
      } else if (statusTab !== 'all' && action.status !== statusTab) {
        return false;
      }

      if (priorityFilter === 'high_urgent') {
        if (action.priority !== 'urgent' && action.priority !== 'high') return false;
      } else if (priorityFilter !== 'all' && action.priority !== priorityFilter) {
        return false;
      }

      if (q) {
        const hay = [
          action.title,
          action.description,
          action.evidence.contactName,
          action.evidence.sourceMessage?.body,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }

      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'priority') {
        const pDiff = PRIORITY_WEIGHT[a.priority] - PRIORITY_WEIGHT[b.priority];
        if (pDiff !== 0) return pDiff;
      }
      if (sortBy === 'due_asc' || sortBy === 'priority') {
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
  }, [actions, statusTab, priorityFilter, sortBy, search]);

  const handleDryRunAnalyze = async (msg: MessageRecord) => {
    setAnalyzingMessageId(msg.id);
    setScannerError(null);
    try {
      const res = await analyzeMessageDryRun(msg.id);
      setDryRunResult({
        message: msg,
        suggestions: Array.isArray(res?.suggestions) ? res.suggestions : [],
      });
    } catch (err: any) {
      setScannerError(err?.message || 'Dry-run analysis failed for this message.');
    } finally {
      setAnalyzingMessageId(null);
    }
  };

  const handlePersistDryRun = async () => {
    if (!dryRunResult) return;
    setPersistingMessageId(dryRunResult.message.id);
    setScannerError(null);
    try {
      await persistMessageSuggestions(dryRunResult.message.id);
      setDryRunResult(null);
    } catch (err: any) {
      setScannerError(err?.message || 'Could not save action suggestions.');
    } finally {
      setPersistingMessageId(null);
    }
  };

  return (
    <div className="min-h-full bg-[#0B0B0D] text-[#F4F0EB] p-4 sm:p-6 lg:p-8 space-y-6">
      <PageHeader
        eyebrow="ACTIONS"
        title="Conversation-to-Action Tracker"
        subtitle="All actions extracted from your conversations. Inspect source evidence, run dry-run extraction, and confirm or complete commitments."
        actions={
          <>
            {onOpenRadar && (
              <button
                type="button"
                onClick={onOpenRadar}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-white/[0.1] bg-[#151518] hover:bg-[#1B1B20] text-xs font-semibold text-[#F4F0EB] transition"
              >
                <span>Commitment Radar</span>
              </button>
            )}
            <button
              type="button"
              onClick={refresh}
              disabled={refreshing}
              aria-label="Refresh actions"
              className="p-2 rounded-xl border border-white/[0.1] bg-[#151518] hover:bg-[#1B1B20] text-[#F4F0EB] transition disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin text-[#C51F3A]' : ''}`} />
            </button>
            <button
              type="button"
              onClick={() => setScannerOverride(!scannerOpen)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#C51F3A] hover:bg-[#D62845] text-[#F4F0EB] text-xs font-semibold shadow-[0_2px_14px_rgba(197,31,58,0.28)] transition"
            >
              <Plus className="w-4 h-4" />
              <span>{scannerOpen ? 'Hide Analyzer' : 'Analyze Conversation'}</span>
              {scannerOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
          </>
        }
      />

      <NoticeBanner notice={notice} onDismiss={() => setNotice(null)} />

      {/* Dry-Run Conversation Scanner Panel */}
      {scannerOpen && (
        <section className="bg-[#151518] border border-white/[0.09] rounded-2xl overflow-hidden">
          <div className="px-5 py-4 bg-[#101013] border-b border-white/[0.07] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-[#292115] text-[#DFAC5C] border border-[#4A3921]">
                  DRY-RUN BY DEFAULT
                </span>
                <span className="font-mono text-[10px] font-semibold text-[#96939A]">
                  POST /api/actions/analyze · persist_suggestions = false
                </span>
              </div>
              <h2 className="font-serif text-lg font-semibold text-[#F4F0EB] mt-1.5">
                Scan Conversation Messages for Commitments
              </h2>
              <p className="text-xs text-[#96939A]">
                Preview extracted suggestions first. Nothing is persisted until you click Save Suggestions.
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <select
                aria-label="Select conversation to scan"
                value={selectedConvId}
                onChange={(e) => {
                  setSelectedConvIdState(e.target.value);
                  setDryRunResult(null);
                  setScannerError(null);
                }}
                className="px-3 py-2 rounded-xl border border-white/[0.1] bg-[#151518] text-xs font-semibold text-[#F4F0EB] min-w-[200px]"
              >
                {conversations.length === 0 ? (
                  <option value="">No conversations available</option>
                ) : (
                  conversations.map((conv) => (
                    <option key={conv.id} value={conv.id}>
                      {getConversationDisplayName(conv)}
                    </option>
                  ))
                )}
              </select>
            </div>
          </div>

          {scannerError && (
            <div className="mx-5 mt-4 p-3 rounded-xl bg-[#251216] border border-[#611E2A] text-xs font-medium text-[#F28B9B] flex items-center justify-between gap-2">
              <span>{scannerError}</span>
              <button type="button" onClick={() => setScannerError(null)} className="p-1">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-white/[0.07]">
            {/* Message Thread List */}
            <div className="lg:col-span-7 p-4 sm:p-5 space-y-3 max-h-[380px] overflow-y-auto">
              <div className="flex items-center justify-between text-xs text-[#96939A]">
                <span className="font-mono text-[10px] font-semibold uppercase tracking-wider">
                  Messages ({activeConversationMessages.length})
                </span>
                {selectedConversation && (
                  <span className="font-medium text-[#F4F0EB]">
                    {getConversationDisplayName(selectedConversation)}
                  </span>
                )}
              </div>

              {loadingMessages ? (
                <div className="py-10 text-center text-xs text-[#96939A]">
                  Loading messages...
                </div>
              ) : activeConversationMessages.length === 0 ? (
                <div className="py-10 px-4 rounded-xl bg-[#101013] border border-dashed border-white/[0.1] text-center space-y-1">
                  <MessageSquare className="w-5 h-5 text-[#96939A] mx-auto" />
                  <p className="text-xs font-semibold text-[#F4F0EB]">No messages in this conversation</p>
                  <p className="text-[11px] text-[#96939A]">Select another conversation or import a chat corpus.</p>
                </div>
              ) : (
                activeConversationMessages.map((msg) => {
                  const hasBody = Boolean(msg.body?.trim()) && msg.message_type !== 'media_placeholder';
                  const isTracked = trackedMessageIds.has(msg.id);
                  const isPreviewed = dryRunResult?.message.id === msg.id;
                  const isAnalyzing = analyzingMessageId === msg.id;

                  return (
                    <div
                      key={msg.id}
                      className={`p-3.5 rounded-xl border transition ${
                        isPreviewed
                          ? 'bg-[#2C1319]/40 border-[#C51F3A]/60'
                          : 'bg-[#101013] border-white/[0.07] hover:border-white/[0.16]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center gap-2 text-[11px]">
                            <span className="font-semibold text-[#F4F0EB]">
                              {getMessageSenderLabel(
                                msg,
                                getConversationDisplayName(selectedConversation)
                              )}
                            </span>
                            <span className="font-mono text-[10px] text-[#96939A]">
                              {formatTimestamp(msg.message_timestamp || msg.created_at)}
                            </span>
                            {isTracked && (
                              <span className="px-1.5 py-0.5 rounded bg-[#1D261D] border border-[#334434] text-[#9BC49E] font-mono text-[9px] font-semibold">
                                Tracked
                              </span>
                            )}
                          </div>
                          <p className="text-xs sm:text-sm text-[#F4F0EB]/90 leading-relaxed">
                            {msg.body?.trim() || `[${msg.message_type || 'Empty message'}]`}
                          </p>
                        </div>

                        <button
                          type="button"
                          disabled={!hasBody || isAnalyzing}
                          onClick={() => handleDryRunAnalyze(msg)}
                          className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/[0.1] bg-[#151518] hover:bg-[#C51F3A] hover:border-[#C51F3A] text-[11px] font-semibold text-[#F4F0EB] transition disabled:opacity-40"
                        >
                          <Sparkles className="w-3 h-3" />
                          <span>{isAnalyzing ? 'Analyzing...' : 'Analyze'}</span>
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Dry-Run Preview & Explicit Save Panel */}
            <div className="lg:col-span-5 p-4 sm:p-5 bg-[#101013] flex flex-col justify-between gap-4">
              {!dryRunResult ? (
                <div className="my-auto py-8 text-center space-y-2">
                  <div className="w-10 h-10 rounded-xl bg-[#151518] border border-white/[0.09] flex items-center justify-center mx-auto text-[#C51F3A]">
                    <Sparkles className="w-5 h-5" />
                  </div>
                  <p className="text-sm font-semibold text-[#F4F0EB]">
                    Select a message to dry-run
                  </p>
                  <p className="text-xs text-[#96939A] max-w-xs mx-auto leading-relaxed">
                    Click <strong className="text-[#F4F0EB]">Analyze</strong> on any message to extract candidate tasks, reminders, or commitments before saving them.
                  </p>
                </div>
              ) : (
                <>
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded bg-[#292115] text-[#DFAC5C] border border-[#4A3921]">
                        Dry-Run Preview · Not Saved
                      </span>
                      <button
                        type="button"
                        onClick={() => setDryRunResult(null)}
                        className="text-xs text-[#96939A] hover:text-[#F4F0EB]"
                      >
                        Clear
                      </button>
                    </div>

                    <div className="p-3 rounded-xl bg-[#151518] border border-white/[0.08] text-xs text-[#96939A]">
                      <span className="font-mono text-[10px] uppercase font-semibold text-[#6B6870] block mb-1">
                        Source Message
                      </span>
                      <p className="italic text-[#F4F0EB]">"{dryRunResult.message.body}"</p>
                    </div>

                    {dryRunResult.suggestions.length === 0 ? (
                      <div className="p-4 rounded-xl bg-[#151518] border border-dashed border-white/[0.1] text-center space-y-1">
                        <p className="text-xs font-semibold text-[#F4F0EB]">
                          No actionable commitments detected
                        </p>
                        <p className="text-[11px] text-[#96939A]">
                          Casual greetings and non-actionable messages are intentionally skipped.
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#96939A]">
                          Extracted Suggestions ({dryRunResult.suggestions.length})
                        </div>
                        {dryRunResult.suggestions.map((sug, idx) => (
                          <div
                            key={`${sug.title}-${idx}`}
                            className="p-3 rounded-xl bg-[#151518] border border-white/[0.08] space-y-1.5"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <span className="text-xs font-semibold text-[#F4F0EB]">
                                {sug.title}
                              </span>
                              <span className="font-mono text-[10px] font-semibold text-[#96939A] shrink-0">
                                {Math.round((sug.extraction_confidence || 0) * 100)}%
                              </span>
                            </div>
                            <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#96939A]">
                              <span className="inline-flex items-center gap-1 font-mono">
                                <Calendar className="w-3 h-3 text-[#D4983D]" />
                                {sug.due_at
                                  ? formatDeadlineRelative(sug.due_at, sug.due_date_text).primary
                                  : sug.due_date_text || 'No deadline detected'}
                              </span>
                              <span className="font-mono text-[10px] text-[#6B6870]">
                                · {sug.extracted_by}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {dryRunResult.suggestions.length > 0 && (
                    <button
                      type="button"
                      disabled={persistingMessageId === dryRunResult.message.id}
                      onClick={handlePersistDryRun}
                      className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#C51F3A] hover:bg-[#D62845] text-[#F4F0EB] text-xs font-semibold shadow-[0_2px_12px_rgba(197,31,58,0.28)] transition disabled:opacity-50"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>
                        {persistingMessageId === dryRunResult.message.id
                          ? 'Saving Suggestions...'
                          : `Save ${dryRunResult.suggestions.length} Suggestion${dryRunResult.suggestions.length === 1 ? '' : 's'} to Tracker`}
                      </span>
                    </button>
                  )}
                </>
              )}
            </div>
          </div>
        </section>
      )}

      {/* Error Banner */}
      {error && (
        <div className="p-4 rounded-xl bg-[#251216] border border-[#611E2A] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-sm text-[#F28B9B]">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={refresh}
            className="px-3.5 py-1.5 rounded-lg bg-[#C51F3A] hover:bg-[#D62845] text-[#F4F0EB] text-xs font-semibold self-start sm:self-auto"
          >
            Retry
          </button>
        </div>
      )}

      {/* Filter & Controls Row */}
      <section className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        {/* Status Tabs */}
        <div className="inline-flex flex-wrap gap-1 p-1 bg-[#151518] border border-white/[0.08] rounded-xl self-start">
          {(
            [
              { id: 'all', label: `All (${counts.total})` },
              { id: 'open', label: `Open (${counts.open})` },
              { id: 'suggested', label: `Suggested (${counts.suggested})` },
              { id: 'confirmed', label: `Confirmed (${counts.confirmed})` },
              { id: 'completed', label: `Completed (${counts.completed})` },
              { id: 'dismissed', label: `Dismissed (${counts.dismissed})` },
            ] as const
          ).map((tab) => {
            const active = statusTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusTab(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                  active
                    ? 'bg-[#C51F3A] text-[#F4F0EB]'
                    : 'text-[#96939A] hover:text-[#F4F0EB] hover:bg-white/[0.05]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Search, Priority & Sort */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#151518] border border-white/[0.08] min-w-[210px] flex-1 sm:flex-initial">
            <Search className="w-3.5 h-3.5 text-[#6B6870] shrink-0" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter actions..."
              className="w-full bg-transparent text-xs text-[#F4F0EB] placeholder:text-[#6B6870] border-none outline-none focus:ring-0"
            />
          </div>

          <select
            aria-label="Filter by priority"
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value as any)}
            className="px-3 py-1.5 rounded-xl border border-white/[0.09] bg-[#151518] text-xs font-medium text-[#F4F0EB]"
          >
            <option value="all">Priority: All</option>
            <option value="high_urgent">Priority: High & Urgent</option>
            <option value="normal">Priority: Medium</option>
            <option value="low">Priority: Low</option>
          </select>

          <select
            aria-label="Sort actions"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as TrackerSort)}
            className="px-3 py-1.5 rounded-xl border border-white/[0.09] bg-[#151518] text-xs font-medium text-[#F4F0EB]"
          >
            <option value="due_asc">Sort: Due Date</option>
            <option value="priority">Sort: Priority</option>
            <option value="confidence_desc">Sort: Confidence</option>
            <option value="newest">Sort: Newest</option>
          </select>
        </div>
      </section>

      {/* Actions Table / List */}
      <section className="bg-[#151518] border border-white/[0.08] rounded-2xl overflow-hidden">
        {loading ? (
          <div className="p-8 space-y-4 animate-pulse">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="h-14 bg-[#1B1B20] rounded-xl" />
            ))}
          </div>
        ) : filteredActions.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <p className="text-sm font-semibold text-[#F4F0EB]">
              {actions.length === 0
                ? 'No extracted actions yet'
                : 'No actions match your current filters'}
            </p>
            <p className="text-xs text-[#96939A] max-w-md mx-auto">
              {actions.length === 0
                ? 'Open the conversation analyzer above to run dry-run extraction on messages and save actions here.'
                : 'Try switching status tabs or clearing the search filter.'}
            </p>
            {actions.length === 0 && !scannerOpen && (
              <button
                type="button"
                onClick={() => setScannerOverride(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#C51F3A] hover:bg-[#D62845] text-[#F4F0EB] text-xs font-semibold transition"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Analyze Conversation</span>
              </button>
            )}
          </div>
        ) : (
          <div className="divide-y divide-white/[0.06]">
            {filteredActions.map((action) => {
              const isBusy = busyActionId === action.id;
              const isActive = action.status === 'suggested' || action.status === 'confirmed';
              const deadline = formatDeadlineRelative(action.due_at, action.due_date_text);
              const quote = action.evidence.sourceMessage?.body?.trim();

              return (
                <div
                  key={action.id}
                  className="px-4 sm:px-6 py-4 hover:bg-[#19191E] transition flex flex-col md:flex-row md:items-center justify-between gap-3.5"
                >
                  {/* Left: Checkbox + Title + Evidence */}
                  <div className="flex items-start gap-3.5 min-w-0 flex-1">
                    <button
                      type="button"
                      disabled={isBusy || !isActive}
                      onClick={() => isActive && completeAction(action.id)}
                      title={isActive ? 'Complete action' : `Status: ${action.status}`}
                      aria-label={isActive ? `Complete ${action.title}` : action.title}
                      className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition ${
                        action.status === 'completed'
                          ? 'bg-[#263024] border-[#455A42] text-[#9BC49E]'
                          : action.status === 'dismissed'
                          ? 'bg-[#101013] border-white/[0.08] text-[#6B6870] cursor-default'
                          : 'border-white/[0.2] bg-[#101013] hover:border-[#6E9A74] hover:bg-[#263024] text-transparent hover:text-[#9BC49E]'
                      } disabled:opacity-60`}
                    >
                      <Check className="w-3.5 h-3.5" />
                    </button>

                    <div className="min-w-0 flex-1 space-y-1">
                      <button
                        type="button"
                        onClick={() => setSelectedActionId(action.id)}
                        className={`text-left text-sm sm:text-[15px] font-semibold transition hover:text-[#F28B9B] ${
                          action.status === 'completed' || action.status === 'dismissed'
                            ? 'text-[#96939A] line-through decoration-white/20'
                            : 'text-[#F4F0EB]'
                        }`}
                      >
                        {action.title}
                      </button>

                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#96939A]">
                        <span>
                          From: <strong className="font-medium text-[#F4F0EB]/85">{action.evidence.contactName}</strong>
                        </span>
                        <span>·</span>
                        <span className="font-mono text-[11px] text-[#6B6870]">
                          {formatTimestamp(
                            action.evidence.sourceMessage?.message_timestamp ||
                              action.evidence.sourceMessage?.created_at ||
                              action.created_at
                          )}
                        </span>
                        {quote && (
                          <>
                            <span className="hidden sm:inline">·</span>
                            <span className="inline-flex items-center gap-1 italic text-[#96939A] truncate max-w-md">
                              <MessageSquareQuote className="w-3 h-3 text-[#C51F3A] shrink-0" />
                              <span className="truncate">"{quote}"</span>
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Right: Priority, Status, Due Date & Quick Controls */}
                  <div className="flex flex-wrap items-center justify-between md:justify-end gap-2.5 pl-8 md:pl-0 shrink-0">
                    <PriorityBadge priority={action.priority} reason={action.priorityReason} compact />
                    <ActionStatusBadge status={action.status} compact />

                    <span
                      className={`inline-flex items-center gap-1.5 font-mono text-xs min-w-[110px] md:justify-end ${
                        deadline.isOverdue && isActive
                          ? 'text-[#F28B9B] font-semibold'
                          : 'text-[#96939A]'
                      }`}
                    >
                      <Calendar className="w-3.5 h-3.5 shrink-0" />
                      <span>{deadline.primary}</span>
                    </span>

                    <div className="flex items-center gap-1">
                      {action.status === 'suggested' && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => confirmAction(action.id)}
                          className="px-2.5 py-1 rounded-lg bg-[#1B1B20] hover:bg-[#24242C] border border-white/[0.1] text-[#F4F0EB] text-[11px] font-semibold transition disabled:opacity-50"
                        >
                          Confirm
                        </button>
                      )}
                      {isActive && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => dismissAction(action.id)}
                          title="Dismiss action"
                          className="px-2 py-1 rounded-lg border border-white/[0.1] bg-[#101013] hover:bg-[#1B1B20] text-[11px] font-medium text-[#96939A] hover:text-[#F4F0EB] transition disabled:opacity-50"
                        >
                          Dismiss
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setSelectedActionId(action.id)}
                        aria-label={`Inspect ${action.title}`}
                        title="Open Action Details"
                        className="p-1.5 rounded-lg text-[#96939A] hover:text-[#F4F0EB] hover:bg-white/[0.06] transition"
                      >
                        <MoreHorizontal className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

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
