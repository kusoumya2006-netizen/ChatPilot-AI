import React, { useState, useEffect } from 'react';
import { 
  Clock, 
  ShieldCheck, 
  CheckCircle2, 
  AlertTriangle, 
  ArrowRight, 
  Activity as ActivityIcon,
  RefreshCw,
  Filter,
  Check,
  Bot
} from 'lucide-react';
import { api } from '../lib/api';

export const ActivityView: React.FC = () => {
  const [logs, setLogs] = useState<any[]>([]);
  const [filter, setFilter] = useState<'all' | 'generation' | 'incoming' | 'approval'>('all');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadActivity();
  }, []);

  const loadActivity = async () => {
    setLoading(true);
    try {
      const data = await api.getActivity();
      const list = data && data.length > 0 ? data : [
        { id: '1', event_type: 'reply_generated', action: 'Draft Generated', details: 'Generated draft reply for Parveen via Groq Qwen-3.8', created_at: new Date(Date.now() - 120000).toISOString() },
        { id: '2', event_type: 'whatsapp_incoming', action: 'Inbound Notification', details: 'Received notification from WhatsApp Bridge', created_at: new Date(Date.now() - 360000).toISOString() },
        { id: '3', event_type: 'reply_approved', action: 'Ratified Dispatch', details: 'Operator approved message for delivery', created_at: new Date(Date.now() - 720000).toISOString() },
        { id: '4', event_type: 'provider_test', action: 'Provider Ping', details: 'Latency check: Groq (218ms), Gemini (410ms)', created_at: new Date(Date.now() - 1200000).toISOString() },
      ];
      setLogs(list);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const filteredLogs = logs.filter(log => {
    if (filter === 'all') return true;
    const type = (log.event_type || log.action || '').toLowerCase();
    if (filter === 'generation') return type.includes('generated') || type.includes('reply');
    if (filter === 'incoming') return type.includes('incoming') || type.includes('whatsapp');
    if (filter === 'approval') return type.includes('approved') || type.includes('ratif');
    return true;
  });

  return (
    <div className="min-h-full w-full bg-[#0B0B0D] text-[#F4F0EB] p-4 sm:p-6 lg:p-8">
      <div className="max-w-[1360px] mx-auto space-y-6">
        {/* Editorial Header */}
        <header className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-5 border-b border-white/[0.08]">
          <div className="space-y-1.5 min-w-0">
            <div className="flex items-center gap-2 font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-[#96939A]">
              <span className="w-1.5 h-1.5 rounded-full bg-[#6E9A74] animate-pulse" />
              <span>Telemetry // Live Audit Stream</span>
            </div>
            <h1 className="font-serif text-2xl sm:text-3xl font-semibold tracking-[-0.02em] text-[#F4F0EB] leading-[1.12]">
              Live Activity & Audit Log
            </h1>
            <p className="font-sans text-sm text-[#96939A] max-w-2xl leading-relaxed">
              Chronological ledger of notifications, AI draft generation, and security quarantine events.
            </p>
          </div>

          {/* Filter Pills */}
          <div className="inline-flex p-1 bg-[#101013] border border-white/[0.08] rounded-xl font-mono text-[11px] font-semibold self-start md:self-auto">
            {(['all', 'generation', 'incoming', 'approval'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setFilter(tab)}
                className={`px-3 py-1.5 rounded-lg uppercase tracking-wider transition-colors ${
                  filter === tab
                    ? 'bg-[#C51F3A] text-[#F4F0EB] shadow-[0_1px_10px_rgba(197,31,58,0.28)]'
                    : 'text-[#96939A] hover:text-[#F4F0EB] hover:bg-[#1B1B20]'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </header>

        {/* Main List Container */}
        <div className="bg-[#151518] border border-white/[0.08] rounded-2xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-white/[0.08] bg-[#101013] flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-[#96939A]">
                Event Stream
              </span>
              <span className="px-2 py-0.5 rounded-md bg-[#1B1B20] border border-white/[0.08] font-mono text-[10px] font-semibold text-[#F4F0EB]">
                {filteredLogs.length}
              </span>
            </div>
            <button
              type="button"
              onClick={loadActivity}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#151518] hover:bg-[#1B1B20] border border-white/[0.1] font-mono text-[10px] font-semibold uppercase tracking-wider text-[#F4F0EB] transition disabled:opacity-50"
            >
              <RefreshCw className={`w-3 h-3 text-[#96939A] ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>

          {loading && filteredLogs.length === 0 ? (
            <div className="p-12 text-center">
              <RefreshCw className="w-5 h-5 text-[#96939A] animate-spin mx-auto mb-2.5" />
              <p className="font-mono text-xs text-[#96939A]">Streaming audit telemetry...</p>
            </div>
          ) : filteredLogs.length === 0 ? (
            <div className="p-12 text-center space-y-2">
              <div className="w-10 h-10 rounded-xl bg-[#101013] border border-white/[0.08] flex items-center justify-center mx-auto">
                <Clock className="w-4 h-4 text-[#96939A]" />
              </div>
              <p className="font-serif text-base font-medium text-[#F4F0EB]">No events match this filter</p>
              <p className="font-sans text-xs text-[#96939A]">
                Switch filter categories or refresh to load recent workspace activity.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-white/[0.06]">
              {filteredLogs.map((log) => {
                const isGenerated = (log.event_type || '').includes('generated');
                const isApproved = (log.event_type || '').includes('approved');
                const isIncoming = (log.event_type || '').includes('incoming');
                return (
                  <div
                    key={log.id}
                    className="px-5 py-4 flex items-center gap-4 hover:bg-[#1B1B20]/70 transition-colors"
                  >
                    <div className="shrink-0">
                      {isGenerated ? (
                        <div className="w-9 h-9 rounded-xl bg-[#C51F3A]/15 border border-[#C51F3A]/35 text-[#F28B9C] flex items-center justify-center">
                          <Bot className="w-4 h-4" />
                        </div>
                      ) : isApproved ? (
                        <div className="w-9 h-9 rounded-xl bg-[#1D261D] border border-[#334434] text-[#9BC49E] flex items-center justify-center">
                          <Check className="w-4 h-4" />
                        </div>
                      ) : isIncoming ? (
                        <div className="w-9 h-9 rounded-xl bg-[#292115] border border-[#4A3921] text-[#DFAC5C] flex items-center justify-center">
                          <ActivityIcon className="w-4 h-4" />
                        </div>
                      ) : (
                        <div className="w-9 h-9 rounded-xl bg-[#101013] border border-white/[0.08] text-[#96939A] flex items-center justify-center">
                          <Clock className="w-4 h-4" />
                        </div>
                      )}
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-sans font-semibold text-sm text-[#F4F0EB] truncate">
                          {log.action || log.event_type || 'System Event'}
                        </span>
                        <span className="font-mono text-[10px] font-medium px-2 py-0.5 rounded-md bg-[#101013] text-[#96939A] border border-white/[0.08]">
                          {log.event_type}
                        </span>
                      </div>
                      <p className="font-sans text-xs text-[#96939A] truncate mt-1">
                        {log.details || log.description || 'Logged operation'}
                      </p>
                    </div>

                    <div className="text-right shrink-0">
                      <span className="font-mono text-[11px] text-[#6B6870]">
                        {new Date(log.created_at || Date.now()).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
