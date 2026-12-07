import React, { useState } from 'react';
import { X, Send, CheckCircle2, RefreshCw } from 'lucide-react';
import { api } from '../lib/api';

interface SimulatorModalProps {
  isOpen: boolean;
  onClose: () => void;
  onGenerated: () => void;
}

export const SimulatorModal: React.FC<SimulatorModalProps> = ({ isOpen, onClose, onGenerated }) => {
  const [senderName, setSenderName] = useState('Rahul');
  const [message, setMessage] = useState('File send pannalama?');
  const [simulating, setSimulating] = useState(false);
  const [result, setResult] = useState<any>(null);

  if (!isOpen) return null;

  const handleSimulate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim()) return;
    setSimulating(true);
    setResult(null);

    try {
      const res = await api.simulateMessage({
        sender_name: senderName,
        message: message,
      });
      setResult(res);
      onGenerated();
    } catch (err: any) {
      alert(`Simulation error: ${err.message}`);
    } finally {
      setSimulating(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/75 backdrop-blur-[2px] flex items-center justify-center p-4 z-50">
      <div className="bg-[#151518] border border-white/[0.1] rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-2xl text-[#F4F0EB]">
        <div className="flex items-center justify-between border-b border-white/[0.08] pb-3.5">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#1D261D] border border-[#334434] text-[#9BC49E] flex items-center justify-center">
              <Send className="w-4 h-4" />
            </div>
            <h2 className="font-sans font-semibold text-base text-[#F4F0EB]">
              Windows WhatsApp Simulator
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-lg text-[#96939A] hover:text-[#F4F0EB] hover:bg-white/[0.06] transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSimulate} className="space-y-4">
          <div>
            <label className="block font-mono text-[10px] uppercase tracking-wider font-semibold text-[#96939A] mb-1.5">
              Incoming Contact Name
            </label>
            <div className="flex gap-2">
              <select
                value={senderName}
                onChange={(e) => setSenderName(e.target.value)}
                className="w-full px-3 py-2 bg-[#101013] border border-white/[0.1] rounded-xl text-xs text-[#F4F0EB]"
              >
                <option value="Rahul">Rahul</option>
                <option value="Karthik">Karthik</option>
                <option value="Team - College">Team - College</option>
                <option value="Akash">Akash</option>
              </select>
              <input
                type="text"
                placeholder="Or custom name"
                onChange={(e) => {
                  if (e.target.value) setSenderName(e.target.value);
                }}
                className="w-full px-3 py-2 bg-[#101013] border border-white/[0.1] rounded-xl text-xs text-[#F4F0EB] placeholder:text-[#6B6870]"
              />
            </div>
          </div>

          <div>
            <label className="block font-mono text-[10px] uppercase tracking-wider font-semibold text-[#96939A] mb-1.5">
              Simulated Incoming Message
            </label>
            <textarea
              rows={3}
              required
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="e.g. Tomorrow meeting confirm ah bro?"
              className="w-full p-3 bg-[#101013] border border-white/[0.1] rounded-xl text-xs text-[#F4F0EB] placeholder:text-[#6B6870] focus:outline-none focus:border-[#C51F3A]"
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 border border-white/[0.1] text-[#96939A] hover:text-[#F4F0EB] rounded-xl text-xs font-semibold hover:bg-white/[0.05] transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={simulating}
              className="flex items-center gap-1.5 px-5 py-2 bg-[#C51F3A] hover:bg-[#D62845] text-[#F4F0EB] rounded-xl text-xs font-semibold shadow-[0_2px_12px_rgba(197,31,58,0.25)] transition disabled:opacity-50"
            >
              {simulating && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
              {simulating ? 'Processing AI Pipeline...' : 'Simulate Incoming Message'}
            </button>
          </div>
        </form>

        {result && (
          <div className="mt-4 p-4 rounded-xl bg-[#1D261D] border border-[#334434] space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#9BC49E] flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" />
                Reply Generated Successfully
              </span>
              <span className="font-mono text-[11px] text-[#96939A]">
                {result.provider} ({result.latency_ms} ms)
              </span>
            </div>
            <div className="text-xs text-[#F4F0EB] bg-[#101013] p-2.5 rounded-lg border border-white/[0.08] font-medium">
              "{result.draft_text}"
            </div>
            <p className="text-[11px] text-[#96939A]">
              This draft has been routed to your <strong className="text-[#F4F0EB]">Reply Inbox</strong> for review or auto-send.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
