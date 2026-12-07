import React from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import type { FeedbackNotice } from '../../hooks/useActionsData';

interface NoticeBannerProps {
  notice: FeedbackNotice | null;
  onDismiss: () => void;
}

export const NoticeBanner: React.FC<NoticeBannerProps> = ({ notice, onDismiss }) => {
  if (!notice) return null;

  const styles = {
    success: 'bg-[#172118] border-[#314634] text-[#A8D1AC]',
    error: 'bg-[#251216] border-[#6B1D2B] text-[#F2A0AE]',
    info: 'bg-[#151518] border-[#282830] text-[#F4F0EB]',
  }[notice.type];

  const Icon = {
    success: CheckCircle2,
    error: AlertCircle,
    info: Info,
  }[notice.type];

  return (
    <div
      role="status"
      aria-live="polite"
      className={`flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl border text-xs font-medium transition-all ${styles}`}
    >
      <div className="flex items-center gap-2 min-w-0">
        <Icon className="w-4 h-4 shrink-0" />
        <span className="truncate">{notice.message}</span>
      </div>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss notification"
        className="p-1 rounded-lg hover:bg-white/10 transition shrink-0"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
};
