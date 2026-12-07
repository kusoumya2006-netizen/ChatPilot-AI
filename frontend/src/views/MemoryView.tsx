import React, { useState, useEffect } from 'react';
import { 
  Search, 
  Sparkles, 
  BookOpen, 
  MessageSquare, 
  Trash2, 
  Plus, 
  Check, 
  X, 
  ShieldAlert, 
  CheckCircle2, 
  BarChart2, 
  Tag, 
  Clock 
} from 'lucide-react';
import { api } from '../lib/api';

export const MemoryView: React.FC = () => {
  const [contacts, setContacts] = useState<any[]>([]);
  const [selectedContact, setSelectedContact] = useState<any>(null);
  const [activeTab, setActiveTab] = useState<'style' | 'summary' | 'facts'>('style');
  const [facts, setFacts] = useState<any[]>([]);
  const [styleProfiles, setStyleProfiles] = useState<Record<string, any>>({});
  const [searchQuery, setSearchQuery] = useState('');
  const [newKey, setNewKey] = useState('');
  const [newVal, setNewVal] = useState('');
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);

  useEffect(() => {
    loadInitialData();
  }, []);

  useEffect(() => {
    if (selectedContact) {
      loadContactDetails(selectedContact.id);
    }
  }, [selectedContact]);

  const loadInitialData = async () => {
    try {
      const [contactsList, profilesList] = await Promise.all([
        api.getContacts(),
        api.getStyleProfiles().catch(() => [])
      ]);

      const pMap: Record<string, any> = {};
      if (Array.isArray(profilesList)) {
        profilesList.forEach((p: any) => {
          if (p.contact_id) {
            pMap[p.contact_id] = p;
          }
        });
      }
      setStyleProfiles(pMap);

      if (Array.isArray(contactsList) && contactsList.length > 0) {
        setContacts(contactsList);
        setSelectedContact(contactsList[0]);
      } else {
        // Fallback demo contacts if database is empty
        const fallback = [
          { id: '1', display_name: 'Rahul', whatsapp_jid: 'rahul@s.whatsapp.net' },
          { id: '2', display_name: 'Karthik', whatsapp_jid: 'karthik@s.whatsapp.net' }
        ];
        setContacts(fallback);
        setSelectedContact(fallback[0]);
      }
    } catch (e) {
      console.error('Failed to load initial memory data', e);
    }
  };

  const loadContactDetails = async (contactId: string) => {
    try {
      const data = await api.getMemory(contactId).catch(() => []);
      setFacts(data || []);
    } catch (e) {
      console.error(e);
    }
  };

  const handleStatusChange = async (newStatus: 'approved' | 'rejected' | 'needs_review') => {
    if (!selectedContact) return;
    const profile = styleProfiles[selectedContact.id];
    if (!profile) return;

    setIsUpdatingStatus(true);
    try {
      await api.reviewStyleProfile(profile.id, newStatus);
      setStyleProfiles({
        ...styleProfiles,
        [selectedContact.id]: {
          ...profile,
          review_status: newStatus
        }
      });
    } catch (e) {
      console.error('Failed to update style profile status', e);
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  const handleAddFact = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newKey.trim() || !newVal.trim() || !selectedContact) return;
    try {
      const created = await api.createMemory({
        contact_id: selectedContact.id,
        memory_key: newKey,
        memory_value: newVal,
        confidence: 1.0
      });
      setFacts([created, ...facts]);
      setNewKey('');
      setNewVal('');
    } catch (e) {
      console.error(e);
    }
  };

  const handleDeleteFact = async (id: string) => {
    try {
      await api.deleteMemory(id);
      setFacts(facts.filter(f => f.id !== id));
    } catch (e) {
      console.error(e);
    }
  };

  const filteredContacts = contacts.filter(c => 
    (c.display_name || c.name || '').toLowerCase().includes(searchQuery.toLowerCase())
  );

  const currentProfile = selectedContact ? styleProfiles[selectedContact.id] : null;
  const currentFingerprint = currentProfile?.style_profile || {};
  const currentEvidence = currentProfile?.evidence || {};

  return (
    <div className="min-h-full w-full bg-[#0B0B0D] text-[#F4F0EB] p-4 sm:p-6 lg:p-8">
      <div className="max-w-[1360px] mx-auto space-y-6">
        {/* Header */}
        <header className="pb-5 border-b border-white/[0.08] flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1.5">
            <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-[#96939A]">
              Memory &amp; Persona Fingerprints
            </div>
            <h1 className="font-serif text-2xl sm:text-3xl font-semibold tracking-[-0.02em] text-[#F4F0EB] flex items-center gap-2.5">
              <Sparkles className="w-5 h-5 text-[#C51F3A]" />
              <span>Writing Style &amp; Contact Memory</span>
            </h1>
            <p className="font-sans text-sm text-[#96939A]">
              Learned WhatsApp communication profiles, vocabulary patterns, and persistent contact facts.
            </p>
          </div>
        </header>

        {/* Main Split Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Left Column: Contact List */}
          <div className="bg-[#151518] rounded-2xl border border-white/[0.08] p-4 space-y-3 h-[680px] flex flex-col">
            <div className="relative">
              <Search className="w-4 h-4 text-[#6B6870] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search contacts..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-4 py-2 bg-[#101013] border border-white/[0.1] rounded-xl text-xs text-[#F4F0EB] placeholder-[#6B6870] focus:outline-none focus:border-[#C51F3A]"
              />
            </div>

            <div className="overflow-y-auto flex-1 space-y-1.5 pt-1">
              {filteredContacts.map((c) => {
                const name = c.display_name || c.name || 'Unknown';
                const p = styleProfiles[c.id];
                const isSelected = selectedContact?.id === c.id;

                return (
                  <button
                    type="button"
                    key={c.id}
                    onClick={() => setSelectedContact(c)}
                    className={`w-full text-left p-3 rounded-xl border flex items-center justify-between gap-2 transition ${
                      isSelected
                        ? 'bg-[#1B1B20] border-[#C51F3A]/60'
                        : 'bg-transparent border-transparent hover:bg-[#1B1B20]/70 hover:border-white/[0.06]'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-8 h-8 rounded-lg bg-[#101013] border border-white/[0.1] flex items-center justify-center font-mono font-bold text-xs text-[#F4F0EB] shrink-0">
                        {name.charAt(0).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-[#F4F0EB] truncate">{name}</div>
                        <div className="font-mono text-[10px] text-[#6B6870] truncate">
                          {p ? `${p.review_status || 'profile ready'}` : c.whatsapp_jid || 'WhatsApp contact'}
                        </div>
                      </div>
                    </div>
                    {p && (
                      <span
                        className={`font-mono text-[9px] px-2 py-0.5 rounded-md font-semibold uppercase shrink-0 border ${
                          p.review_status === 'approved'
                            ? 'bg-[#1D261D] text-[#9BC49E] border-[#334434]'
                            : p.review_status === 'rejected'
                            ? 'bg-[#C51F3A]/15 text-[#F28B9C] border-[#C51F3A]/35'
                            : 'bg-[#292115] text-[#DFAC5C] border-[#4A3921]'
                        }`}
                      >
                        {p.review_status || 'review'}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right Column: Memory & Style Details */}
          <div className="lg:col-span-2 bg-[#151518] rounded-2xl border border-white/[0.08] p-5 sm:p-6 space-y-6 flex flex-col h-[680px] overflow-y-auto">
            {/* Contact Header & Tabs */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-4">
              <div>
                <h2 className="font-serif text-xl font-semibold text-[#F4F0EB] flex flex-wrap items-center gap-2.5">
                  <span>{selectedContact?.display_name || selectedContact?.name || 'Contact'}</span>
                  {currentProfile && (
                    <span
                      className={`font-mono text-[10px] px-2.5 py-0.5 rounded-md font-semibold uppercase border ${
                        currentProfile.review_status === 'approved'
                          ? 'bg-[#1D261D] text-[#9BC49E] border-[#334434]'
                          : currentProfile.review_status === 'rejected'
                          ? 'bg-[#C51F3A]/15 text-[#F28B9C] border-[#C51F3A]/35'
                          : 'bg-[#292115] text-[#DFAC5C] border-[#4A3921]'
                      }`}
                    >
                      {currentProfile.review_status === 'approved'
                        ? 'Approved Style Profile'
                        : currentProfile.review_status === 'rejected'
                        ? 'Rejected Style Profile'
                        : 'Needs User Review'}
                    </span>
                  )}
                </h2>
                <p className="font-mono text-[11px] text-[#96939A] mt-1">
                  {currentProfile
                    ? `Sample size: ${currentFingerprint.sample_size_non_media_outgoing || 0} messages · Confidence: ${Math.round((currentProfile.confidence || 0) * 100)}%`
                    : 'No custom style profile seeded yet'}
                </p>
              </div>

              <div className="flex items-center gap-1 bg-[#101013] p-1 border border-white/[0.08] rounded-xl">
                <button
                  type="button"
                  onClick={() => setActiveTab('style')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg transition ${
                    activeTab === 'style' ? 'bg-[#C51F3A] text-[#F4F0EB]' : 'text-[#96939A] hover:text-[#F4F0EB]'
                  }`}
                >
                  Writing Style
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('summary')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg transition ${
                    activeTab === 'summary' ? 'bg-[#C51F3A] text-[#F4F0EB]' : 'text-[#96939A] hover:text-[#F4F0EB]'
                  }`}
                >
                  Overview
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('facts')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg transition ${
                    activeTab === 'facts' ? 'bg-[#C51F3A] text-[#F4F0EB]' : 'text-[#96939A] hover:text-[#F4F0EB]'
                  }`}
                >
                  Custom Facts
                </button>
              </div>
            </div>

            {/* Tab 1: Writing Style */}
            {activeTab === 'style' && (
              <div className="space-y-5">
                {currentProfile && (
                  <div className="p-4 bg-[#101013] border border-white/[0.08] rounded-xl flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h4 className="text-xs font-semibold text-[#F4F0EB]">Provisional Writing Profile</h4>
                      <p className="text-[11px] text-[#96939A] mt-0.5">
                        Extracted from historical WhatsApp conversations. Approve to allow ChatPilot AI to mirror these traits.
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleStatusChange('rejected')}
                        disabled={isUpdatingStatus}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold bg-[#151518] border border-white/[0.1] text-[#F28B9C] hover:bg-[#C51F3A]/15 rounded-lg transition"
                      >
                        <X className="w-3.5 h-3.5" />
                        Reject
                      </button>
                      <button
                        type="button"
                        onClick={() => handleStatusChange('approved')}
                        disabled={isUpdatingStatus}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold bg-[#263024] border border-[#455A42] text-[#D7EAD8] hover:bg-[#313E2E] rounded-lg transition"
                      >
                        <Check className="w-3.5 h-3.5" />
                        Approve Style
                      </button>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="p-4 rounded-xl bg-[#101013] border border-white/[0.06] space-y-1">
                    <div className="font-mono text-[10px] uppercase tracking-wider text-[#96939A]">Avg Words / Msg</div>
                    <div className="font-serif text-2xl font-semibold text-[#F4F0EB]">
                      {currentFingerprint.average_words_per_message || 5.4}
                    </div>
                    <div className="text-[11px] text-[#6B6870]">Concise chat style</div>
                  </div>

                  <div className="p-4 rounded-xl bg-[#101013] border border-white/[0.06] space-y-1">
                    <div className="font-mono text-[10px] uppercase tracking-wider text-[#96939A]">Short Messages (&le;5)</div>
                    <div className="font-serif text-2xl font-semibold text-[#9BC49E]">
                      {Math.round((currentFingerprint.short_message_ratio_le_5_words || 0.72) * 100)}%
                    </div>
                    <div className="text-[11px] text-[#6B6870]">Rapid response ratio</div>
                  </div>

                  <div className="p-4 rounded-xl bg-[#101013] border border-white/[0.06] space-y-1">
                    <div className="font-mono text-[10px] uppercase tracking-wider text-[#96939A]">Sample Analyzed</div>
                    <div className="font-serif text-2xl font-semibold text-[#F28B9C]">
                      {currentFingerprint.sample_size_non_media_outgoing || 120}
                    </div>
                    <div className="text-[11px] text-[#6B6870]">Outgoing texts</div>
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-[#101013] border border-white/[0.06] space-y-3">
                  <h4 className="font-mono text-[10px] uppercase tracking-wider font-semibold text-[#96939A] flex items-center gap-1.5">
                    <Tag className="w-3.5 h-3.5 text-[#9BC49E]" />
                    Language Signals &amp; Mixing
                  </h4>
                  <div className="flex flex-wrap gap-2">
                    {(currentFingerprint.language_signals || ['Tamil transliteration / Tanglish mixing', 'English']).map((sig: string, idx: number) => (
                      <span key={idx} className="px-3 py-1 bg-[#151518] border border-white/[0.1] rounded-lg text-xs text-[#F4F0EB]">
                        {sig}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-[#101013] border border-white/[0.06] space-y-3">
                  <h4 className="font-mono text-[10px] uppercase tracking-wider font-semibold text-[#96939A] flex items-center gap-1.5">
                    <BarChart2 className="w-3.5 h-3.5 text-[#C51F3A]" />
                    Top Vocabulary &amp; Colloquial Words
                  </h4>
                  <div className="flex flex-wrap gap-2">
                    {(currentFingerprint.frequent_content_words || [['send', 31], ['da', 28], ['heyy', 20], ['bro', 16], ['ppt', 14]]).map(([word, freq]: any, idx: number) => (
                      <span key={idx} className="px-3 py-1 bg-[#151518] border border-white/[0.08] text-[#F4F0EB] rounded-lg text-xs font-mono">
                        {word} <span className="text-[#96939A] text-[11px]">({freq})</span>
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Tab 2: Overview */}
            {activeTab === 'summary' && (
              <div className="space-y-4">
                <div className="p-4 rounded-xl bg-[#101013] border border-white/[0.06] space-y-2">
                  <div className="font-mono text-[10px] font-semibold text-[#96939A] uppercase tracking-wider">Conversation Context</div>
                  <p className="text-sm text-[#F4F0EB] leading-relaxed">
                    Historical 1-on-1 WhatsApp chat history imported from verified package. Tone adapts naturally across English and regional colloquial patterns.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  <div className="p-4 bg-[#101013] border border-white/[0.06] rounded-xl">
                    <span className="font-mono text-[10px] uppercase text-[#96939A] block mb-1">Export Range</span>
                    <span className="font-semibold text-[#F4F0EB]">
                      {currentEvidence.date_range?.first_date_string || '2025'} &rarr; {currentEvidence.date_range?.last_date_string || '2026'}
                    </span>
                  </div>
                  <div className="p-4 bg-[#101013] border border-white/[0.06] rounded-xl">
                    <span className="font-mono text-[10px] uppercase text-[#96939A] block mb-1">Total Recorded</span>
                    <span className="font-semibold text-[#F4F0EB]">
                      {currentEvidence.message_counts?.total_records || 'Historical'} messages
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* Tab 3: Custom Facts */}
            {activeTab === 'facts' && (
              <div className="space-y-4">
                <form onSubmit={handleAddFact} className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    placeholder="Key (e.g. Role)"
                    value={newKey}
                    onChange={(e) => setNewKey(e.target.value)}
                    className="flex-1 px-3 py-2 bg-[#101013] border border-white/[0.1] rounded-xl text-xs text-[#F4F0EB] placeholder-[#6B6870] focus:outline-none focus:border-[#C51F3A]"
                  />
                  <input
                    type="text"
                    placeholder="Value (e.g. Product Lead)"
                    value={newVal}
                    onChange={(e) => setNewVal(e.target.value)}
                    className="flex-[2] px-3 py-2 bg-[#101013] border border-white/[0.1] rounded-xl text-xs text-[#F4F0EB] placeholder-[#6B6870] focus:outline-none focus:border-[#C51F3A]"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 bg-[#C51F3A] hover:bg-[#D62845] text-[#F4F0EB] rounded-xl text-xs font-semibold flex items-center justify-center"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </form>

                <div className="divide-y divide-white/[0.06] border border-white/[0.08] bg-[#101013] rounded-xl overflow-hidden">
                  {facts.length === 0 ? (
                    <div className="p-6 text-center text-xs text-[#6B6870]">No custom facts stored for this contact yet.</div>
                  ) : (
                    facts.map((fact) => (
                      <div key={fact.id} className="p-3.5 flex items-center justify-between text-xs hover:bg-[#1B1B20]/60">
                        <div>
                          <span className="font-semibold text-[#F4F0EB]">{fact.memory_key}: </span>
                          <span className="text-[#96939A]">{fact.memory_value}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDeleteFact(fact.id)}
                          className="text-[#96939A] hover:text-[#F28B9C] transition"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
