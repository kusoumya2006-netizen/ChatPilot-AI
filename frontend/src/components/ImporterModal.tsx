import React, { useState } from 'react';
import { X, UploadCloud, CheckCircle2, FileText, RefreshCw } from 'lucide-react';
import { api } from '../lib/api';

interface ImporterModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export const ImporterModal: React.FC<ImporterModalProps> = ({ isOpen, onClose, onSuccess }) => {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [importing, setImporting] = useState(false);
  const [userSender, setUserSender] = useState('');
  const [contactName, setContactName] = useState('');
  const [result, setResult] = useState<any>(null);

  if (!isOpen) return null;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0];
    if (!selected) return;
    setFile(selected);
    setLoading(true);
    setPreview(null);
    setResult(null);

    const formData = new FormData();
    formData.append('file', selected);

    try {
      const data = await api.previewImport(formData);
      setPreview(data);
      const senders = Object.keys(data.senders || {});
      if (senders.length > 0) {
        setUserSender(senders[0]);
        setContactName(senders[1] || senders[0]);
      }
    } catch (err: any) {
      alert(`Error reading file: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  const handleExecuteImport = async () => {
    if (!preview || !userSender || !contactName) return;
    setImporting(true);
    try {
      const res = await api.executeImport({
        messages: preview.parsed_messages,
        user_sender_name: userSender,
        contact_display_name: contactName,
      });
      setResult(res);
      onSuccess();
    } catch (err: any) {
      alert(`Import failed: ${err.message}`);
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/75 backdrop-blur-[2px] flex items-center justify-center p-4 z-50">
      <div className="bg-[#151518] border border-white/[0.1] rounded-2xl max-w-xl w-full p-6 space-y-5 shadow-2xl text-[#F4F0EB]">
        <div className="flex items-center justify-between border-b border-white/[0.08] pb-3.5">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#2C1319] border border-[#611E2A] text-[#F28B9B] flex items-center justify-center">
              <UploadCloud className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-sans font-semibold text-base text-[#F4F0EB]">
                Import WhatsApp Chat History (.txt)
              </h2>
              {file && (
                <p className="font-mono text-[10px] text-[#96939A] truncate max-w-xs">
                  {file.name}
                </p>
              )}
            </div>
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

        {!preview && !result && (
          <div className="border border-dashed border-white/[0.14] rounded-xl p-8 text-center space-y-3 bg-[#101013]">
            <FileText className="w-10 h-10 text-[#96939A] mx-auto" />
            <div>
              <p className="text-sm font-semibold text-[#F4F0EB]">Upload Exported WhatsApp Chat</p>
              <p className="text-xs text-[#96939A] mt-0.5">
                Export chat without media from WhatsApp as a .txt file
              </p>
            </div>
            <label className="inline-flex items-center gap-2 px-4 py-2 bg-[#C51F3A] hover:bg-[#D62845] text-[#F4F0EB] rounded-xl text-xs font-semibold cursor-pointer transition shadow-[0_2px_12px_rgba(197,31,58,0.25)]">
              <UploadCloud className="w-4 h-4" />
              Browse File
              <input type="file" accept=".txt" onChange={handleFileChange} className="hidden" />
            </label>
            {loading && <p className="text-xs text-[#F28B9B] animate-pulse">Analyzing chat messages...</p>}
          </div>
        )}

        {preview && !result && (
          <div className="space-y-4">
            <div className="p-3 bg-[#101013] border border-white/[0.08] rounded-xl text-xs text-[#F4F0EB] flex items-center justify-between">
              <span>Parsed <strong>{preview.total_messages}</strong> messages successfully</span>
              <span className="font-mono text-[11px] text-[#96939A]">
                {Object.keys(preview.senders || {}).length} Senders detected
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block font-mono text-[10px] uppercase tracking-wider font-semibold text-[#96939A] mb-1.5">
                  Which sender is YOU?
                </label>
                <select
                  value={userSender}
                  onChange={(e) => setUserSender(e.target.value)}
                  className="w-full px-3 py-2 bg-[#101013] border border-white/[0.1] rounded-xl text-xs text-[#F4F0EB]"
                >
                  {Object.entries(preview.senders || {}).map(([s, count]) => (
                    <option key={s} value={s}>{s} ({count as number} msgs)</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-mono text-[10px] uppercase tracking-wider font-semibold text-[#96939A] mb-1.5">
                  Contact Display Name
                </label>
                <input
                  type="text"
                  value={contactName}
                  onChange={(e) => setContactName(e.target.value)}
                  className="w-full px-3 py-2 bg-[#101013] border border-white/[0.1] rounded-xl text-xs text-[#F4F0EB]"
                />
              </div>
            </div>

            <div className="p-3 bg-[#101013] border border-white/[0.08] rounded-xl text-xs space-y-1.5">
              <div className="font-mono text-[10px] uppercase tracking-wider font-semibold text-[#96939A]">
                Message Sample Preview
              </div>
              <div className="max-h-32 overflow-y-auto space-y-1 text-[#F4F0EB]">
                {preview.sample_messages?.slice(0, 4).map((m: any, i: number) => (
                  <div key={i} className="truncate text-[#96939A]">
                    <strong className="text-[#F4F0EB]">{m.sender}:</strong> {m.body}
                  </div>
                ))}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPreview(null)}
                className="px-4 py-2 border border-white/[0.1] text-[#96939A] hover:text-[#F4F0EB] rounded-xl text-xs font-semibold hover:bg-white/[0.05] transition"
              >
                Back
              </button>
              <button
                type="button"
                onClick={handleExecuteImport}
                disabled={importing}
                className="flex items-center gap-1.5 px-5 py-2 bg-[#263024] hover:bg-[#313E2E] border border-[#455A42] text-[#D7EAD8] rounded-xl text-xs font-semibold transition disabled:opacity-50"
              >
                {importing && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                {importing ? 'Importing & Learning...' : 'Confirm & Import Chat'}
              </button>
            </div>
          </div>
        )}

        {result && (
          <div className="p-6 text-center space-y-3">
            <CheckCircle2 className="w-12 h-12 text-[#6E9A74] mx-auto" />
            <h3 className="font-serif text-lg font-semibold text-[#F4F0EB]">
              Import Completed Successfully
            </h3>
            <p className="text-xs text-[#96939A]">
              Imported {result.messages_imported} messages and extracted {result.writing_samples_stored} writing samples for {contactName}.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2 bg-[#C51F3A] hover:bg-[#D62845] text-[#F4F0EB] rounded-xl text-xs font-semibold transition"
            >
              Done
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
