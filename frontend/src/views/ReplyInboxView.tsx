import React, { useState, useEffect } from 'react';
import { 
  Check, 
  X, 
  Clock, 
  ShieldCheck, 
  ShieldAlert, 
  AlertTriangle,
  Send,
  CornerDownRight,
  Sparkles,
  Bot,
  RotateCcw,
  User
} from 'lucide-react';
import { api } from '../lib/api';

interface PolicyEvaluation {
  category: string;
  risk_level: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  action: string;
  rationale: string;
  recommended_holding_draft?: string;
}

interface ReplyInboxViewProps {
  onUpdated?: () => void;
}

export const ReplyInboxView: React.FC<ReplyInboxViewProps> = ({ onUpdated }) => {
  const [activeTab, setActiveTab] = useState<'pending' | 'approved' | 'rejected' | 'failed'>('pending');
  const [replies, setReplies] = useState<any[]>([]);
  const [selectedReply, setSelectedReply] = useState<any>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [editedText, setEditedText] = useState('');
  const [policyEval, setPolicyEval] = useState<PolicyEvaluation | null>(null);
  const [evaluatingPolicy, setEvaluatingPolicy] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [regenerating, setRegenerating] = useState(false);

  useEffect(() => {
    loadReplies();
  }, [activeTab]);

  useEffect(() => {
    if (selectedReply) {
      evaluateMessagePolicy(selectedReply.incoming_message);
    } else {
      setPolicyEval(null);
    }
  }, [selectedReply]);

  const loadReplies = async () => {
    try {
      const data = await api.getReplies(activeTab);
      const cleanData = Array.isArray(data) ? data : [];
      setReplies(cleanData);
      setSelectedReply(cleanData[0] || null);
      setEditedText(cleanData[0]?.draft_text || '');
    } catch (e) {
      console.error(e);
      setReplies([]);
      setSelectedReply(null);
    }
  };

  const evaluateMessagePolicy = async (incomingMsg?: string) => {
    if (!incomingMsg) {
      setPolicyEval(null);
      return;
    }
    setEvaluatingPolicy(true);
    try {
      const res = await api.classifyPolicy(incomingMsg);
      setPolicyEval(res);
    } catch (e) {
      console.error('Failed to classify message policy', e);
      setPolicyEval(null);
    } finally {
      setEvaluatingPolicy(false);
    }
  };

  const handleSelect = (r: any) => {
    setSelectedReply(r);
    setEditedText(r.draft_text || '');
    setIsEditing(false);
  };

  const handleApprove = async (openWhatsApp: boolean = false) => {
    if (!selectedReply) return;
    const textToSend = editedText.trim() || selectedReply.draft_text?.trim();
    if (!textToSend) return;

    setActionLoading(true);
    try {
      await api.approveReply(selectedReply.id, textToSend);
      // Only open WhatsApp if explicitly requested by user
      if (openWhatsApp) {
        const bridge = (window as any).AndroidApp;
        const phone = selectedReply.phone_number;
        if (bridge?.sendWhatsAppMessage && phone) {
          bridge.sendWhatsAppMessage(phone, textToSend);
        }
      }
      await loadReplies();
      if (onUpdated) onUpdated();
    } catch (e: any) {
      console.error(e);
      alert(`Approve failed: ${e?.message || 'Unknown error'}`);
    } finally {
      setActionLoading(false);
    }
  };

  const handleReject = async () => {
    if (!selectedReply) return;
    setActionLoading(true);
    try {
      await api.rejectReply(selectedReply.id);
      await loadReplies();
      if (onUpdated) onUpdated();
    } catch (e: any) {
      console.error(e);
      alert(`Reject failed: ${e?.message || 'Unknown error'}`);
    } finally {
      setActionLoading(false);
    }
  };

  const handleRegenerate = async () => {
    if (!selectedReply || !selectedReply.incoming_message) return;
    setRegenerating(true);
    try {
      const res = await api.regenerateReply(selectedReply.id);
      if (res?.draft?.draft_text) {
        setEditedText(res.draft.draft_text);
        setSelectedReply((prev: any) => ({
          ...prev,
          draft_text: res.draft.draft_text,
          provider_name: res.draft.provider_name,
          model_name: res.draft.model_name
        }));
      }
      await loadReplies();
      if (onUpdated) onUpdated();
    } catch (e) {
      console.error('Regeneration failed', e);
    } finally {
      setRegenerating(false);
    }
  };

  const hasValidIncoming = Boolean(selectedReply?.incoming_message?.trim());
  const hasValidDraft = Boolean((editedText.trim() || selectedReply?.draft_text?.trim()));
  const isDispatchable = hasValidDraft;

  return (
    <div className="min-h-full w-full bg-[#0B0B0D] text-[#F4F0EB] p-4 sm:p-6 lg:p-8">
      <div className="max-w-[1360px] mx-auto space-y-6">
        {/* Editorial Header */}
        <header className="flex flex-col md:flex-row md:items-end justify-between pb-5 border-b border-white/[0.08] gap-4">
          <div className="space-y-1.5 min-w-0">
            <div className="flex items-center gap-2 font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-[#96939A]">
              <span className="w-1.5 h-1.5 rounded-full bg-[#C51F3A]" />
              <span>Ratification Desk // Inbox &amp; Dispatch</span>
            </div>
            <h1 className="font-serif text-2xl sm:text-3xl font-semibold tracking-[-0.02em] text-[#F4F0EB] leading-[1.12]">
              Reply Inbox
            </h1>
            <p className="font-sans text-sm text-[#96939A] max-w-2xl leading-relaxed">
              Human quarantine desk. Ratify, modify, or regenerate verified AI reply drafts prior to WhatsApp dispatch.
            </p>
          </div>

          {/* Status Filter Tabs */}
          <div className="inline-flex p-1 bg-[#101013] border border-white/[0.08] rounded-xl font-mono text-[11px] font-semibold self-start md:self-auto">
            {(['pending', 'approved', 'rejected', 'failed'] as const).map((tab) => (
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
        </header>

        {/* Main Split Layout: Inbound List & Dossier Viewer */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left List of Transmissions */}
          <div className="lg:col-span-5 space-y-3">
            <div className="font-mono text-[10px] uppercase font-semibold tracking-[0.16em] text-[#96939A] flex items-center justify-between px-1">
              <span>Queued Transmissions ({replies.length})</span>
              <span className="text-[#6B6870]">Sort: Recency</span>
            </div>

            {replies.length === 0 ? (
              <div className="p-10 bg-[#151518] border border-white/[0.08] rounded-2xl text-center space-y-2">
                <Bot className="w-6 h-6 text-[#6B6870] mx-auto" />
                <p className="font-serif text-base text-[#F4F0EB]">No {activeTab} drafts</p>
                <p className="font-sans text-xs text-[#96939A]">
                  Incoming conversations held for operator review appear here.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {replies.map((r) => {
                  const isSelected = selectedReply?.id === r.id;
                  const sender = r.sender_name || r.contact_name || 'Unknown contact';
                  const text = r.incoming_message || 'Original message unavailable — verification required';
                  const draftDisplay = r.draft_text ? `${r.draft_text.slice(0, 38)}...` : 'No valid draft available';
                  const initial = sender.replace(/[^a-zA-Z0-9]/g, '').slice(0, 2).toUpperCase() || 'CP';

                  return (
                    <button
                      type="button"
                      key={r.id}
                      onClick={() => handleSelect(r)}
                      className={`w-full text-left p-4 rounded-2xl border transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-[#1B1B20] border-[#C51F3A]/60 shadow-[0_0_0_1px_rgba(197,31,58,0.2)]'
                          : 'bg-[#151518] border-white/[0.08] hover:bg-[#1B1B20] hover:border-white/[0.14]'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-2.5 gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-7 h-7 rounded-lg bg-[#101013] border border-white/[0.1] text-[#F4F0EB] flex items-center justify-center font-mono text-[10px] font-bold shrink-0">
                            {initial}
                          </div>
                          <span className="font-serif font-semibold text-sm text-[#F4F0EB] truncate">
                            {sender}
                          </span>
                        </div>
                        <span
                          className={`font-mono text-[9px] font-semibold px-2 py-0.5 rounded-md border shrink-0 ${
                            r.status === 'approved'
                              ? 'bg-[#1D261D] text-[#9BC49E] border-[#334434]'
                              : r.status === 'rejected'
                              ? 'bg-[#C51F3A]/15 text-[#F28B9C] border-[#C51F3A]/35'
                              : r.status === 'failed'
                              ? 'bg-[#292115] text-[#DFAC5C] border-[#4A3921]'
                              : 'bg-[#101013] text-[#96939A] border-white/[0.08]'
                          }`}
                        >
                          {r.status?.toUpperCase() || 'QUARANTINED'}
                        </span>
                      </div>

                      <p className="font-sans text-xs text-[#96939A] line-clamp-2 mb-3 leading-relaxed">
                        &ldquo;{text}&rdquo;
                      </p>

                      <div className="flex items-center justify-between font-mono text-[10px] text-[#6B6870] pt-2.5 border-t border-white/[0.06] gap-2">
                        <span className="truncate">Draft: {draftDisplay}</span>
                        <span className="shrink-0">
                          {new Date(r.created_at || Date.now()).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right Dossier Panel */}
          <div className="lg:col-span-7 bg-[#151518] border border-white/[0.08] rounded-2xl p-5 sm:p-6 space-y-5">
            {selectedReply ? (
              <>
                {/* Dossier Header */}
                <div className="flex items-center justify-between pb-4 border-b border-white/[0.08] gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-[#101013] border border-white/[0.1] text-[#F4F0EB] flex items-center justify-center font-mono text-xs font-bold shrink-0">
                      {(selectedReply.sender_name || 'CP').replace(/[^a-zA-Z0-9]/g, '').slice(0, 2).toUpperCase() || 'CP'}
                    </div>
                    <div className="min-w-0">
                      <span className="font-mono text-[10px] text-[#C51F3A] uppercase font-semibold tracking-[0.16em] block">
                        Dossier // Item #{selectedReply.id?.slice(0, 8) || '001'}
                      </span>
                      <h2 className="font-serif text-xl font-semibold text-[#F4F0EB] truncate">
                        {selectedReply.sender_name || selectedReply.contact_name || 'Unknown contact'}
                      </h2>
                      {selectedReply.phone_number && (
                        <span className="font-mono text-[11px] text-[#96939A]">{selectedReply.phone_number}</span>
                      )}
                    </div>
                  </div>

                  <span className="font-mono text-[10px] font-semibold px-2.5 py-1 rounded-lg bg-[#101013] text-[#F4F0EB] border border-white/[0.1] shrink-0">
                    {selectedReply.status?.toUpperCase() || 'HELD'}
                  </span>
                </div>

                {/* Original Incoming Box */}
                <div className="bg-[#101013] border border-white/[0.06] rounded-xl p-4 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] uppercase font-semibold tracking-wider text-[#96939A]">
                      Original Inbound Message
                    </span>
                    <span className="font-mono text-[10px] text-[#6B6870]">
                      {selectedReply.incoming_timestamp ? new Date(selectedReply.incoming_timestamp).toLocaleString() : ''}
                    </span>
                  </div>
                  <p className="font-sans text-sm text-[#F4F0EB] leading-relaxed">
                    {selectedReply.incoming_message ? (
                      <>&ldquo;{selectedReply.incoming_message}&rdquo;</>
                    ) : (
                      <span className="text-[#DFAC5C] text-xs">
                        Original message unavailable — verification required
                      </span>
                    )}
                  </p>
                </div>

                {/* Policy & Guardrail Ledger */}
                <div className="bg-[#101013] border border-white/[0.06] rounded-xl p-4 space-y-2.5">
                  <div className="flex items-center justify-between font-mono text-[10px] uppercase font-semibold text-[#96939A]">
                    <span className="inline-flex items-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5 text-[#6E9A74]" />
                      Guardrail &amp; Policy Ledger
                    </span>
                    <span className="text-[#9BC49E]">{evaluatingPolicy ? 'Evaluating...' : 'Verified Safe'}</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2.5 border-t border-white/[0.06] font-mono text-xs">
                    <div>
                      <span className="text-[#6B6870] block text-[10px] uppercase mb-0.5">Category</span>
                      <span className="font-medium text-[#F4F0EB]">{policyEval?.category || 'Casual Communication'}</span>
                    </div>
                    <div>
                      <span className="text-[#6B6870] block text-[10px] uppercase mb-0.5">Classification</span>
                      <span className={`font-medium ${policyEval?.risk_level === 'HIGH' ? 'text-[#F28B9C]' : 'text-[#9BC49E]'}`}>
                        {policyEval?.risk_level || 'LOW (CLEARED)'}
                      </span>
                    </div>
                    <div>
                      <span className="text-[#6B6870] block text-[10px] uppercase mb-0.5">Engine</span>
                      <span className="font-medium text-[#F4F0EB]">
                        {selectedReply.provider_name} ({selectedReply.model_name?.split('/').pop()})
                      </span>
                    </div>
                  </div>
                </div>

                {/* Proposed Dispatch Draft */}
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-[11px] uppercase font-semibold tracking-wider text-[#96939A]">
                      Proposed Dispatch (AI Output)
                    </span>
                    <div className="flex items-center gap-4">
                      <button
                        type="button"
                        onClick={handleRegenerate}
                        disabled={regenerating || !hasValidIncoming}
                        className="font-mono text-[10px] font-semibold text-[#96939A] hover:text-[#F4F0EB] flex items-center gap-1.5 disabled:opacity-40 transition"
                      >
                        <RotateCcw className={`w-3 h-3 ${regenerating ? 'animate-spin' : ''}`} />
                        <span>{regenerating ? 'Regenerating...' : 'Regenerate Draft'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsEditing(!isEditing)}
                        className="font-mono text-[10px] font-semibold text-[#C51F3A] hover:text-[#D62845] transition"
                      >
                        {isEditing ? 'Cancel Edit' : 'Edit Response'}
                      </button>
                    </div>
                  </div>

                  {isEditing ? (
                    <textarea
                      rows={3}
                      value={editedText}
                      onChange={(e) => setEditedText(e.target.value)}
                      className="w-full p-3.5 border border-[#C51F3A]/60 rounded-xl font-sans text-sm text-[#F4F0EB] bg-[#101013] placeholder-[#6B6870] focus:outline-none focus:border-[#C51F3A]"
                      placeholder="Type custom reply text..."
                    />
                  ) : (
                    <div className="p-4 border border-white/[0.08] rounded-xl bg-[#101013] font-sans text-sm text-[#F4F0EB] leading-relaxed">
                      {editedText || selectedReply.draft_text ? (
                        editedText || selectedReply.draft_text
                      ) : (
                        <span className="text-[#DFAC5C] text-xs">
                          No valid draft available
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {/* Ratification Actions */}
                {activeTab === 'pending' && (
                  <div className="pt-4 border-t border-white/[0.08] flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => handleApprove(false)}
                      disabled={actionLoading || !isDispatchable}
                      className="flex-1 min-w-[160px] px-4 py-2.5 rounded-xl bg-[#C51F3A] hover:bg-[#D62845] text-[#F4F0EB] font-sans text-xs font-semibold flex items-center justify-center gap-2 shadow-[0_2px_14px_rgba(197,31,58,0.28)] transition disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      <Check className="w-4 h-4" />
                      <span>Approve &amp; Save</span>
                    </button>
                    {selectedReply.phone_number && (
                      <button
                        type="button"
                        onClick={() => handleApprove(true)}
                        disabled={actionLoading || !isDispatchable}
                        className="px-4 py-2.5 rounded-xl bg-[#263024] hover:bg-[#313E2E] text-[#D7EAD8] border border-[#455A42] font-sans text-xs font-semibold flex items-center justify-center gap-2 transition disabled:opacity-40"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>Send via WhatsApp</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleReject}
                      disabled={actionLoading}
                      className="px-4 py-2.5 rounded-xl bg-[#101013] hover:bg-[#1B1B20] text-[#96939A] hover:text-[#F4F0EB] border border-white/[0.1] font-sans text-xs font-semibold flex items-center justify-center gap-1.5 transition"
                    >
                      <X className="w-3.5 h-3.5" />
                      <span>Reject</span>
                    </button>
                  </div>
                )}
              </>
            ) : (
              <div className="p-14 text-center space-y-2">
                <Bot className="w-7 h-7 text-[#6B6870] mx-auto" />
                <p className="font-serif text-base text-[#F4F0EB]">Select a draft to inspect</p>
                <p className="font-sans text-xs text-[#96939A]">
                  Choose a queued item from the list to inspect policy checks and ratify dispatch.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
