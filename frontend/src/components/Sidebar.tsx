import React from 'react';
import { SecretIndicator } from './SecretIndicator';
import { BrandMark } from './ui/BrandMark';
import {
  Bot,
  CheckSquare,
  Clock,
  Compass,
  Database,
  Inbox,
  LayoutDashboard,
  LogOut,
  Radio,
  Settings,
  Sliders,
  UploadCloud,
  Users,
  X,
} from 'lucide-react';

interface SidebarProps {
  currentTab: string;
  onSelectTab: (tab: string) => void;
  pendingCount: number;
  urgentActionsCount?: number;
  openActionsCount?: number;
  user?: { name?: string; email?: string } | null;
  onOpenImporter: () => void;
  isOpenMobile?: boolean;
  onCloseMobile?: () => void;
  onLogout?: () => void;
}

interface NavItem {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: number;
  badgeTone?: 'crimson' | 'neutral';
  tag?: string;
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentTab,
  onSelectTab,
  pendingCount,
  urgentActionsCount = 0,
  openActionsCount = 0,
  user,
  onOpenImporter,
  isOpenMobile = false,
  onCloseMobile,
  onLogout,
}) => {
  const sections: Array<{ title: string; items: NavItem[] }> = [
    {
      title: 'Workspace',
      items: [
        { id: 'overview', label: 'Dashboard', icon: LayoutDashboard },
        { id: 'assistant', label: 'Ask ChatPilot', icon: Bot, tag: 'AI' },
        {
          id: 'reply-inbox',
          label: 'Reply Inbox',
          icon: Inbox,
          badge: pendingCount > 0 ? pendingCount : undefined,
          badgeTone: 'crimson',
        },
        {
          id: 'action-tracker',
          label: 'Actions',
          icon: CheckSquare,
          badge: openActionsCount > 0 ? openActionsCount : undefined,
          badgeTone: 'neutral',
        },
        {
          id: 'commitment-radar',
          label: 'Commitment Radar',
          icon: Compass,
          badge: urgentActionsCount > 0 ? urgentActionsCount : undefined,
          badgeTone: 'crimson',
        },
      ],
    },
    {
      title: 'Channels & Ledger',
      items: [
        { id: 'chats', label: 'Contacts & Ledger', icon: Users },
        { id: 'groups', label: 'WhatsApp Groups', icon: Radio },
      ],
    },
    {
      title: 'System & Audit',
      items: [
        { id: 'ai-providers', label: 'AI Providers', icon: Sliders },
        { id: 'activity', label: 'Activity Logs', icon: Clock },
        { id: 'dataset-audit', label: 'Dataset Audit', icon: Database },
        { id: 'settings', label: 'Settings', icon: Settings },
      ],
    },
  ];

  const handleNavClick = (id: string) => {
    onSelectTab(id);
    if (onCloseMobile) {
      onCloseMobile();
    }
  };

  const storedUser = (() => {
    if (user) return user;
    try {
      const u = localStorage.getItem('chatpilot_user');
      return u ? JSON.parse(u) : null;
    } catch {
      return null;
    }
  })();

  const displayName =
    storedUser?.name || storedUser?.email?.split('@')[0] || 'Operator';
  const initials =
    displayName
      .split(/\s+/)
      .map((p: string) => p[0])
      .join('')
      .slice(0, 2)
      .toUpperCase() || 'CP';

  const sidebarBody = (
    <div className="flex flex-col justify-between h-full w-full bg-[#101013] border-r border-white/[0.07] text-[#F4F0EB] font-sans">
      <div className="flex flex-col flex-1 min-h-0">
        {/* Brand Header */}
        <div className="px-4 h-14 border-b border-white/[0.07] flex items-center justify-between shrink-0">
          <button
            type="button"
            onClick={() => handleNavClick('overview')}
            className="flex items-center gap-2.5 text-left group"
          >
            <BrandMark size="md" />
            <div>
              <div className="font-sans text-[15px] font-bold tracking-tight text-[#F4F0EB] leading-none">
                ChatPilot AI
              </div>
              <div className="font-mono text-[9px] text-[#96939A] uppercase tracking-[0.14em] mt-1">
                Action Workspace
              </div>
            </div>
          </button>

          {onCloseMobile && (
            <button
              type="button"
              onClick={onCloseMobile}
              className="md:hidden p-1.5 rounded-lg text-[#96939A] hover:text-[#F4F0EB] hover:bg-white/[0.06] transition"
              aria-label="Close Navigation"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Grouped Navigation */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5" aria-label="Main Navigation">
          {sections.map((section) => (
            <div key={section.title} className="space-y-1">
              <div className="px-3 pb-1 font-mono text-[9.5px] font-semibold uppercase tracking-[0.16em] text-[#6B6870]">
                {section.title}
              </div>
              <div className="space-y-0.5">
                {section.items.map((item) => {
                  const Icon = item.icon;
                  const isActive = currentTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleNavClick(item.id)}
                      aria-current={isActive ? 'page' : undefined}
                      className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-[13px] transition-all duration-150 border ${
                        isActive
                          ? 'bg-gradient-to-r from-[#8E162B] to-[#56111D] text-[#F4F0EB] border-[#C51F3A]/40 font-semibold shadow-[0_2px_12px_rgba(197,31,58,0.22)]'
                          : 'border-transparent text-[#96939A] hover:bg-[#151518] hover:text-[#F4F0EB] font-medium'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <Icon
                          className={`w-4 h-4 shrink-0 transition-colors ${
                            isActive ? 'text-[#F4F0EB]' : 'text-[#6B6870]'
                          }`}
                        />
                        <span className="truncate">{item.label}</span>
                      </span>

                      <span className="flex items-center gap-1.5 shrink-0 ml-2">
                        {item.badge !== undefined && (
                          <span
                            className={`px-1.5 py-0.5 font-mono text-[10px] font-semibold rounded-full leading-none ${
                              isActive
                                ? 'bg-black/30 text-[#F4F0EB] border border-white/15'
                                : item.badgeTone === 'crimson'
                                ? 'bg-[#2C1319] text-[#F28B9B] border border-[#611E2A]'
                                : 'bg-[#1B1B20] text-[#96939A] border border-white/[0.08]'
                            }`}
                          >
                            {item.badge}
                          </span>
                        )}
                        {item.tag && (
                          <span
                            className={`px-1.5 py-0.5 font-mono text-[9px] font-bold rounded leading-none ${
                              isActive
                                ? 'bg-white/15 text-[#F4F0EB]'
                                : 'bg-[#2C1319] text-[#F28B9B] border border-[#611E2A]'
                            }`}
                          >
                            {item.tag}
                          </span>
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* Secondary Action: Import Corpus */}
        <div className="p-3 border-t border-white/[0.07]">
          <button
            type="button"
            onClick={() => {
              onOpenImporter();
              if (onCloseMobile) onCloseMobile();
            }}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium rounded-xl bg-[#151518] hover:bg-[#1B1B20] text-[#F4F0EB] border border-white/[0.09] hover:border-white/[0.16] transition"
          >
            <UploadCloud className="w-3.5 h-3.5 text-[#96939A]" />
            <span>Import Corpus (.TXT)</span>
          </button>
        </div>
      </div>

      {/* Profile Footer with Sign Out */}
      <div className="p-3 border-t border-white/[0.07] bg-[#0B0B0D]/80 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-full bg-[#1B1B20] border border-white/[0.1] text-[#F4F0EB] flex items-center justify-center font-mono text-[11px] font-bold shrink-0">
            {initials}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-[#F4F0EB] truncate leading-tight">
              {displayName}
            </p>
            <div className="flex items-center gap-1.5 mt-0.5">
              <span className="w-1.5 h-1.5 rounded-full bg-[#6E9A74]" />
              <span className="font-mono text-[10px] text-[#96939A]">Online</span>
              <SecretIndicator compact={true} className="ml-0.5" />
            </div>
          </div>
        </div>

        {onLogout && (
          <button
            type="button"
            onClick={onLogout}
            title="Sign Out"
            aria-label="Sign Out"
            className="p-1.5 rounded-lg text-[#96939A] hover:text-[#F28B9B] hover:bg-[#2C1319] transition"
          >
            <LogOut className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Persistent Sidebar */}
      <aside className="hidden md:flex w-[248px] h-screen shrink-0 sticky top-0">
        {sidebarBody}
      </aside>

      {/* Mobile Slide-out Drawer */}
      {isOpenMobile && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div
            className="fixed inset-0 bg-black/75 backdrop-blur-[2px] transition-opacity"
            onClick={onCloseMobile}
          />
          <div className="relative w-[280px] max-w-[85vw] h-full shadow-2xl z-10">
            {sidebarBody}
          </div>
        </div>
      )}
    </>
  );
};
