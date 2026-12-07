import React from 'react';
import { CheckCircle2, CircleDashed, Clock, Sparkles, XCircle } from 'lucide-react';
import type { ActionBucket, ActionPriority, ActionStatus } from '../../types/actions';

export const PriorityBadge: React.FC<{
  priority: ActionPriority;
  reason?: string;
  compact?: boolean;
}> = ({ priority, reason, compact = false }) => {
  const styles: Record<ActionPriority, { wrap: string; dot: string; label: string }> = {
    urgent: {
      wrap: 'bg-[#2C1319] text-[#F28B9B] border-[#611E2A]',
      dot: 'bg-[#C51F3A]',
      label: 'High · Urgent',
    },
    high: {
      wrap: 'bg-[#2C1319] text-[#F28B9B] border-[#611E2A]',
      dot: 'bg-[#C51F3A]',
      label: 'High',
    },
    normal: {
      wrap: 'bg-[#292115] text-[#DFAC5C] border-[#4A3921]',
      dot: 'bg-[#D4983D]',
      label: 'Medium',
    },
    low: {
      wrap: 'bg-[#1D261D] text-[#9BC49E] border-[#334434]',
      dot: 'bg-[#6E9A74]',
      label: 'Low',
    },
  };

  const cfg = styles[priority];

  return (
    <span
      title={reason ? `Priority (${cfg.label}): ${reason}` : undefined}
      className={`inline-flex items-center gap-1.5 rounded-full border font-sans font-medium whitespace-nowrap ${
        compact ? 'px-2.5 py-0.5 text-[11px]' : 'px-3 py-0.5 text-xs'
      } ${cfg.wrap}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${cfg.dot}`} />
      <span>{cfg.label}</span>
    </span>
  );
};

export const ActionStatusBadge: React.FC<{
  status: ActionStatus;
  compact?: boolean;
}> = ({ status, compact = false }) => {
  const config: Record<
    ActionStatus,
    { label: string; wrap: string; icon: React.ReactNode }
  > = {
    suggested: {
      label: 'Suggested',
      wrap: 'bg-[#1B1B20] text-[#F4F0EB] border-[#2E2E36]',
      icon: <Sparkles className="w-3 h-3 text-[#C51F3A]" />,
    },
    confirmed: {
      label: 'Open',
      wrap: 'bg-[#292115] text-[#DFAC5C] border-[#4A3921]',
      icon: <Clock className="w-3 h-3 text-[#D4983D]" />,
    },
    completed: {
      label: 'Completed',
      wrap: 'bg-[#1D261D] text-[#9BC49E] border-[#334434]',
      icon: <CheckCircle2 className="w-3 h-3 text-[#6E9A74]" />,
    },
    dismissed: {
      label: 'Dismissed',
      wrap: 'bg-[#151518] text-[#96939A] border-[#25252C]',
      icon: <XCircle className="w-3 h-3 text-[#96939A]" />,
    },
  };

  const cfg = config[status] || {
    label: status,
    wrap: 'bg-[#1B1B20] text-[#96939A] border-[#282830]',
    icon: <CircleDashed className="w-3 h-3" />,
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border font-sans font-medium whitespace-nowrap ${
        compact ? 'px-2.5 py-0.5 text-[11px]' : 'px-3 py-0.5 text-xs'
      } ${cfg.wrap}`}
    >
      {cfg.icon}
      <span>{cfg.label}</span>
    </span>
  );
};

export const BucketBadge: React.FC<{ bucket: ActionBucket }> = ({ bucket }) => {
  const map: Record<ActionBucket, { label: string; cls: string }> = {
    overdue: {
      label: 'Overdue',
      cls: 'bg-[#2C1319] text-[#F28B9B] border-[#611E2A]',
    },
    today: {
      label: 'Due Today',
      cls: 'bg-[#C51F3A] text-[#F4F0EB] border-[#C51F3A]',
    },
    upcoming: {
      label: 'Upcoming',
      cls: 'bg-[#292115] text-[#DFAC5C] border-[#4A3921]',
    },
    unscheduled: {
      label: 'Unscheduled',
      cls: 'bg-[#1B1B20] text-[#96939A] border-[#282830]',
    },
    resolved: {
      label: 'Resolved',
      cls: 'bg-[#1D261D] text-[#9BC49E] border-[#334434]',
    },
  };
  const cfg = map[bucket];
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full border font-mono text-[10px] font-semibold uppercase tracking-wide ${cfg.cls}`}
    >
      {cfg.label}
    </span>
  );
};
