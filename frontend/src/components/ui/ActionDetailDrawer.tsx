import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Flag,
  MessageSquareQuote,
  Pencil,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  formatDeadlineRelative,
  formatTimestamp,
  fromDatetimeLocalValue,
  getMessageSenderLabel,
  toDatetimeLocalValue,
} from '../../lib/actionUtils';
import type { ActionUpdatePayload, EnrichedAction } from '../../types/actions';
import { ActionStatusBadge, BucketBadge, PriorityBadge } from './StatusBadge';

interface ActionDetailDrawerProps {
  action: EnrichedAction | null;
  busy?: boolean;
  onClose: () => void;
  onConfirm: (id: string) => Promise<unknown>;
  onComplete: (id: string) => Promise<unknown>;
  onDismiss: (id: string) => Promise<unknown>;
  onUpdate: (id: string, payload: ActionUpdatePayload) => Promise<unknown>;
  onDelete: (id: string) => Promise<unknown>;
}

export const ActionDetailDrawer: React.FC<ActionDetailDrawerProps> = ({
  action,
  busy = false,
  onClose,
  onConfirm,
  onComplete,
  onDismiss,
  onUpdate,
  onDelete,
}) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [titleDraft, setTitleDraft] = useState('');
  const [dueLocalDraft, setDueLocalDraft] = useState('');
  const [editError, setEditError] = useState<string | null>(null);
  const [confirmingDeleteId, setConfirmingDeleteId] = useState<string | null>(null);
  const [showContext, setShowContext] = useState(false);

  const isEditing = Boolean(action && editingId === action.id);
  const confirmingDelete = Boolean(action && confirmingDeleteId === action.id);

  useEffect(() => {
    if (!action) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [action, onClose]);

  if (!action) return null;

  const startEditing = () => {
    setTitleDraft(action.title);
    setDueLocalDraft(toDatetimeLocalValue(action.due_at));
    setEditError(null);
    setEditingId(action.id);
  };

  const deadline = formatDeadlineRelative(action.due_at, action.due_date_text);
  const isActive = action.status === 'suggested' || action.status === 'confirmed';
  const confidencePct = Math.round((action.extraction_confidence || 0) * 100);

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = titleDraft.trim();
    if (!trimmed) {
      setEditError('Title cannot be empty.');
      return;
    }

    const payload: ActionUpdatePayload = {};
    if (trimmed !== action.title) {
      payload.title = trimmed;
    }

    if (dueLocalDraft.trim()) {
      const iso = fromDatetimeLocalValue(dueLocalDraft);
      if (!iso) {
        setEditError('Please select a valid date and time.');
        return;
      }
      if (iso !== action.due_at) {
        payload.due_at = iso;
      }
    }

    if (!payload.title && !payload.due_at) {
      setEditingId(null);
      return;
    }

    setEditError(null);
    try {
      await onUpdate(action.id, payload);
      setEditingId(null);
    } catch (err: any) {
      setEditError(err?.message || 'Could not update action.');
    }
  };

  const handleDelete = async () => {
    try {
      await onDelete(action.id);
      onClose();
    } catch {
      // handled by parent notice
    }
  };

  const ev = action.evidence;
  const sourceQuote = ev.sourceMessage?.body?.trim();
  const sourceTime = ev.sourceMessage?.message_timestamp || ev.sourceMessage?.created_at;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="action-detail-heading"
    >
      <div
        className="w-full max-w-xl bg-[#151518] h-full shadow-2xl border-l border-white/[0.08] flex flex-col justify-between overflow-hidden text-[#F4F0EB]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Navigation Header */}
        <div className="px-5 py-4 border-b border-white/[0.08] bg-[#101013] flex items-center justify-between gap-3 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-2 text-sm font-medium text-[#F4F0EB] hover:text-[#F28B9B] transition"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Action Details</span>
          </button>

          <div className="flex items-center gap-2">
            {confirmingDelete ? (
              <div className="inline-flex items-center gap-1.5 bg-[#2C1319] border border-[#611E2A] rounded-lg px-2.5 py-1">
                <span className="text-[11px] font-medium text-[#F28B9B]">Delete?</span>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleDelete}
                  className="px-2 py-0.5 rounded bg-[#C51F3A] text-[#F4F0EB] text-[11px] font-semibold hover:bg-[#D62845] disabled:opacity-50"
                >
                  Yes
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmingDeleteId(null)}
                  className="px-1.5 py-0.5 rounded text-[11px] text-[#96939A] hover:text-[#F4F0EB] hover:bg-white/5"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmingDeleteId(action.id)}
                title="Delete action"
                aria-label="Delete action"
                className="p-2 rounded-lg text-[#96939A] hover:text-[#F28B9B] hover:bg-[#2C1319] transition"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close panel"
              className="p-2 rounded-lg text-[#96939A] hover:text-[#F4F0EB] hover:bg-white/[0.06] transition"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Detail Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Title & Inline Editor */}
          {isEditing ? (
            <form onSubmit={handleSaveEdit} className="space-y-4 bg-[#101013] p-4 rounded-xl border border-white/[0.08]">
              <div>
                <label className="block font-mono text-[10px] font-semibold uppercase tracking-wider text-[#96939A] mb-1.5">
                  Action Title
                </label>
                <input
                  type="text"
                  value={titleDraft}
                  onChange={(e) => setTitleDraft(e.target.value)}
                  maxLength={240}
                  className="w-full px-3 py-2 bg-[#151518] border border-white/[0.1] rounded-lg text-sm font-medium text-[#F4F0EB]"
                  autoFocus
                />
              </div>

              <div>
                <label className="block font-mono text-[10px] font-semibold uppercase tracking-wider text-[#96939A] mb-1.5">
                  Deadline (Local Time · Saved with Timezone)
                </label>
                <input
                  type="datetime-local"
                  value={dueLocalDraft}
                  onChange={(e) => setDueLocalDraft(e.target.value)}
                  className="w-full px-3 py-2 bg-[#151518] border border-white/[0.1] rounded-lg text-sm text-[#F4F0EB]"
                />
              </div>

              {editError && (
                <p className="text-xs font-medium text-[#F28B9B]">{editError}</p>
              )}

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setEditingId(null);
                    setEditError(null);
                  }}
                  className="px-3 py-1.5 rounded-lg border border-white/[0.1] bg-[#151518] text-xs font-medium text-[#96939A] hover:text-[#F4F0EB] hover:bg-[#1B1B20]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="px-4 py-1.5 rounded-lg bg-[#C51F3A] text-[#F4F0EB] text-xs font-semibold hover:bg-[#D62845] disabled:opacity-50"
                >
                  {busy ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          ) : (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <PriorityBadge priority={action.priority} reason={action.priorityReason} />
                  <BucketBadge bucket={action.bucket} />
                </div>
                <ActionStatusBadge status={action.status} />
              </div>

              <h2
                id="action-detail-heading"
                className="font-serif text-2xl sm:text-[1.65rem] font-semibold tracking-[-0.02em] text-[#F4F0EB] leading-snug"
              >
                {action.title}
              </h2>

              {action.description && (
                <p className="text-sm text-[#96939A] leading-relaxed">
                  {action.description}
                </p>
              )}
            </div>
          )}

          {/* Structured Metadata Table */}
          <div className="bg-[#101013] rounded-xl border border-white/[0.08] divide-y divide-white/[0.06]">
            <div className="px-4 py-3 flex items-center justify-between gap-4 text-sm">
              <span className="inline-flex items-center gap-2 text-[#96939A]">
                <Calendar className="w-4 h-4 text-[#6B6870]" />
                <span>Due Date</span>
              </span>
              <div className="text-right">
                <span className={`font-medium ${deadline.isOverdue && isActive ? 'text-[#F28B9B]' : 'text-[#F4F0EB]'}`}>
                  {deadline.primary}
                </span>
                {deadline.secondary && (
                  <span className="block font-mono text-[11px] text-[#96939A]">
                    {deadline.secondary}
                  </span>
                )}
              </div>
            </div>

            <div className="px-4 py-3 flex items-center justify-between gap-4 text-sm">
              <span className="inline-flex items-center gap-2 text-[#96939A]">
                <Flag className="w-4 h-4 text-[#6B6870]" />
                <span>Priority Signal</span>
              </span>
              <span className="text-[#F4F0EB] font-medium text-right">
                {action.priorityReason}
              </span>
            </div>

            <div className="px-4 py-3 flex items-center justify-between gap-4 text-sm">
              <span className="inline-flex items-center gap-2 text-[#96939A]">
                <Sparkles className="w-4 h-4 text-[#6B6870]" />
                <span>Extraction</span>
              </span>
              <span className="font-mono text-xs text-[#F4F0EB]">
                {confidencePct}% confidence · via {action.extracted_by}
              </span>
            </div>

            <div className="px-4 py-3 flex items-center justify-between gap-4 text-sm">
              <span className="inline-flex items-center gap-2 text-[#96939A]">
                <Clock className="w-4 h-4 text-[#6B6870]" />
                <span>Lifecycle</span>
              </span>
              <div className="text-right font-mono text-[11px] text-[#96939A] space-y-0.5">
                <div>Extracted: {formatTimestamp(action.created_at)}</div>
                {action.confirmed_at && <div>Confirmed: {formatTimestamp(action.confirmed_at)}</div>}
                {action.completed_at && <div>Completed: {formatTimestamp(action.completed_at)}</div>}
              </div>
            </div>
          </div>

          {/* Original Conversation Evidence */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-sans text-sm font-semibold text-[#F4F0EB] flex items-center gap-2">
                <MessageSquareQuote className="w-4 h-4 text-[#C51F3A]" />
                <span>Original Conversation</span>
              </h3>
              {(ev.previousMessage || ev.nextMessage) && (
                <button
                  type="button"
                  onClick={() => setShowContext((v) => !v)}
                  className="font-mono text-[11px] font-semibold text-[#F28B9B] hover:underline"
                >
                  {showContext ? 'Hide surrounding context' : 'Show surrounding context'}
                </button>
              )}
            </div>

            <div className="bg-[#101013] border border-white/[0.08] rounded-xl p-4 space-y-3">
              {ev.evidenceStatus === 'loading' ? (
                <p className="text-xs text-[#96939A] animate-pulse">
                  Loading original conversation message...
                </p>
              ) : ev.evidenceStatus === 'found' && sourceQuote ? (
                <>
                  {showContext && ev.previousMessage?.body && (
                    <div className="pl-3 border-l border-white/[0.12] text-xs text-[#96939A]">
                      <span className="font-mono text-[10px] font-semibold uppercase block mb-0.5">
                        Previous · {getMessageSenderLabel(ev.previousMessage, ev.contactName)}
                      </span>
                      <p>"{ev.previousMessage.body}"</p>
                    </div>
                  )}

                  <blockquote className="pl-3.5 border-l-2 border-[#C51F3A] text-sm sm:text-[15px] text-[#F4F0EB] leading-relaxed font-medium">
                    "{sourceQuote}"
                  </blockquote>

                  {showContext && ev.nextMessage?.body && (
                    <div className="pl-3 border-l border-white/[0.12] text-xs text-[#96939A]">
                      <span className="font-mono text-[10px] font-semibold uppercase block mb-0.5">
                        Next · {getMessageSenderLabel(ev.nextMessage, ev.contactName)}
                      </span>
                      <p>"{ev.nextMessage.body}"</p>
                    </div>
                  )}

                  <div className="pt-2.5 border-t border-white/[0.06] flex flex-wrap items-center justify-between gap-2 text-xs text-[#96939A]">
                    <span>
                      From: <strong className="text-[#F4F0EB]">{ev.contactName}</strong>
                      {ev.phoneNumber ? ` (${ev.phoneNumber})` : ''}
                    </span>
                    <span className="font-mono text-[11px] text-[#96939A]">
                      {formatTimestamp(sourceTime)}
                    </span>
                  </div>
                </>
              ) : (
                <div className="space-y-1.5 text-xs text-[#96939A]">
                  <p className="font-medium text-[#F4F0EB]">
                    {ev.evidenceStatus === 'outside_window'
                      ? 'Source message is outside the latest 100-message window returned by /api/messages.'
                      : 'Original message could not be loaded for this conversation.'}
                  </p>
                  <p className="font-mono text-[11px] text-[#96939A]">
                    Conversation: {ev.contactName} · Message ID: {action.source_message_id}
                  </p>
                </div>
              )}
            </div>
          </section>
        </div>

        {/* Sticky Footer Controls */}
        <div className="px-5 py-4 border-t border-white/[0.08] bg-[#101013] flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            disabled={busy}
            onClick={() => (isEditing ? setEditingId(null) : startEditing())}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl border border-white/[0.1] bg-[#151518] hover:bg-[#1B1B20] text-xs font-semibold text-[#F4F0EB] transition disabled:opacity-50"
          >
            <Pencil className="w-3.5 h-3.5" />
            <span>{isEditing ? 'Close Edit' : 'Edit'}</span>
          </button>

          {action.status === 'suggested' && (
            <button
              type="button"
              disabled={busy}
              onClick={() => onConfirm(action.id)}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#1B1B20] hover:bg-[#23232A] border border-white/[0.12] text-[#F4F0EB] text-xs font-semibold transition disabled:opacity-50"
            >
              <CheckCircle2 className="w-3.5 h-3.5 text-[#DFAC5C]" />
              <span>Confirm</span>
            </button>
          )}

          {isActive && (
            <button
              type="button"
              disabled={busy}
              onClick={() => onComplete(action.id)}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#C51F3A] hover:bg-[#D62845] text-[#F4F0EB] text-xs font-semibold transition shadow-[0_2px_12px_rgba(197,31,58,0.28)] disabled:opacity-50"
            >
              <Check className="w-4 h-4" />
              <span>Complete</span>
            </button>
          )}

          {isActive && (
            <button
              type="button"
              disabled={busy}
              onClick={() => onDismiss(action.id)}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl border border-white/[0.1] bg-[#151518] hover:bg-[#1B1B20] text-xs font-semibold text-[#96939A] hover:text-[#F4F0EB] transition disabled:opacity-50"
            >
              <X className="w-3.5 h-3.5" />
              <span>Dismiss</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
