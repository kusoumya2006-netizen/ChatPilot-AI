import React, { useState, useEffect } from 'react';
import { 
  Search, 
  User, 
  Phone, 
  Sliders, 
  Sparkles, 
  Clock, 
  ShieldCheck, 
  Languages, 
  Trash2, 
  Plus, 
  Save, 
  Check, 
  X,
  ChevronDown,
  ChevronUp,
  BrainCircuit,
  Settings2
} from 'lucide-react';
import { api } from '../lib/api';

export const ChatsView: React.FC = () => {
  const [contacts, setContacts] = useState<any[]>([]);
  const [selectedContact, setSelectedContact] = useState<any>(null);
  const [search, setSearch] = useState('');
  const [activeFilter, setActiveFilter] = useState<'all' | 'selected' | 'automatic' | 'approval'>('all');
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);

  // Add Contact Modal State
  const [showAddModal, setShowAddModal] = useState(false);
  const [newContactName, setNewContactName] = useState('');
  const [newContactPhone, setNewContactPhone] = useState('');
  const [newContactSelected, setNewContactSelected] = useState(true);
  const [newContactAutoReply, setNewContactAutoReply] = useState(true);
  const [newContactMode, setNewContactMode] = useState<'automatic' | 'approval'>('automatic');
  const [newContactLanguage, setNewContactLanguage] = useState('Auto');
  const [addLoading, setAddLoading] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);
  const [addSuccess, setAddSuccess] = useState(false);

  const handleAddContact = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newContactName.trim()) {
      setAddError('Contact name is required.');
      return;
    }
    setAddLoading(true);
    setAddError(null);
    try {
      const cleanPhone = newContactPhone.trim();
      const payload = {
        display_name: newContactName.trim(),
        phone_e164: cleanPhone || null,
        whatsapp_jid: cleanPhone ? `${cleanPhone.replace(/[^0-9]/g, '')}@s.whatsapp.net` : null,
        is_selected: newContactSelected,
        auto_reply_enabled: newContactAutoReply,
        reply_mode: newContactMode,
        preferred_language: newContactLanguage
      };
      await api.createContact(payload);
      setAddSuccess(true);
      setTimeout(() => {
        setShowAddModal(false);
        setAddSuccess(false);
        setNewContactName('');
        setNewContactPhone('');
        loadContacts(1);
      }, 700);
    } catch (err: any) {
      console.error('Failed to create contact:', err);
      setAddError(err?.message || 'Failed to create contact');
    } finally {
      setAddLoading(false);
    }
  };

  // Section expansion state in drawer
  const [openSections, setOpenSections] = useState<{ [key: string]: boolean }>({
    basic: true,
    reply: true,
    style: false,
    memory: false,
    safety: false
  });

  // Country code options for compulsory WhatsApp E.164 formatting
  const COUNTRY_OPTIONS = [
    { name: 'India', code: '+91' },
    { name: 'United States / Canada', code: '+1' },
    { name: 'United Kingdom', code: '+44' },
    { name: 'UAE', code: '+971' },
    { name: 'Singapore', code: '+65' },
    { name: 'Malaysia', code: '+60' },
    { name: 'Saudi Arabia', code: '+966' },
    { name: 'Australia', code: '+61' },
  ];

  // Editable contact state
  const [countryCode, setCountryCode] = useState('');
  const [phoneDigits, setPhoneDigits] = useState('');
  const [phoneWarning, setPhoneWarning] = useState<string | null>(null);
  const [isSelected, setIsSelected] = useState(false);
  const [autoReplyEnabled, setAutoReplyEnabled] = useState(false);
  const [replyMode, setReplyMode] = useState('approval');
  const [replyDelay, setReplyDelay] = useState(2);
  const [language, setLanguage] = useState('Auto');
  const [customInstructions, setCustomInstructions] = useState('');
  const [safetyStatus, setSafetyStatus] = useState('nominal');
  const [memoryList, setMemoryList] = useState<Array<{ id: string; key: string; value: string }>>([]);
  const [newKey, setNewKey] = useState('');
  const [newVal, setNewVal] = useState('');
  const [isAddingMemory, setIsAddingMemory] = useState(false);

  useEffect(() => {
    loadContacts(1);
  }, []);

  const loadContacts = async (retriesLeft = 1) => {
    try {
      setLoading(true);
      setFetchError(null);
      const data = await api.getContacts();
      const list = Array.isArray(data) ? data : [];
      setContacts(list);
      if (list.length > 0 && !selectedContact) {
        const parveen = list.find((c: any) => c.display_name?.toLowerCase().includes('parveen')) || list[0];
        selectContactForEditing(parveen, false);
      }
    } catch (e: any) {
      console.error('Failed to load contacts', e);
      if (retriesLeft > 0) {
        setTimeout(() => loadContacts(retriesLeft - 1), 1500);
      } else {
        setFetchError(e.message || 'Unable to sync correspondents registry. Please verify backend connection.');
      }
    } finally {
      setLoading(false);
    }
  };

  const selectContactForEditing = async (c: any, openDrawer = true) => {
    if (!c) return;
    setSelectedContact(c);
    const rawPhone = (c.phone_e164 || '').trim();
    const matchedCountry = COUNTRY_OPTIONS.find(opt => rawPhone.startsWith(opt.code));
    if (matchedCountry) {
      setCountryCode(matchedCountry.code);
      setPhoneDigits(rawPhone.slice(matchedCountry.code.length).replace(/\D/g, '').slice(0, 10));
    } else if (rawPhone.startsWith('+')) {
      setCountryCode('+91');
      setPhoneDigits(rawPhone.replace(/\D/g, '').slice(-10));
    } else {
      setCountryCode('');
      setPhoneDigits(rawPhone.replace(/\D/g, '').slice(0, 10));
    }
    setPhoneWarning(null);
    setIsSelected(Boolean(c.is_selected));
    setAutoReplyEnabled(Boolean(c.auto_reply_enabled));
    setReplyMode(c.reply_mode || 'approval');
    setReplyDelay(c.reply_delay !== undefined ? c.reply_delay : 2);
    setLanguage(c.preferred_language || 'Auto');
    setCustomInstructions(c.custom_instructions || '');
    setSafetyStatus(c.safety_status || 'nominal');

    // Fetch contact memory from API
    try {
      const memRes = await api.getMemory(c.id);
      const mData = Array.isArray(memRes) ? memRes : [];
      setMemoryList(mData.map((m: any) => ({
        id: m.id,
        key: m.memory_key || 'Fact',
        value: m.memory_value || ''
      })));
    } catch {
      setMemoryList([]);
    }

    if (openDrawer) {
      setDrawerOpen(true);
    }
  };

  const toggleSection = (sec: string) => {
    setOpenSections(prev => ({ ...prev, [sec]: !prev[sec] }));
  };

  const handleToggleSelected = async (c: any, e: React.MouseEvent) => {
    e.stopPropagation();
    const nextVal = !c.is_selected;
    setContacts(prev => prev.map(item => item.id === c.id ? { ...item, is_selected: nextVal } : item));
    if (selectedContact?.id === c.id) {
      setIsSelected(nextVal);
    }
    try {
      await api.updateContact(c.id, { is_selected: nextVal });
    } catch (err) {
      console.error(err);
    }
  };

  const handleToggleAutoReply = async (c: any, e: React.MouseEvent) => {
    e.stopPropagation();
    const nextVal = !c.auto_reply_enabled;
    setContacts(prev => prev.map(item => item.id === c.id ? { ...item, auto_reply_enabled: nextVal } : item));
    if (selectedContact?.id === c.id) {
      setAutoReplyEnabled(nextVal);
    }
    try {
      await api.updateContact(c.id, { auto_reply_enabled: nextVal });
    } catch (err) {
      console.error(err);
    }
  };

  const handleSaveDrawer = async () => {
    if (!selectedContact) return;
    const hasValidPhone = Boolean(countryCode) && phoneDigits.length === 10;
    const hasPartialPhone = Boolean(countryCode) || phoneDigits.length > 0;

    if (hasPartialPhone && !hasValidPhone) {
      setPhoneWarning('Please select a country and enter exactly 10 digits after the country code.');
      return;
    }

    if (replyMode === 'automatic' && !hasValidPhone) {
      setPhoneWarning('Country selection and a 10-digit WhatsApp number are required for Automatic auto-reply.');
    } else {
      setPhoneWarning(null);
    }

    const cleanPhone = hasValidPhone ? `${countryCode}${phoneDigits}` : '';
    setSaving(true);
    setSaveSuccess(false);
    try {
      await api.updateContact(selectedContact.id, {
        phone_e164: cleanPhone || null,
        is_selected: isSelected,
        auto_reply_enabled: autoReplyEnabled,
        reply_mode: replyMode,
        reply_delay: replyDelay,
        preferred_language: language,
        custom_instructions: customInstructions,
        safety_status: safetyStatus
      });

      const updatedFields = {
        phone_e164: cleanPhone || null,
        is_selected: isSelected,
        auto_reply_enabled: autoReplyEnabled,
        reply_mode: replyMode,
        reply_delay: replyDelay,
        preferred_language: language,
        custom_instructions: customInstructions,
        safety_status: safetyStatus
      };

      setSelectedContact((prev: any) => prev ? { ...prev, ...updatedFields } : prev);

      // Update in local list
      setContacts(prev => prev.map(c => c.id === selectedContact.id ? {
        ...c,
        ...updatedFields
      } : c));

      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 2500);
    } catch (err) {
      console.error('Failed to save contact', err);
    } finally {
      setSaving(false);
    }
  };

  const handleAddMemory = async () => {
    if (!newKey.trim() || !newVal.trim() || !selectedContact) return;
    try {
      const res = await api.createMemory({
        contact_id: selectedContact.id,
        memory_key: newKey.trim(),
        memory_value: newVal.trim()
      });
      setMemoryList(prev => [...prev, {
        id: res.id || Math.random().toString(),
        key: newKey.trim(),
        value: newVal.trim()
      }]);
      setNewKey('');
      setNewVal('');
      setIsAddingMemory(false);
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeleteMemory = async (memId: string) => {
    try {
      await api.deleteMemory(memId);
      setMemoryList(prev => prev.filter(m => m.id !== memId));
    } catch (err) {
      console.error(err);
    }
  };

  const filteredContacts = contacts.filter(c => {
    const matchesSearch = (c.display_name || '').toLowerCase().includes(search.toLowerCase()) ||
                          (c.phone_e164 || '').includes(search);
    if (!matchesSearch) return false;
    if (activeFilter === 'selected') return Boolean(c.is_selected);
    if (activeFilter === 'automatic') return c.reply_mode === 'automatic';
    if (activeFilter === 'approval') return c.reply_mode === 'approval';
    return true;
  });

  return (
    <div className="min-h-full w-full bg-[#0B0B0D] text-[#F4F0EB] p-4 sm:p-6 lg:p-8">
      <div className="max-w-[1360px] mx-auto space-y-6">
        {/* Header */}
        <header className="flex flex-col md:flex-row md:items-end justify-between pb-5 border-b border-white/[0.08] gap-4">
          <div className="space-y-1.5 min-w-0">
            <div className="flex items-center gap-2 font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-[#96939A]">
              <span className="w-1.5 h-1.5 rounded-full bg-[#C51F3A]" />
              <span>Contacts &amp; Governance</span>
            </div>
            <h1 className="font-serif text-2xl sm:text-3xl font-semibold tracking-[-0.02em] text-[#F4F0EB] leading-[1.12]">
              Contacts &amp; Ledger
            </h1>
            <p className="font-sans text-sm text-[#96939A] max-w-2xl leading-relaxed">
              Manage authorized correspondents, auto-reply permissions, dispatch cadence, and cognitive memory rules.
            </p>
          </div>

          {/* Filter Tabs */}
          <div className="inline-flex flex-wrap sm:flex-nowrap shrink-0 p-1 bg-[#101013] border border-white/[0.08] rounded-xl font-mono text-[11px] font-semibold self-start md:self-auto">
            {(['all', 'selected', 'automatic', 'approval'] as const).map((filter) => (
              <button
                key={filter}
                type="button"
                onClick={() => setActiveFilter(filter)}
                className={`px-2.5 py-1.5 rounded-lg uppercase tracking-wider whitespace-nowrap transition-colors ${
                  activeFilter === filter
                    ? 'bg-[#C51F3A] text-[#F4F0EB] shadow-[0_1px_10px_rgba(197,31,58,0.28)]'
                    : 'text-[#96939A] hover:text-[#F4F0EB] hover:bg-[#1B1B20]'
                }`}
              >
                {filter === 'all' ? `All (${contacts.length})` : filter}
              </button>
            ))}
          </div>
        </header>

        {/* Search Bar & Add Correspondent */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <div className="flex-1 flex items-center gap-3 bg-[#151518] border border-white/[0.1] rounded-xl px-4 py-2.5 focus-within:border-[#C51F3A]">
            <Search className="w-4 h-4 text-[#6B6870] shrink-0" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search correspondents by name or phone number..."
              className="bg-transparent border-none outline-none w-full font-sans text-sm text-[#F4F0EB] placeholder:text-[#6B6870]"
            />
            {search && (
              <button type="button" onClick={() => setSearch('')} className="font-mono text-xs text-[#96939A] hover:text-[#F4F0EB]">
                Clear
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={() => {
              setShowAddModal(true);
              setAddError(null);
            }}
            className="flex items-center justify-center gap-2 px-4 py-2.5 bg-[#C51F3A] hover:bg-[#D62845] text-[#F4F0EB] font-sans text-xs font-semibold rounded-xl shadow-[0_2px_14px_rgba(197,31,58,0.28)] transition shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Add Correspondent</span>
          </button>
        </div>

        {/* Contact Directory Table */}
        <div className="bg-[#151518] border border-white/[0.08] rounded-2xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-white/[0.08] bg-[#101013] flex items-center justify-between font-mono text-[10px] font-semibold text-[#96939A] uppercase tracking-[0.16em]">
            <span>Correspondent ({filteredContacts.length})</span>
            <div className="hidden sm:flex items-center gap-3 shrink-0">
              <span className="w-16 text-center">Selected</span>
              <span className="w-20 text-center">Auto-Reply</span>
              <span className="w-28 text-center">Mode</span>
              <span className="w-12 text-right">Config</span>
            </div>
          </div>

          {loading ? (
            <div className="p-12 text-center font-mono text-xs text-[#96939A]">
              Loading correspondents registry...
            </div>
          ) : fetchError ? (
            <div className="p-12 text-center space-y-3">
              <p className="text-[#F28B9C] text-sm font-medium">{fetchError}</p>
              <button
                type="button"
                onClick={() => loadContacts(1)}
                className="px-4 py-2 rounded-xl bg-[#C51F3A] hover:bg-[#D62845] text-[#F4F0EB] font-sans text-xs font-semibold transition"
              >
                Retry Sync
              </button>
            </div>
          ) : filteredContacts.length === 0 ? (
            <div className="p-12 text-center space-y-1.5">
              <p className="font-serif text-base text-[#F4F0EB]">No correspondents match your criteria</p>
              <p className="font-sans text-xs text-[#96939A]">Try clearing filters or add a new correspondent.</p>
            </div>
          ) : (
            <div className="divide-y divide-white/[0.06]">
              {filteredContacts.map((c) => {
                const initial = (c.display_name || 'U').replace(/[^a-zA-Z0-9]/g, '').slice(0, 2).toUpperCase() || 'CP';
                const isItemActive = selectedContact?.id === c.id;

                return (
                  <div
                    key={c.id}
                    onClick={() => selectContactForEditing(c, true)}
                    className={`px-5 py-4 hover:bg-[#1B1B20]/70 transition flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer ${
                      isItemActive && drawerOpen ? 'bg-[#1B1B20]' : ''
                    }`}
                  >
                    {/* Left: Avatar & Name */}
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-[#101013] border border-white/[0.1] text-[#F4F0EB] flex items-center justify-center font-mono text-xs font-bold shrink-0">
                        {initial}
                      </div>
                      <div className="min-w-0">
                        <h3 className="font-serif font-semibold text-sm text-[#F4F0EB] flex items-center gap-2 truncate">
                          <span>{c.display_name}</span>
                          {c.is_selected && <span className="w-1.5 h-1.5 rounded-full bg-[#C51F3A] shrink-0" />}
                        </h3>
                        <p className="font-mono text-[11px] text-[#96939A] truncate">
                          {c.phone_e164 || 'No phone recorded'}
                        </p>
                      </div>
                    </div>

                    {/* Right: Essential Controls */}
                    <div className="flex items-center gap-3 self-end sm:self-auto shrink-0" onClick={(e) => e.stopPropagation()}>
                      <div className="sm:w-16 flex justify-center">
                        <button
                          type="button"
                          onClick={(e) => handleToggleSelected(c, e)}
                          aria-label={`Toggle active selection for ${c.display_name}`}
                          className={`w-9 h-5 rounded-full transition-colors relative ${
                            c.is_selected ? 'bg-[#C51F3A]' : 'bg-[#2A2A32]'
                          }`}
                        >
                          <div
                            className={`w-3.5 h-3.5 rounded-full bg-[#F4F0EB] transition-transform absolute top-[3px] left-[3px] ${
                              c.is_selected ? 'translate-x-4' : 'translate-x-0'
                            }`}
                          />
                        </button>
                      </div>

                      <div className="sm:w-20 flex justify-center">
                        <button
                          type="button"
                          onClick={(e) => handleToggleAutoReply(c, e)}
                          aria-label={`Toggle auto-reply for ${c.display_name}`}
                          className={`w-9 h-5 rounded-full transition-colors relative ${
                            c.auto_reply_enabled ? 'bg-[#6E9A74]' : 'bg-[#2A2A32]'
                          }`}
                        >
                          <div
                            className={`w-3.5 h-3.5 rounded-full bg-[#F4F0EB] transition-transform absolute top-[3px] left-[3px] ${
                              c.auto_reply_enabled ? 'translate-x-4' : 'translate-x-0'
                            }`}
                          />
                        </button>
                      </div>

                      <div className="sm:w-28 flex justify-center">
                        <span
                          title={
                            c.reply_mode === 'automatic' && !c.phone_e164?.trim()
                              ? 'Phone number missing — add number to auto-send reliably'
                              : undefined
                          }
                          className={`font-mono text-[10px] font-semibold px-2.5 py-0.5 rounded-md border uppercase whitespace-nowrap ${
                            c.reply_mode === 'automatic'
                              ? c.phone_e164?.trim()
                                ? 'bg-[#1D261D] text-[#9BC49E] border-[#334434]'
                                : 'bg-[#C51F3A]/15 text-[#F28B9C] border-[#C51F3A]/35'
                              : c.reply_mode === 'disabled'
                              ? 'bg-[#C51F3A]/15 text-[#F28B9C] border-[#C51F3A]/35'
                              : 'bg-[#101013] text-[#96939A] border-white/[0.1]'
                          }`}
                        >
                          {c.reply_mode === 'automatic' && !c.phone_e164?.trim()
                            ? 'auto · no num'
                            : c.reply_mode || 'approval'}
                        </span>
                      </div>

                      <div className="sm:w-12 flex justify-end">
                        <button
                          type="button"
                          onClick={() => selectContactForEditing(c, true)}
                          className="p-1.5 rounded-lg bg-[#101013] hover:bg-[#24242A] text-[#96939A] hover:text-[#F4F0EB] border border-white/[0.08] transition"
                          title="Open Contact Settings"
                        >
                          <Settings2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Dedicated Contact Detail Drawer */}
      {drawerOpen && selectedContact && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/75 backdrop-blur-sm">
          <div className="w-full max-w-xl bg-[#151518] h-full shadow-2xl flex flex-col justify-between overflow-y-auto border-l border-white/[0.1]">
            {/* Drawer Header */}
            <div>
              <div className="p-6 border-b border-white/[0.08] flex items-center justify-between bg-[#101013]">
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-11 h-11 rounded-xl bg-[#C51F3A] text-[#F4F0EB] flex items-center justify-center font-mono text-sm font-bold shrink-0">
                    {(selectedContact.display_name || 'U').replace(/[^a-zA-Z0-9]/g, '').slice(0, 2).toUpperCase() || 'CP'}
                  </div>
                  <div className="min-w-0">
                    <span className="font-mono text-[10px] text-[#C51F3A] uppercase font-semibold tracking-[0.16em] block">
                      Correspondent Dossier
                    </span>
                    <h2 className="font-serif text-xl font-semibold text-[#F4F0EB] truncate">
                      {selectedContact.display_name}
                    </h2>
                    <p className="font-mono text-xs text-[#96939A]">
                      {selectedContact.phone_e164 || 'No phone recorded'}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  className="p-2 rounded-lg hover:bg-[#1B1B20] text-[#96939A] hover:text-[#F4F0EB] transition"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Sections Accordion */}
              <div className="p-6 space-y-4">
                {/* Section A: Basic */}
                <div className="border border-white/[0.08] rounded-2xl overflow-hidden bg-[#101013]">
                  <button
                    type="button"
                    onClick={() => toggleSection('basic')}
                    className="w-full px-4 py-3 bg-[#151518] flex items-center justify-between font-mono text-[11px] font-semibold text-[#F4F0EB] uppercase tracking-wider"
                  >
                    <span>Section A — Basic Information</span>
                    {openSections.basic ? <ChevronUp className="w-4 h-4 text-[#96939A]" /> : <ChevronDown className="w-4 h-4 text-[#96939A]" />}
                  </button>
                  {openSections.basic && (
                    <div className="p-4 space-y-3.5 text-xs">
                      <div>
                        <label className="font-mono text-[10px] uppercase font-semibold text-[#96939A] block mb-1.5">
                          Display Name
                        </label>
                        <input
                          type="text"
                          value={selectedContact.display_name || ''}
                          disabled
                          className="w-full p-2.5 bg-[#151518] border border-white/[0.06] rounded-xl font-serif text-sm text-[#96939A]"
                        />
                      </div>
                      <div>
                        <div className="flex items-center justify-between mb-1.5 gap-2">
                          <label className="font-mono text-[10px] uppercase font-semibold text-[#96939A]">
                            Country &amp; WhatsApp Number <span className="text-[#C51F3A]">*</span>
                          </label>
                          <span
                            className={`font-mono text-[9px] font-semibold px-2 py-0.5 rounded-md border uppercase ${
                              countryCode && phoneDigits.length === 10
                                ? 'bg-[#1D261D] text-[#9BC49E] border-[#334434]'
                                : 'bg-[#C51F3A]/15 text-[#F28B9C] border-[#C51F3A]/35'
                            }`}
                          >
                            {countryCode && phoneDigits.length === 10
                              ? 'Auto-Send Ready'
                              : '10 Digits Required'}
                          </span>
                        </div>

                        <div className="space-y-2">
                          <select
                            value={countryCode}
                            onChange={(e) => {
                              setCountryCode(e.target.value);
                              setPhoneWarning(null);
                            }}
                            required
                            className="w-full p-2.5 bg-[#151518] border border-white/[0.1] rounded-xl font-mono text-xs text-[#F4F0EB] focus:outline-none focus:border-[#C51F3A]"
                          >
                            <option value="">-- Select Country (Required) --</option>
                            {COUNTRY_OPTIONS.map((opt) => (
                              <option key={opt.code} value={opt.code}>
                                {opt.name} ({opt.code})
                              </option>
                            ))}
                          </select>

                          <div className="flex items-center gap-2">
                            <div className="px-3 py-2.5 bg-[#151518] border border-white/[0.1] rounded-xl font-mono text-xs font-semibold text-[#F4F0EB] min-w-[64px] text-center select-none">
                              {countryCode || '+--'}
                            </div>
                            <input
                              type="tel"
                              inputMode="numeric"
                              maxLength={10}
                              disabled={!countryCode}
                              value={phoneDigits}
                              onChange={(e) => {
                                const onlyDigits = e.target.value.replace(/\D/g, '').slice(0, 10);
                                setPhoneDigits(onlyDigits);
                                if (countryCode && onlyDigits.length === 10) setPhoneWarning(null);
                              }}
                              placeholder={countryCode ? '10-digit number (e.g. 9876543210)' : 'Select country first'}
                              className="flex-1 p-2.5 bg-[#151518] disabled:opacity-50 border border-white/[0.1] rounded-xl font-mono text-xs text-[#F4F0EB] placeholder-[#6B6870] focus:outline-none focus:border-[#C51F3A]"
                            />
                          </div>

                          <div className="flex items-center justify-between font-mono text-[10px] text-[#6B6870]">
                            <span>Format: {countryCode ? `${countryCode}${phoneDigits || 'XXXXXXXXXX'}` : 'Select country'}</span>
                            <span className={phoneDigits.length === 10 ? 'text-[#9BC49E] font-semibold' : ''}>
                              {phoneDigits.length}/10 digits
                            </span>
                          </div>
                        </div>

                        {phoneWarning && (
                          <p className="mt-2 font-mono text-[10px] text-[#F28B9C] bg-[#C51F3A]/15 border border-[#C51F3A]/35 rounded-lg px-2.5 py-1.5">
                            {phoneWarning}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center justify-between pt-2">
                        <div>
                          <p className="font-sans font-semibold text-sm text-[#F4F0EB]">Target Contact Selection</p>
                          <p className="font-sans text-xs text-[#96939A]">Include this contact in active processing targets</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setIsSelected(!isSelected)}
                          className={`w-10 h-6 rounded-full transition-colors relative ${
                            isSelected ? 'bg-[#C51F3A]' : 'bg-[#2A2A32]'
                          }`}
                        >
                          <div
                            className={`w-4 h-4 rounded-full bg-[#F4F0EB] transition-transform absolute top-[4px] left-[4px] ${
                              isSelected ? 'translate-x-4' : 'translate-x-0'
                            }`}
                          />
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Section B: Reply Behavior */}
                <div className="border border-white/[0.08] rounded-2xl overflow-hidden bg-[#101013]">
                  <button
                    type="button"
                    onClick={() => toggleSection('reply')}
                    className="w-full px-4 py-3 bg-[#151518] flex items-center justify-between font-mono text-[11px] font-semibold text-[#F4F0EB] uppercase tracking-wider"
                  >
                    <span>Section B — Reply Behavior</span>
                    {openSections.reply ? <ChevronUp className="w-4 h-4 text-[#96939A]" /> : <ChevronDown className="w-4 h-4 text-[#96939A]" />}
                  </button>
                  {openSections.reply && (
                    <div className="p-4 space-y-4 text-xs">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="font-sans font-semibold text-sm text-[#F4F0EB]">Auto-Reply Enabled</p>
                          <p className="font-sans text-xs text-[#96939A]">Authorize response generation for this sender</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setAutoReplyEnabled(!autoReplyEnabled)}
                          className={`w-10 h-6 rounded-full transition-colors relative ${
                            autoReplyEnabled ? 'bg-[#6E9A74]' : 'bg-[#2A2A32]'
                          }`}
                        >
                          <div
                            className={`w-4 h-4 rounded-full bg-[#F4F0EB] transition-transform absolute top-[4px] left-[4px] ${
                              autoReplyEnabled ? 'translate-x-4' : 'translate-x-0'
                            }`}
                          />
                        </button>
                      </div>

                      <div>
                        <label className="font-mono text-[10px] uppercase font-semibold text-[#96939A] block mb-1.5">
                          Reply Mode
                        </label>
                        <select
                          value={replyMode}
                          onChange={(e) => setReplyMode(e.target.value)}
                          className="w-full p-2.5 bg-[#151518] border border-white/[0.1] rounded-xl font-mono text-xs text-[#F4F0EB] focus:outline-none focus:border-[#C51F3A]"
                        >
                          <option value="automatic">Automatic (Auto-Submit Clean Reply)</option>
                          <option value="approval">Manual Approval (Stage in Reply Inbox)</option>
                          <option value="disabled">Disabled (Do not reply)</option>
                        </select>
                      </div>

                      <div>
                        <label className="font-mono text-[10px] uppercase font-semibold text-[#96939A] block mb-1.5">
                          Configured Dispatch Delay
                        </label>
                        <div className="flex gap-2">
                          {[1, 2, 3, 5].map((s) => (
                            <button
                              key={s}
                              type="button"
                              onClick={() => setReplyDelay(s)}
                              className={`flex-1 py-2 rounded-xl font-mono text-xs font-semibold border transition ${
                                replyDelay === s
                                  ? 'bg-[#C51F3A] text-[#F4F0EB] border-[#C51F3A]'
                                  : 'bg-[#151518] text-[#96939A] border-white/[0.1] hover:text-[#F4F0EB]'
                              }`}
                            >
                              {s}s
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Section C: Language and Style */}
                <div className="border border-white/[0.08] rounded-2xl overflow-hidden bg-[#101013]">
                  <button
                    type="button"
                    onClick={() => toggleSection('style')}
                    className="w-full px-4 py-3 bg-[#151518] flex items-center justify-between font-mono text-[11px] font-semibold text-[#F4F0EB] uppercase tracking-wider"
                  >
                    <span>Section C — Language &amp; Persona Style</span>
                    {openSections.style ? <ChevronUp className="w-4 h-4 text-[#96939A]" /> : <ChevronDown className="w-4 h-4 text-[#96939A]" />}
                  </button>
                  {openSections.style && (
                    <div className="p-4 space-y-4 text-xs">
                      <div>
                        <label className="font-mono text-[10px] uppercase font-semibold text-[#96939A] block mb-1.5">
                          Preferred Dialect / Language
                        </label>
                        <select
                          value={language}
                          onChange={(e) => setLanguage(e.target.value)}
                          className="w-full p-2.5 bg-[#151518] border border-white/[0.1] rounded-xl font-mono text-xs text-[#F4F0EB] focus:outline-none focus:border-[#C51F3A]"
                        >
                          <option value="Auto">Auto-Detect Incoming</option>
                          <option value="Tanglish">Tanglish (Tamil in Latin Script)</option>
                          <option value="English">Natural English</option>
                        </select>
                      </div>

                      <div>
                        <label className="font-mono text-[10px] uppercase font-semibold text-[#96939A] block mb-1.5">
                          Custom Instructions
                        </label>
                        <textarea
                          rows={3}
                          value={customInstructions}
                          onChange={(e) => setCustomInstructions(e.target.value)}
                          placeholder="e.g. Keep reply concise and warm."
                          className="w-full p-3 border border-white/[0.1] rounded-xl font-sans text-xs text-[#F4F0EB] bg-[#151518] placeholder-[#6B6870] focus:outline-none focus:border-[#C51F3A]"
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* Section D: Memory Directives */}
                <div className="border border-white/[0.08] rounded-2xl overflow-hidden bg-[#101013]">
                  <button
                    type="button"
                    onClick={() => toggleSection('memory')}
                    className="w-full px-4 py-3 bg-[#151518] flex items-center justify-between font-mono text-[11px] font-semibold text-[#F4F0EB] uppercase tracking-wider"
                  >
                    <span>Section D — Cognitive Memory ({memoryList.length})</span>
                    {openSections.memory ? <ChevronUp className="w-4 h-4 text-[#96939A]" /> : <ChevronDown className="w-4 h-4 text-[#96939A]" />}
                  </button>
                  {openSections.memory && (
                    <div className="p-4 space-y-3 text-xs">
                      {memoryList.length === 0 ? (
                        <p className="font-sans text-xs text-[#6B6870]">No custom facts recorded for this correspondent.</p>
                      ) : (
                        memoryList.map((m) => (
                          <div key={m.id} className="p-3 bg-[#151518] rounded-xl border border-white/[0.06] flex items-start justify-between gap-2">
                            <div>
                              <span className="font-mono text-[10px] font-semibold text-[#C51F3A] uppercase block">
                                {m.key}
                              </span>
                              <p className="font-sans text-xs text-[#F4F0EB] mt-0.5">{m.value}</p>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleDeleteMemory(m.id)}
                              className="text-[#96939A] hover:text-[#F28B9C] transition p-1"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))
                      )}

                      {isAddingMemory ? (
                        <div className="p-3 bg-[#151518] border border-white/[0.1] rounded-xl space-y-2.5">
                          <input
                            type="text"
                            placeholder="Key (e.g. Relationship, Role)"
                            value={newKey}
                            onChange={(e) => setNewKey(e.target.value)}
                            className="w-full p-2 border border-white/[0.1] rounded-lg font-mono text-xs bg-[#101013] text-[#F4F0EB] placeholder-[#6B6870] focus:outline-none focus:border-[#C51F3A]"
                          />
                          <input
                            type="text"
                            placeholder="Fact / Memory Value"
                            value={newVal}
                            onChange={(e) => setNewVal(e.target.value)}
                            className="w-full p-2 border border-white/[0.1] rounded-lg font-sans text-xs bg-[#101013] text-[#F4F0EB] placeholder-[#6B6870] focus:outline-none focus:border-[#C51F3A]"
                          />
                          <div className="flex gap-2 justify-end">
                            <button
                              type="button"
                              onClick={() => setIsAddingMemory(false)}
                              className="px-3 py-1.5 font-mono text-[10px] rounded-lg border border-white/[0.1] text-[#96939A] hover:text-[#F4F0EB]"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              onClick={handleAddMemory}
                              className="px-3 py-1.5 font-mono text-[10px] font-semibold rounded-lg bg-[#C51F3A] text-[#F4F0EB]"
                            >
                              Save Fact
                            </button>
                          </div>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setIsAddingMemory(true)}
                          className="w-full py-2.5 border border-dashed border-white/[0.14] rounded-xl font-mono text-[11px] font-semibold text-[#96939A] hover:text-[#F4F0EB] hover:border-white/[0.3] flex items-center justify-center gap-1.5 transition"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Add Memory Directive</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {/* Section E: Safety & Eligibility */}
                <div className="border border-white/[0.08] rounded-2xl overflow-hidden bg-[#101013]">
                  <button
                    type="button"
                    onClick={() => toggleSection('safety')}
                    className="w-full px-4 py-3 bg-[#151518] flex items-center justify-between font-mono text-[11px] font-semibold text-[#F4F0EB] uppercase tracking-wider"
                  >
                    <span>Section E — Safety &amp; Eligibility</span>
                    {openSections.safety ? <ChevronUp className="w-4 h-4 text-[#96939A]" /> : <ChevronDown className="w-4 h-4 text-[#96939A]" />}
                  </button>
                  {openSections.safety && (
                    <div className="p-4 space-y-3 text-xs">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="font-sans font-semibold text-sm text-[#F4F0EB]">Account Safety Status</p>
                          <p className="font-sans text-xs text-[#96939A]">Active guardrail compliance status</p>
                        </div>
                        <span className="font-mono text-[10px] font-semibold px-2.5 py-0.5 rounded-md bg-[#1D261D] text-[#9BC49E] border border-[#334434] uppercase">
                          {safetyStatus}
                        </span>
                      </div>
                      <div className="p-3 bg-[#151518] rounded-xl border border-white/[0.06] text-[#96939A] text-[11px] space-y-1">
                        <p className="text-[#9BC49E]">✓ Financial credentials, CVV &amp; OTP disclosure blocked</p>
                        <p className="text-[#9BC49E]">✓ Rate limiting &amp; duplicate burst cooldown enforced</p>
                        <p className="text-[#9BC49E]">✓ 1-to-1 conversation policy verified</p>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Drawer Footer Actions */}
            <div className="p-6 border-t border-white/[0.08] bg-[#101013] flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="px-4 py-2.5 rounded-xl border border-white/[0.1] font-sans text-xs font-semibold text-[#96939A] hover:text-[#F4F0EB] hover:bg-[#1B1B20] transition"
              >
                Close
              </button>

              <button
                type="button"
                onClick={handleSaveDrawer}
                disabled={saving}
                className="px-6 py-2.5 rounded-xl bg-[#C51F3A] hover:bg-[#D62845] text-[#F4F0EB] font-sans text-xs font-semibold flex items-center gap-2 shadow-[0_2px_14px_rgba(197,31,58,0.28)] transition disabled:opacity-50"
              >
                {saveSuccess ? (
                  <>
                    <Check className="w-4 h-4" />
                    <span>Saved Successfully</span>
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4" />
                    <span>{saving ? 'Saving...' : 'Save Settings'}</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Correspondent Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-[#151518] border border-white/[0.1] rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden">
            <div className="p-6 border-b border-white/[0.08] flex items-center justify-between bg-[#101013]">
              <div>
                <span className="font-mono text-[10px] text-[#C51F3A] font-semibold uppercase tracking-[0.16em]">
                  New Correspondent Entry
                </span>
                <h3 className="font-serif text-xl font-semibold text-[#F4F0EB] mt-0.5">
                  Add Correspondent
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="w-8 h-8 rounded-lg hover:bg-[#1B1B20] flex items-center justify-center text-[#96939A] hover:text-[#F4F0EB] transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAddContact} className="p-6 space-y-4">
              {addError && (
                <div className="p-3 rounded-xl bg-[#C51F3A]/15 border border-[#C51F3A]/35 text-[#F28B9C] font-mono text-xs">
                  {addError}
                </div>
              )}
              {addSuccess && (
                <div className="p-3 rounded-xl bg-[#1D261D] border border-[#334434] text-[#9BC49E] font-mono text-xs flex items-center gap-2">
                  <Check className="w-4 h-4" />
                  <span>Correspondent added successfully!</span>
                </div>
              )}

              <div className="space-y-1.5">
                <label className="font-mono text-[10px] font-semibold text-[#96939A] uppercase tracking-wider">
                  Contact Name <span className="text-[#C51F3A]">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={newContactName}
                  onChange={(e) => setNewContactName(e.target.value)}
                  placeholder="e.g. Parveen or Afiza"
                  className="w-full px-4 py-2.5 rounded-xl border border-white/[0.1] bg-[#101013] text-[#F4F0EB] placeholder-[#6B6870] font-sans text-sm focus:outline-none focus:border-[#C51F3A]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="font-mono text-[10px] font-semibold text-[#96939A] uppercase tracking-wider">
                  Telephone (E.164 with Country Code)
                </label>
                <input
                  type="text"
                  value={newContactPhone}
                  onChange={(e) => setNewContactPhone(e.target.value)}
                  placeholder="e.g. +919790171303"
                  className="w-full px-4 py-2.5 rounded-xl border border-white/[0.1] bg-[#101013] text-[#F4F0EB] placeholder-[#6B6870] font-mono text-sm focus:outline-none focus:border-[#C51F3A]"
                />
                <p className="text-[11px] text-[#6B6870] font-sans">
                  Include leading &lsquo;+&rsquo; and country code (e.g. +91 for India).
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-1">
                <div className="p-3 bg-[#101013] rounded-xl border border-white/[0.06] space-y-1">
                  <span className="font-mono text-[10px] font-semibold uppercase text-[#96939A] block">
                    Monitoring
                  </span>
                  <label className="flex items-center gap-2 cursor-pointer pt-1">
                    <input
                      type="checkbox"
                      checked={newContactSelected}
                      onChange={(e) => setNewContactSelected(e.target.checked)}
                      className="w-4 h-4 accent-[#C51F3A] rounded"
                    />
                    <span className="font-sans text-xs font-medium text-[#F4F0EB]">
                      Active Contact
                    </span>
                  </label>
                </div>

                <div className="p-3 bg-[#101013] rounded-xl border border-white/[0.06] space-y-1">
                  <span className="font-mono text-[10px] font-semibold uppercase text-[#96939A] block">
                    Auto-Reply Permission
                  </span>
                  <label className="flex items-center gap-2 cursor-pointer pt-1">
                    <input
                      type="checkbox"
                      checked={newContactAutoReply}
                      onChange={(e) => setNewContactAutoReply(e.target.checked)}
                      className="w-4 h-4 accent-[#C51F3A] rounded"
                    />
                    <span className="font-sans text-xs font-medium text-[#F4F0EB]">
                      Enable Auto-Reply
                    </span>
                  </label>
                </div>
              </div>

              <div className="space-y-1.5 pt-1">
                <label className="font-mono text-[10px] font-semibold text-[#96939A] uppercase tracking-wider">
                  Reply Mode
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setNewContactMode('automatic')}
                    className={`py-2 px-3 rounded-xl font-mono text-xs font-semibold uppercase border transition ${
                      newContactMode === 'automatic'
                        ? 'bg-[#C51F3A] text-[#F4F0EB] border-[#C51F3A]'
                        : 'bg-[#101013] text-[#96939A] border-white/[0.1] hover:text-[#F4F0EB]'
                    }`}
                  >
                    Automatic
                  </button>
                  <button
                    type="button"
                    onClick={() => setNewContactMode('approval')}
                    className={`py-2 px-3 rounded-xl font-mono text-xs font-semibold uppercase border transition ${
                      newContactMode === 'approval'
                        ? 'bg-[#C51F3A] text-[#F4F0EB] border-[#C51F3A]'
                        : 'bg-[#101013] text-[#96939A] border-white/[0.1] hover:text-[#F4F0EB]'
                    }`}
                  >
                    Hold for Approval
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="font-mono text-[10px] font-semibold text-[#96939A] uppercase tracking-wider">
                  Preferred Response Language
                </label>
                <select
                  value={newContactLanguage}
                  onChange={(e) => setNewContactLanguage(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-white/[0.1] bg-[#101013] text-[#F4F0EB] font-sans text-sm focus:outline-none focus:border-[#C51F3A]"
                >
                  <option value="Auto">Auto (Context Match)</option>
                  <option value="Tamil">Tamil (தமிழ்)</option>
                  <option value="Tanglish">Tanglish (Tamil in English Script)</option>
                  <option value="English">English</option>
                </select>
              </div>

              <div className="pt-4 border-t border-white/[0.08] flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2.5 rounded-xl border border-white/[0.1] font-sans text-xs font-semibold text-[#96939A] hover:text-[#F4F0EB] hover:bg-[#1B1B20] transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={addLoading}
                  className="px-6 py-2.5 rounded-xl bg-[#C51F3A] hover:bg-[#D62845] text-[#F4F0EB] font-sans text-xs font-semibold flex items-center gap-2 shadow-[0_2px_14px_rgba(197,31,58,0.28)] transition disabled:opacity-50"
                >
                  <Plus className="w-4 h-4" />
                  <span>{addLoading ? 'Adding...' : 'Create Correspondent'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
