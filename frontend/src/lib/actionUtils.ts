import type {
  ActionBucket,
  ActionPriority,
  ActionStatus,
  ConversationAction,
  ConversationRecord,
  MessageRecord,
} from '../types/actions';

export function isActionActive(status: ActionStatus): boolean {
  return status === 'suggested' || status === 'confirmed';
}

export function classifyActionBucket(
  action: Pick<ConversationAction, 'due_at' | 'status'>,
  now: Date = new Date()
): ActionBucket {
  if (!isActionActive(action.status)) {
    return 'resolved';
  }
  if (!action.due_at) {
    return 'unscheduled';
  }

  const dueDate = new Date(action.due_at);
  if (Number.isNaN(dueDate.getTime())) {
    return 'unscheduled';
  }

  if (dueDate.getTime() < now.getTime()) {
    return 'overdue';
  }

  const endOfToday = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
    23,
    59,
    59,
    999
  );

  if (dueDate.getTime() <= endOfToday.getTime()) {
    return 'today';
  }

  return 'upcoming';
}

export function computeActionPriority(
  action: Pick<ConversationAction, 'due_at' | 'status' | 'extraction_confidence'>,
  bucket: ActionBucket,
  now: Date = new Date()
): { priority: ActionPriority; reason: string } {
  if (bucket === 'resolved') {
    return {
      priority: 'low',
      reason: action.status === 'completed' ? 'Completed' : 'Dismissed',
    };
  }

  if (bucket === 'overdue') {
    return {
      priority: 'urgent',
      reason: 'Past deadline',
    };
  }

  if (bucket === 'today' && action.due_at) {
    const dueMs = new Date(action.due_at).getTime();
    const hoursRemaining = (dueMs - now.getTime()) / (1000 * 60 * 60);
    if (hoursRemaining <= 6) {
      return {
        priority: 'urgent',
        reason: 'Due within 6 hours',
      };
    }
    return {
      priority: 'high',
      reason: 'Due today',
    };
  }

  if (bucket === 'upcoming' && action.due_at) {
    const dueMs = new Date(action.due_at).getTime();
    const hoursRemaining = (dueMs - now.getTime()) / (1000 * 60 * 60);
    if (hoursRemaining <= 48 && (action.status === 'confirmed' || action.extraction_confidence >= 0.8)) {
      return {
        priority: 'high',
        reason: action.status === 'confirmed' ? 'Confirmed · due within 48h' : 'High confidence · due within 48h',
      };
    }
    return {
      priority: 'normal',
      reason: 'Scheduled upcoming deadline',
    };
  }

  if (action.status === 'confirmed' && action.extraction_confidence >= 0.8) {
    return {
      priority: 'high',
      reason: 'Confirmed commitment (no deadline set)',
    };
  }

  return {
    priority: 'normal',
    reason: 'Needs deadline review',
  };
}

export function formatDeadlineRelative(
  dueAt?: string | null,
  dueText?: string | null,
  now: Date = new Date()
): { primary: string; secondary?: string; isOverdue: boolean } {
  if (!dueAt) {
    return {
      primary: dueText ? `Mentioned: "${dueText}"` : 'No deadline set',
      isOverdue: false,
    };
  }

  const dueDate = new Date(dueAt);
  if (Number.isNaN(dueDate.getTime())) {
    return { primary: dueText || 'Invalid date', isOverdue: false };
  }

  const diffMs = dueDate.getTime() - now.getTime();
  const absHours = Math.abs(diffMs) / (1000 * 60 * 60);
  const absDays = Math.floor(absHours / 24);

  const formattedDate = dueDate.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  });
  const formattedTime = dueDate.toLocaleTimeString(undefined, {
    hour: '2-digit',
    minute: '2-digit',
  });

  if (diffMs < 0) {
    const label =
      absHours < 1
        ? 'Overdue < 1h'
        : absHours < 24
        ? `Overdue by ${Math.round(absHours)}h`
        : `Overdue by ${absDays}d`;
    return {
      primary: label,
      secondary: `${formattedDate} · ${formattedTime}`,
      isOverdue: true,
    };
  }

  const isSameDay =
    dueDate.getFullYear() === now.getFullYear() &&
    dueDate.getMonth() === now.getMonth() &&
    dueDate.getDate() === now.getDate();

  if (isSameDay) {
    const label =
      absHours < 1
        ? 'Due in < 1h'
        : `Today · ${formattedTime}`;
    return {
      primary: label,
      secondary: dueText ? `Parsed from "${dueText}"` : formattedDate,
      isOverdue: false,
    };
  }

  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const isTomorrow =
    dueDate.getFullYear() === tomorrow.getFullYear() &&
    dueDate.getMonth() === tomorrow.getMonth() &&
    dueDate.getDate() === tomorrow.getDate();

  if (isTomorrow) {
    return {
      primary: `Tomorrow · ${formattedTime}`,
      secondary: formattedDate,
      isOverdue: false,
    };
  }

  return {
    primary: `${formattedDate} · ${formattedTime}`,
    secondary: absDays > 1 ? `In ${absDays} days` : undefined,
    isOverdue: false,
  };
}

export function formatTimestamp(value?: string | null): string {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function toDatetimeLocalValue(isoString?: string | null): string {
  if (!isoString) return '';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function fromDatetimeLocalValue(localValue: string): string | undefined {
  if (!localValue.trim()) return undefined;
  const parsed = new Date(localValue);
  if (Number.isNaN(parsed.getTime())) return undefined;
  return parsed.toISOString();
}

export function getConversationDisplayName(conv?: ConversationRecord | null): string {
  if (!conv) return 'Conversation';
  return (
    conv.contacts?.display_name ||
    conv.title ||
    (conv.conversation_type === 'group' ? 'WhatsApp Group' : 'Direct Thread')
  );
}

export function getMessageSenderLabel(
  msg?: MessageRecord | null,
  fallbackContactName?: string
): string {
  if (!msg) return fallbackContactName || 'Unknown sender';
  const dir = (msg.direction || '').toLowerCase();
  if (dir === 'outgoing' || dir === 'outbound') {
    return msg.sender_name || 'You';
  }
  return msg.sender_name || fallbackContactName || 'Contact';
}

export const PRIORITY_WEIGHT: Record<ActionPriority, number> = {
  urgent: 0,
  high: 1,
  normal: 2,
  low: 3,
};

export const BUCKET_WEIGHT: Record<ActionBucket, number> = {
  overdue: 0,
  today: 1,
  upcoming: 2,
  unscheduled: 3,
  resolved: 4,
};
