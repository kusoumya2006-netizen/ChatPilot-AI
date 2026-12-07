import React, { useState, useEffect } from 'react';
import { Search, Plus, Users, ShieldAlert, Lock, Trash2, AtSign, Check, X, ShieldCheck, Radio } from 'lucide-react';
import { api } from '../lib/api';

interface GroupData {
  id: string;
  group_name: string;
  whatsapp_jid?: string;
  is_selected: boolean;
  auto_reply_enabled: boolean;
  reply_mode: 'approval' | 'automatic';
  trigger_mode: 'mention_only' | 'all_messages';
  members_count?: number;
  created_at?: string;
}

export const GroupsView: React.FC = () => {
  const [groups, setGroups] = useState<GroupData[]>([]);
  const [search, setSearch] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [saving, setSaving] = useState(false);

  // Form State
  const [formName, setFormName] = useState('');
  const [formJid, setFormJid] = useState('');
  const [formTriggerMode, setFormTriggerMode] = useState<'mention_only' | 'all_messages'>('mention_only');
  const [formReplyMode, setFormReplyMode] = useState<'approval' | 'automatic'>('approval');
  const [formIsSelected, setFormIsSelected] = useState(true);
  const [formAutoReply, setFormAutoReply] = useState(false);

  useEffect(() => {
    loadGroups();
  }, []);

  const loadGroups = async () => {
    try {
      setLoading(true);
      const data = await api.getGroups();
      if (Array.isArray(data)) {
        setGroups(data);
      } else {
        setGroups([]);
      }
    } catch (e: any) {
      console.error('Failed to load groups:', e);
    } finally {
      setLoading(false);
    }
  };

  const handleToggleSelect = async (group: GroupData) => {
    const updated = !group.is_selected;
    setGroups(groups.map(g => g.id === group.id ? { ...g, is_selected: updated } : g));
    try {
      await api.updateGroup(group.id, { is_selected: updated });
    } catch (err: any) {
      console.error('Failed to update group selection:', err);
      loadGroups();
    }
  };

  const handleToggleTriggerMode = async (group: GroupData) => {
    const nextMode: 'mention_only' | 'all_messages' = 
      group.trigger_mode === 'mention_only' ? 'all_messages' : 'mention_only';
    setGroups(groups.map(g => g.id === group.id ? { ...g, trigger_mode: nextMode } : g));
    try {
      await api.updateGroup(group.id, { trigger_mode: nextMode });
    } catch (err: any) {
      console.error('Failed to update trigger mode:', err);
      loadGroups();
    }
  };

  const handleToggleAutoReply = async (group: GroupData) => {
    const nextAuto = !group.auto_reply_enabled;
    const nextReplyMode: 'approval' | 'automatic' = nextAuto ? 'automatic' : 'approval';
    setGroups(groups.map(g => g.id === group.id ? { ...g, auto_reply_enabled: nextAuto, reply_mode: nextReplyMode } : g));
    try {
      await api.updateGroup(group.id, { 
        auto_reply_enabled: nextAuto,
        reply_mode: nextReplyMode
      });
    } catch (err: any) {
      console.error('Failed to update auto reply:', err);
      loadGroups();
    }
  };

  const handleDeleteGroup = async (group: GroupData) => {
    if (!window.confirm(`Delete WhatsApp group "${group.group_name}" from monitoring?`)) return;
    try {
      await api.deleteGroup(group.id);
      setGroups(groups.filter(g => g.id !== group.id));
    } catch (err: any) {
      console.error('Failed to delete group:', err);
      alert(`Error deleting group: ${err.message}`);
    }
  };

  const handleAddGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim()) return;
    setSaving(true);
    setErrorMsg('');

    try {
      const payload = {
        group_name: formName.trim(),
        whatsapp_jid: formJid.trim() || undefined,
        trigger_mode: formTriggerMode,
        reply_mode: formReplyMode,
        is_selected: formIsSelected,
        auto_reply_enabled: formAutoReply
      };

      const created = await api.createGroup(payload);
      setGroups([created, ...groups.filter(g => g.id !== created.id)]);
      // Reset form
      setFormName('');
      setFormJid('');
      setFormTriggerMode('mention_only');
      setFormReplyMode('approval');
      setFormIsSelected(true);
      setFormAutoReply(false);
      setIsModalOpen(false);
    } catch (err: any) {
      console.error('Failed to create group:', err);
      setErrorMsg(err.message || 'Failed to create group. Check constraints.');
    } finally {
      setSaving(false);
    }
  };

  const filteredGroups = groups.filter(g =>
    (g.group_name || '').toLowerCase().includes(search.toLowerCase()) ||
    (g.whatsapp_jid || '').toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="min-h-full w-full bg-[#0B0B0D] text-[#F4F0EB] p-4 sm:p-6 lg:p-8 font-sans">
      <div className="max-w-[1360px] mx-auto space-y-6">
        {/* Editorial Header */}
        <header className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-5 border-b border-white/[0.08]">
          <div className="space-y-1.5 min-w-0">
            <div className="flex items-center gap-2 font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-[#96939A]">
              <span>Group Channels</span>
              <span className="text-[#6B6870]">·</span>
              <span>WhatsApp Governance</span>
            </div>
            <h1 className="font-serif text-2xl sm:text-3xl font-semibold tracking-[-0.02em] text-[#F4F0EB] leading-[1.12]">
              WhatsApp Groups
            </h1>
            <p className="font-sans text-sm text-[#96939A] max-w-2xl leading-relaxed">
              Manage monitored group chats, mention trigger policies, and automatic response containment.
            </p>
          </div>

          {/* Telemetry Stat Pill */}
          <div className="flex items-center gap-4 bg-[#151518] px-4 py-2.5 rounded-2xl border border-white/[0.08] self-start lg:self-auto">
            <div className="flex flex-col pr-4 border-r border-white/[0.08]">
              <span className="font-mono text-[9px] text-[#96939A] uppercase tracking-wider">Total Groups</span>
              <span className="font-mono text-sm text-[#F4F0EB] font-semibold">{groups.length}</span>
            </div>
            <div className="flex flex-col pr-4 border-r border-white/[0.08]">
              <span className="font-mono text-[9px] text-[#96939A] uppercase tracking-wider">Monitored</span>
              <span className="font-mono text-sm text-[#F28B9C] font-semibold">
                {groups.filter((g) => g.is_selected).length}
              </span>
            </div>
            <div className="flex flex-col">
              <span className="font-mono text-[9px] text-[#96939A] uppercase tracking-wider">Auto-Active</span>
              <span className="font-mono text-sm text-[#9BC49E] font-semibold">
                {groups.filter((g) => g.auto_reply_enabled).length}
              </span>
            </div>
          </div>
        </header>

        {/* Policy Banner */}
        <div className="rounded-2xl bg-[#151518] border border-white/[0.08] p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-[#C51F3A]/15 border border-[#C51F3A]/35 text-[#F28B9C] flex items-center justify-center shrink-0">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div>
              <h4 className="font-serif font-semibold text-sm text-[#F4F0EB]">
                Group Trigger &amp; Containment Control
              </h4>
              <p className="font-sans text-xs text-[#96939A] mt-0.5 leading-relaxed">
                Set groups to <strong className="text-[#F4F0EB]">Mention Only</strong> (@thoufikur) to prevent unwanted triggers, or <strong className="text-[#F4F0EB]">All Messages</strong> to monitor every exchange. Replies stay in ratification unless set to Automatic.
              </p>
            </div>
          </div>
          <div className="px-3 py-1 bg-[#1D261D] border border-[#334434] rounded-lg text-[#9BC49E] font-mono text-[10px] font-semibold uppercase tracking-wider shrink-0">
            Protection On
          </div>
        </div>

        {/* Controls Bar */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#6B6870]" />
            <input
              type="text"
              placeholder="Search groups by name or JID..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 bg-[#151518] border border-white/[0.1] rounded-xl font-sans text-xs text-[#F4F0EB] placeholder-[#6B6870] focus:outline-none focus:border-[#C51F3A]"
            />
          </div>

          <button
            type="button"
            onClick={() => {
              setErrorMsg('');
              setIsModalOpen(true);
            }}
            className="px-4 py-2.5 bg-[#C51F3A] hover:bg-[#D62845] text-[#F4F0EB] rounded-xl font-sans text-xs font-semibold flex items-center justify-center gap-2 transition shadow-[0_2px_14px_rgba(197,31,58,0.28)] cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add WhatsApp Group</span>
          </button>
        </div>

        {/* Group Cards Grid */}
        {loading ? (
          <div className="p-12 text-center text-[#96939A] font-mono text-xs">Loading groups...</div>
        ) : filteredGroups.length === 0 ? (
          <div className="p-12 text-center bg-[#151518] rounded-2xl border border-dashed border-white/[0.12] space-y-2">
            <Users className="w-7 h-7 text-[#6B6870] mx-auto" />
            <p className="font-serif text-base font-medium text-[#F4F0EB]">No WhatsApp groups enrolled yet</p>
            <p className="font-sans text-xs text-[#96939A]">Click &ldquo;Add WhatsApp Group&rdquo; above to enroll your first group chat.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredGroups.map((g) => (
              <div
                key={g.id}
                className="p-5 bg-[#151518] rounded-2xl border border-white/[0.08] space-y-4 hover:border-white/[0.16] transition relative"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-[#101013] border border-white/[0.08] flex items-center justify-center shrink-0">
                      <Users className="w-4 h-4 text-[#C51F3A]" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-serif font-semibold text-base text-[#F4F0EB] truncate">{g.group_name}</h3>
                      <span className="font-mono text-[11px] text-[#6B6870] block truncate">
                        {g.whatsapp_jid || 'group@g.us'}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <span
                      className={`px-2 py-0.5 rounded-md font-mono text-[9px] font-semibold uppercase border ${
                        g.reply_mode === 'automatic'
                          ? 'bg-[#1D261D] text-[#9BC49E] border-[#334434]'
                          : 'bg-[#101013] text-[#96939A] border-white/[0.08]'
                      }`}
                    >
                      {g.reply_mode}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleDeleteGroup(g)}
                      title="Delete Group"
                      className="p-1.5 text-[#6B6870] hover:text-[#F28B9C] rounded-lg hover:bg-[#C51F3A]/15 transition cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Group Controls */}
                <div className="space-y-3.5 pt-3 border-t border-white/[0.06]">
                  {/* Monitor Toggle */}
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <span className="text-[#F4F0EB] font-sans text-xs font-medium block">Monitor Group</span>
                      <span className="font-mono text-[10px] text-[#6B6870]">Catch incoming notifications</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleToggleSelect(g)}
                      aria-label={`Toggle monitoring for ${g.group_name}`}
                      className={`w-10 h-5 rounded-full transition-colors relative cursor-pointer ${
                        g.is_selected ? 'bg-[#C51F3A]' : 'bg-[#2A2A32]'
                      }`}
                    >
                      <span
                        className={`block w-3.5 h-3.5 rounded-full bg-[#F4F0EB] transform transition-transform ${
                          g.is_selected ? 'translate-x-5' : 'translate-x-1'
                        }`}
                      />
                    </button>
                  </div>

                  {/* Trigger Mode Toggle */}
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <span className="text-[#F4F0EB] font-sans text-xs font-medium block">
                        {g.trigger_mode === 'mention_only' ? 'Mention Only' : 'All Messages'}
                      </span>
                      <span className="font-mono text-[10px] text-[#6B6870]">
                        {g.trigger_mode === 'mention_only' ? 'Triggers only on @thoufikur' : 'Triggers on every message'}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleToggleTriggerMode(g)}
                      className={`px-2.5 py-1 rounded-lg text-[10px] font-mono font-semibold uppercase transition cursor-pointer border ${
                        g.trigger_mode === 'mention_only'
                          ? 'bg-[#101013] text-[#F4F0EB] border-white/[0.1] hover:bg-[#1B1B20]'
                          : 'bg-[#C51F3A]/20 text-[#F28B9C] border-[#C51F3A]/40 hover:bg-[#C51F3A]/30'
                      }`}
                    >
                      {g.trigger_mode === 'mention_only' ? '@ Mention' : 'All Msgs'}
                    </button>
                  </div>

                  {/* Auto Reply Toggle */}
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <span className="text-[#F4F0EB] font-sans text-xs font-medium block">Auto-Reply Dispatch</span>
                      <span className="font-mono text-[10px] text-[#6B6870]">
                        {g.auto_reply_enabled ? 'Autonomous reply permitted' : 'Requires operator ratification'}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleToggleAutoReply(g)}
                      aria-label={`Toggle auto-reply for ${g.group_name}`}
                      className={`w-10 h-5 rounded-full transition-colors relative cursor-pointer ${
                        g.auto_reply_enabled ? 'bg-[#6E9A74]' : 'bg-[#2A2A32]'
                      }`}
                    >
                      <span
                        className={`block w-3.5 h-3.5 rounded-full bg-[#F4F0EB] transform transition-transform ${
                          g.auto_reply_enabled ? 'translate-x-5' : 'translate-x-1'
                        }`}
                      />
                    </button>
                  </div>
                </div>

                {/* Status Footer */}
                <div className="px-3 py-2 rounded-xl bg-[#101013] border border-white/[0.06] flex items-center justify-between text-[10px] font-mono text-[#96939A]">
                  <div className="flex items-center gap-1.5">
                    {g.auto_reply_enabled ? (
                      <Radio className="w-3.5 h-3.5 text-[#9BC49E]" />
                    ) : (
                      <Lock className="w-3.5 h-3.5 text-[#C51F3A]" />
                    )}
                    <span>{g.auto_reply_enabled ? 'Auto Active' : 'Approval Only'}</span>
                  </div>
                  <span className={`font-semibold ${g.is_selected ? 'text-[#9BC49E]' : 'text-[#6B6870]'}`}>
                    {g.is_selected ? 'ACTIVE' : 'MUTED'}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Modal to add group */}
        {isModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
            <div className="w-full max-w-md bg-[#151518] rounded-2xl border border-white/[0.1] shadow-2xl p-6 space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-white/[0.08]">
                <h3 className="font-serif font-semibold text-lg text-[#F4F0EB]">Enroll WhatsApp Group</h3>
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="text-[#96939A] hover:text-[#F4F0EB] cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {errorMsg && (
                <div className="p-3 rounded-xl bg-[#C51F3A]/15 border border-[#C51F3A]/35 text-[#F28B9C] font-mono text-xs">
                  {errorMsg}
                </div>
              )}

              <form onSubmit={handleAddGroup} className="space-y-4">
                <div>
                  <label className="block font-mono text-[10px] font-semibold uppercase tracking-wider text-[#96939A] mb-1.5">
                    Group Name / Title *
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Engineering Sync"
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    className="w-full p-2.5 bg-[#101013] border border-white/[0.1] rounded-xl font-sans text-sm text-[#F4F0EB] placeholder-[#6B6870] focus:outline-none focus:border-[#C51F3A]"
                    required
                  />
                </div>

                <div>
                  <label className="block font-mono text-[10px] font-semibold uppercase tracking-wider text-[#96939A] mb-1.5">
                    WhatsApp JID / Identifier (Optional)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. 120363028123456789@g.us"
                    value={formJid}
                    onChange={(e) => setFormJid(e.target.value)}
                    className="w-full p-2.5 bg-[#101013] border border-white/[0.1] rounded-xl font-mono text-xs text-[#F4F0EB] placeholder-[#6B6870] focus:outline-none focus:border-[#C51F3A]"
                  />
                  <span className="font-mono text-[10px] text-[#6B6870] mt-1 block">
                    Leave blank to auto-generate from group name.
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-mono text-[10px] font-semibold uppercase tracking-wider text-[#96939A] mb-1.5">
                      Trigger Mode
                    </label>
                    <select
                      value={formTriggerMode}
                      onChange={(e) => setFormTriggerMode(e.target.value as any)}
                      className="w-full p-2.5 bg-[#101013] border border-white/[0.1] rounded-xl font-mono text-xs text-[#F4F0EB] focus:outline-none focus:border-[#C51F3A]"
                    >
                      <option value="mention_only">Mention Only (@)</option>
                      <option value="all_messages">All Messages</option>
                    </select>
                  </div>

                  <div>
                    <label className="block font-mono text-[10px] font-semibold uppercase tracking-wider text-[#96939A] mb-1.5">
                      Reply Mode
                    </label>
                    <select
                      value={formReplyMode}
                      onChange={(e) => setFormReplyMode(e.target.value as any)}
                      className="w-full p-2.5 bg-[#101013] border border-white/[0.1] rounded-xl font-mono text-xs text-[#F4F0EB] focus:outline-none focus:border-[#C51F3A]"
                    >
                      <option value="approval">Approval (Draft)</option>
                      <option value="automatic">Automatic (Auto-Send)</option>
                    </select>
                  </div>
                </div>

                <label className="flex items-center justify-between p-3 bg-[#101013] border border-white/[0.06] rounded-xl cursor-pointer">
                  <span className="font-sans text-xs text-[#F4F0EB]">Monitor this group immediately</span>
                  <input
                    type="checkbox"
                    checked={formIsSelected}
                    onChange={(e) => setFormIsSelected(e.target.checked)}
                    className="w-4 h-4 rounded accent-[#C51F3A]"
                  />
                </label>

                <div className="flex justify-end gap-2 pt-3 border-t border-white/[0.08]">
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="px-4 py-2 font-sans text-xs text-[#96939A] hover:text-[#F4F0EB] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-4 py-2 bg-[#C51F3A] hover:bg-[#D62845] text-[#F4F0EB] rounded-xl font-sans text-xs font-semibold transition disabled:opacity-50 cursor-pointer"
                  >
                    {saving ? 'Saving...' : 'Save Group'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default GroupsView;
