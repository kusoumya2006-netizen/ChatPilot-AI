import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Sidebar } from './components/Sidebar';
import { OverviewView } from './views/OverviewView';
import { CommitmentRadarView } from './views/CommitmentRadarView';
import { ActionTrackerView } from './views/ActionTrackerView';
import { AssistantChatView } from './views/AssistantChatView';
import { DatasetAuditView } from './views/DatasetAuditView';
import { ChatsView } from './views/ChatsView';
import { GroupsView } from './views/GroupsView';
import { AiProvidersView } from './views/AiProvidersView';
import { ReplyInboxView } from './views/ReplyInboxView';
import { ActivityView } from './views/ActivityView';
import { SettingsView } from './views/SettingsView';
import { AuthView } from './views/AuthView';
import { SplashScreen } from './components/SplashScreen';
import { ImporterModal } from './components/ImporterModal';
import { SecretIndicator } from './components/SecretIndicator';
import { BrandMark } from './components/ui/BrandMark';
import { ActionsProvider, useActionsContext } from './context/ActionsContext';
import { getConversationDisplayName } from './lib/actionUtils';
import { api } from './lib/api';
import { supabase, getDeviceIdentifier } from './lib/supabase';
import { initDeepLinkListener } from './lib/authBrowser';
import {
  AlertTriangle,
  Bell,
  CheckSquare,
  Compass,
  Home,
  Inbox,
  Menu,
  Plus,
  Search,
  Settings,
  X,
} from 'lucide-react';

interface AuthenticatedShellProps {
  user: any;
  pendingCount: number;
  checkPending: () => void;
  onLogout: () => void;
}

const AuthenticatedShell: React.FC<AuthenticatedShellProps> = ({
  user,
  pendingCount,
  checkPending,
  onLogout,
}) => {
  const [currentTab, setCurrentTab] = useState('overview');
  const [openScannerSignal, setOpenScannerSignal] = useState(false);
  const [focusedActionId, setFocusedActionId] = useState<string | null>(null);
  const [assistantInitialPrompt, setAssistantInitialPrompt] = useState<string>('');
  const [isImporterOpen, setIsImporterOpen] = useState(false);
  const [isMobileDrawerOpen, setIsMobileDrawerOpen] = useState(false);

  // Global search & attention popover
  const [globalQuery, setGlobalQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [bellOpen, setBellOpen] = useState(false);
  const searchBoxRef = useRef<HTMLDivElement>(null);
  const bellBoxRef = useRef<HTMLDivElement>(null);

  const { actions, conversations, counts } = useActionsContext();

  const urgentActionsCount = counts.overdue + counts.today;
  const totalAttentionCount = urgentActionsCount + pendingCount;

  const displayName = user?.name || user?.email?.split('@')[0] || 'Operator';
  const initials =
    displayName
      .split(/\s+/)
      .map((p: string) => p[0])
      .join('')
      .slice(0, 2)
      .toUpperCase() || 'CP';

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setSearchFocused(false);
      }
      if (bellBoxRef.current && !bellBoxRef.current.contains(e.target as Node)) {
        setBellOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSearchFocused(false);
        setBellOpen(false);
        setIsMobileDrawerOpen(false);
      }
    };
    document.addEventListener('mousedown', onClickOutside);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onClickOutside);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  const searchResults = useMemo(() => {
    const q = globalQuery.trim().toLowerCase();
    if (!q) return { actions: [], conversations: [] };
    return {
      actions: actions
        .filter((a) =>
          [a.title, a.evidence.contactName, a.evidence.sourceMessage?.body]
            .filter(Boolean)
            .join(' ')
            .toLowerCase()
            .includes(q)
        )
        .slice(0, 5),
      conversations: conversations
        .filter((c) => getConversationDisplayName(c).toLowerCase().includes(q))
        .slice(0, 4),
    };
  }, [globalQuery, actions, conversations]);

  const navigateTo = (
    tab: string,
    options?: { openScanner?: boolean; actionId?: string; prompt?: string }
  ) => {
    setCurrentTab(tab);
    setOpenScannerSignal(Boolean(options?.openScanner));
    setFocusedActionId(options?.actionId || null);
    setAssistantInitialPrompt(options?.prompt || '');
    setSearchFocused(false);
    setBellOpen(false);
  };

  const renderContent = () => {
    switch (currentTab) {
      case 'overview':
        return <OverviewView onNavigate={navigateTo} />;
      case 'commitment-radar':
        return (
          <CommitmentRadarView
            initialActionId={focusedActionId}
            onOpenTracker={(openScanner) =>
              navigateTo('action-tracker', { openScanner: Boolean(openScanner) })
            }
          />
        );
      case 'action-tracker':
        return (
          <ActionTrackerView
            openScannerInitially={openScannerSignal}
            initialActionId={focusedActionId}
            onOpenRadar={() => navigateTo('commitment-radar')}
          />
        );
      case 'assistant':
        return <AssistantChatView initialPrompt={assistantInitialPrompt} />;
      case 'reply-inbox':
        return <ReplyInboxView onUpdated={checkPending} />;
      case 'chats':
      case 'memory':
        return <ChatsView />;
      case 'groups':
        return <GroupsView />;
      case 'ai-providers':
        return <AiProvidersView />;
      case 'activity':
        return <ActivityView />;
      case 'dataset-audit':
        return <DatasetAuditView />;
      case 'settings':
        return <SettingsView onLogout={onLogout} />;
      default:
        return <OverviewView onNavigate={navigateTo} />;
    }
  };

  return (
    <div className="flex flex-col md:flex-row h-screen bg-[#0B0B0D] text-[#F4F0EB] overflow-hidden font-sans">
      {/* Mobile Top Bar */}
      <header className="md:hidden flex items-center justify-between px-4 pt-[max(env(safe-area-inset-top,0px),1rem)] pb-3 bg-[#101013]/95 backdrop-blur-md border-b border-white/[0.08] shrink-0 z-30">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setIsMobileDrawerOpen(true)}
            className="p-2 rounded-xl border border-white/[0.09] bg-[#151518] text-[#F4F0EB] hover:bg-[#1B1B20] transition"
            aria-label="Open Navigation"
          >
            <Menu className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => navigateTo('overview')}
            className="flex items-center gap-2 text-left"
          >
            <BrandMark size="sm" />
            <div>
              <span className="font-sans text-sm font-bold tracking-tight text-[#F4F0EB] block leading-none">
                ChatPilot AI
              </span>
              <span className="inline-flex items-center gap-1 mt-0.5 font-mono text-[9px] text-[#96939A]">
                <span className="w-1.5 h-1.5 rounded-full bg-[#6E9A74]" />
                Online
              </span>
            </div>
          </button>
        </div>

        <div className="flex items-center gap-2">
          <SecretIndicator compact={true} />
          <button
            type="button"
            onClick={() =>
              navigateTo(urgentActionsCount > 0 ? 'commitment-radar' : 'reply-inbox')
            }
            aria-label="Open attention items"
            className="relative p-2 rounded-xl border border-white/[0.09] bg-[#151518] text-[#F4F0EB] hover:bg-[#1B1B20] transition"
          >
            <Bell className="w-4 h-4" />
            {totalAttentionCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#C51F3A] text-[#F4F0EB] font-mono text-[9px] font-bold flex items-center justify-center">
                {totalAttentionCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => navigateTo('settings')}
            title={`${displayName} · Settings`}
            className="w-8 h-8 rounded-full bg-[#1B1B20] border border-white/[0.12] text-[#F4F0EB] flex items-center justify-center font-mono text-[11px] font-bold"
          >
            {initials}
          </button>
        </div>
      </header>

      {/* Desktop Sidebar & Mobile Drawer */}
      <Sidebar
        currentTab={currentTab}
        onSelectTab={(tab) => navigateTo(tab)}
        pendingCount={pendingCount}
        urgentActionsCount={urgentActionsCount}
        openActionsCount={counts.open}
        user={user}
        onOpenImporter={() => setIsImporterOpen(true)}
        isOpenMobile={isMobileDrawerOpen}
        onCloseMobile={() => setIsMobileDrawerOpen(false)}
        onLogout={onLogout}
      />

      {/* Right Workspace Column */}
      <div className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden">
        {/* Desktop Top Utility Bar */}
        <header className="hidden md:flex items-center justify-between px-6 lg:px-8 h-14 bg-[#0B0B0D]/95 backdrop-blur-sm border-b border-white/[0.07] shrink-0 z-20">
          {/* Search Input + Quick Results */}
          <div ref={searchBoxRef} className="relative w-full max-w-md">
            <div className="flex items-center gap-2.5 px-3.5 py-2 rounded-xl bg-[#151518] border border-white/[0.08] focus-within:bg-[#18181C] focus-within:border-[#C51F3A]/50 transition">
              <Search className="w-3.5 h-3.5 text-[#6B6870] shrink-0" />
              <input
                type="text"
                value={globalQuery}
                onFocus={() => setSearchFocused(true)}
                onChange={(e) => {
                  setGlobalQuery(e.target.value);
                  setSearchFocused(true);
                }}
                placeholder="Search conversations, actions..."
                className="w-full bg-transparent text-xs text-[#F4F0EB] placeholder:text-[#6B6870] border-none outline-none focus:ring-0"
              />
              {globalQuery && (
                <button
                  type="button"
                  onClick={() => setGlobalQuery('')}
                  aria-label="Clear global search"
                  className="text-[#96939A] hover:text-[#F4F0EB]"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {searchFocused && globalQuery.trim() !== '' && (
              <div className="absolute left-0 right-0 mt-2 bg-[#151518] border border-white/[0.1] rounded-2xl shadow-2xl overflow-hidden z-40">
                {searchResults.actions.length === 0 &&
                searchResults.conversations.length === 0 ? (
                  <div className="p-4 text-xs text-[#96939A] text-center">
                    No matching actions or conversations found.
                  </div>
                ) : (
                  <div className="divide-y divide-white/[0.06] max-h-80 overflow-y-auto">
                    {searchResults.actions.length > 0 && (
                      <div className="p-2">
                        <div className="px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#6B6870]">
                          Actions
                        </div>
                        {searchResults.actions.map((act) => (
                          <button
                            key={act.id}
                            type="button"
                            onClick={() => {
                              setGlobalQuery('');
                              navigateTo('commitment-radar', { actionId: act.id });
                            }}
                            className="w-full text-left px-2.5 py-2 rounded-xl hover:bg-[#1B1B20] transition flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-[#F4F0EB] truncate">
                                {act.title}
                              </p>
                              <p className="text-[11px] text-[#96939A] truncate">
                                {act.evidence.contactName}
                              </p>
                            </div>
                            <span className="font-mono text-[10px] text-[#F28B9B] shrink-0">
                              {act.status}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}

                    {searchResults.conversations.length > 0 && (
                      <div className="p-2">
                        <div className="px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#6B6870]">
                          Conversations
                        </div>
                        {searchResults.conversations.map((conv) => (
                          <button
                            key={conv.id}
                            type="button"
                            onClick={() => {
                              setGlobalQuery('');
                              navigateTo('action-tracker', { openScanner: true });
                            }}
                            className="w-full text-left px-2.5 py-2 rounded-xl hover:bg-[#1B1B20] transition text-xs font-medium text-[#F4F0EB]"
                          >
                            {getConversationDisplayName(conv)}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Right: Attention Center + User Profile */}
          <div className="flex items-center gap-3">
            <div ref={bellBoxRef} className="relative">
              <button
                type="button"
                onClick={() => setBellOpen((v) => !v)}
                aria-label="Notifications and attention center"
                className="relative p-2 rounded-xl border border-white/[0.08] bg-[#151518] hover:bg-[#1B1B20] text-[#F4F0EB] transition"
              >
                <Bell className="w-4 h-4" />
                {totalAttentionCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#C51F3A] text-[#F4F0EB] font-mono text-[9px] font-bold flex items-center justify-center">
                    {totalAttentionCount}
                  </span>
                )}
              </button>

              {bellOpen && (
                <div className="absolute right-0 mt-2 w-80 bg-[#151518] border border-white/[0.1] rounded-2xl shadow-2xl p-4 space-y-3 z-40">
                  <div className="flex items-center justify-between pb-2 border-b border-white/[0.07]">
                    <span className="font-sans text-xs font-semibold text-[#F4F0EB]">
                      Attention Summary
                    </span>
                    <span className="font-mono text-[10px] text-[#96939A]">
                      Live Status
                    </span>
                  </div>

                  <div className="space-y-2">
                    <button
                      type="button"
                      onClick={() => navigateTo('commitment-radar')}
                      className="w-full p-2.5 rounded-xl bg-[#101013] hover:bg-[#1B1B20] border border-white/[0.06] transition flex items-center justify-between text-left"
                    >
                      <span className="inline-flex items-center gap-2 text-xs font-medium text-[#F4F0EB]">
                        <AlertTriangle className="w-3.5 h-3.5 text-[#C51F3A]" />
                        <span>Overdue & Due Today</span>
                      </span>
                      <span className="font-mono text-xs font-bold text-[#F28B9B]">
                        {urgentActionsCount}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => navigateTo('reply-inbox')}
                      className="w-full p-2.5 rounded-xl bg-[#101013] hover:bg-[#1B1B20] border border-white/[0.06] transition flex items-center justify-between text-left"
                    >
                      <span className="inline-flex items-center gap-2 text-xs font-medium text-[#F4F0EB]">
                        <Inbox className="w-3.5 h-3.5 text-[#96939A]" />
                        <span>Held Reply Drafts</span>
                      </span>
                      <span className="font-mono text-xs font-bold text-[#F4F0EB]">
                        {pendingCount}
                      </span>
                    </button>
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => navigateTo('settings')}
              className="flex items-center gap-2 pl-1.5 pr-3 py-1 rounded-full border border-white/[0.08] bg-[#151518] hover:bg-[#1B1B20] transition"
            >
              <span className="w-6 h-6 rounded-full bg-[#24242A] border border-white/[0.1] text-[#F4F0EB] flex items-center justify-center font-mono text-[10px] font-bold">
                {initials}
              </span>
              <span className="text-xs font-medium text-[#F4F0EB] max-w-[120px] truncate">
                {displayName}
              </span>
            </button>
          </div>
        </header>

        {/* Scrollable Workspace Content */}
        <main
          className={`flex-1 min-h-0 bg-[#0B0B0D] relative ${
            currentTab === 'assistant'
              ? 'overflow-hidden pb-[62px] md:pb-0'
              : 'overflow-y-auto pb-20 md:pb-0'
          }`}
        >
          {renderContent()}
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile Bottom Navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-[#101013]/95 backdrop-blur-md border-t border-white/[0.08] px-2 pt-1.5 pb-[max(env(safe-area-inset-bottom,0px),0.5rem)] flex items-center justify-around"
      >
        <button
          type="button"
          onClick={() => navigateTo('overview')}
          className={`flex flex-col items-center gap-0.5 px-3 py-1 rounded-xl text-[10px] font-semibold transition ${
            currentTab === 'overview' ? 'text-[#C51F3A]' : 'text-[#96939A]'
          }`}
        >
          <Home className="w-4 h-4" />
          <span>Home</span>
        </button>

        <button
          type="button"
          onClick={() => navigateTo('action-tracker')}
          className={`flex flex-col items-center gap-0.5 px-3 py-1 rounded-xl text-[10px] font-semibold transition ${
            currentTab === 'action-tracker' ? 'text-[#C51F3A]' : 'text-[#96939A]'
          }`}
        >
          <CheckSquare className="w-4 h-4" />
          <span>Actions</span>
        </button>

        <button
          type="button"
          onClick={() => navigateTo('action-tracker', { openScanner: true })}
          aria-label="Analyze Conversation"
          className="w-10 h-10 -mt-3 rounded-full bg-[#C51F3A] hover:bg-[#D62845] text-[#F4F0EB] flex items-center justify-center shadow-[0_4px_16px_rgba(197,31,58,0.38)] transition"
        >
          <Plus className="w-5 h-5" />
        </button>

        <button
          type="button"
          onClick={() => navigateTo('commitment-radar')}
          className={`relative flex flex-col items-center gap-0.5 px-3 py-1 rounded-xl text-[10px] font-semibold transition ${
            currentTab === 'commitment-radar' ? 'text-[#C51F3A]' : 'text-[#96939A]'
          }`}
        >
          <Compass className="w-4 h-4" />
          <span>Radar</span>
          {urgentActionsCount > 0 && (
            <span className="absolute top-0.5 right-1.5 w-2 h-2 rounded-full bg-[#C51F3A]" />
          )}
        </button>

        <button
          type="button"
          onClick={() => navigateTo('settings')}
          className={`flex flex-col items-center gap-0.5 px-3 py-1 rounded-xl text-[10px] font-semibold transition ${
            currentTab === 'settings' ? 'text-[#C51F3A]' : 'text-[#96939A]'
          }`}
        >
          <Settings className="w-4 h-4" />
          <span>Settings</span>
        </button>
      </nav>

      <ImporterModal
        isOpen={isImporterOpen}
        onClose={() => setIsImporterOpen(false)}
        onSuccess={() => checkPending()}
      />
    </div>
  );
};

export function App() {
  const [showSplash, setShowSplash] = useState(true);
  const [user, setUser] = useState<any>(() => {
    try {
      const stored = localStorage.getItem('chatpilot_user');
      const token = localStorage.getItem('chatpilot_access_token');
      return stored && token ? JSON.parse(stored) : null;
    } catch {
      return null;
    }
  });
  const [revocationMessage, setRevocationMessage] = useState<string | null>(null);
  const [pendingCount, setPendingCount] = useState(0);

  // Handle single-device revocation event from api.ts and native deep link callbacks
  useEffect(() => {
    const cleanupDeepLink = initDeepLinkListener((authedUser) => {
      setUser(authedUser);
      setRevocationMessage(null);
    });

    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session?.user) {
        const u = {
          id: session.user.id,
          email: session.user.email,
          name:
            session.user.user_metadata?.full_name ||
            session.user.user_metadata?.name ||
            session.user.email?.split('@')[0],
        };
        localStorage.setItem('chatpilot_access_token', session.access_token);
        localStorage.setItem('chatpilot_user', JSON.stringify(u));
        setUser(u);
      }
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (session?.user && (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED')) {
        const u = {
          id: session.user.id,
          email: session.user.email,
          name:
            session.user.user_metadata?.full_name ||
            session.user.user_metadata?.name ||
            session.user.email?.split('@')[0],
        };
        localStorage.setItem('chatpilot_access_token', session.access_token);
        localStorage.setItem('chatpilot_user', JSON.stringify(u));
        setUser(u);
      }
    });

    const handleRevoked = (e: any) => {
      localStorage.removeItem('chatpilot_access_token');
      localStorage.removeItem('chatpilot_user');
      setUser(null);
      setRevocationMessage(
        e.detail?.message ||
          'Your account was signed in on another device. Please log in again to continue.'
      );
    };

    window.addEventListener('chatpilot:session_revoked', handleRevoked);
    return () => {
      subscription.unsubscribe();
      window.removeEventListener('chatpilot:session_revoked', handleRevoked);
      cleanupDeepLink();
    };
  }, []);

  // Periodic heartbeat session validator (every 30 seconds)
  useEffect(() => {
    if (!user) return;

    const validateActiveSession = async () => {
      try {
        const dev = getDeviceIdentifier();
        const res = await api.validateSession({
          device_identifier: dev.id,
          user_id: user?.id,
        });
        if (res && res.active === false) {
          localStorage.removeItem('chatpilot_access_token');
          localStorage.removeItem('chatpilot_user');
          setUser(null);
          setRevocationMessage(
            'Your account was signed in on another device. Please log in again to continue.'
          );
        }
      } catch {
        // 401 handled by api.ts event
      }
    };

    const interval = setInterval(validateActiveSession, 30000);
    return () => clearInterval(interval);
  }, [user]);

  const checkPending = async () => {
    try {
      const data = await api.getReplies('pending');
      if (Array.isArray(data)) {
        setPendingCount(data.length);
      }
    } catch {
      // keep fallback
    }
  };

  useEffect(() => {
    if (user) {
      checkPending();
      const interval = setInterval(checkPending, 8000);
      return () => clearInterval(interval);
    }
  }, [user]);

  const handleAuthenticated = (authedUser: any) => {
    setUser(authedUser);
    setRevocationMessage(null);
  };

  const handleLogout = async () => {
    try {
      const dev = getDeviceIdentifier();
      await api.logout({ device_identifier: dev.id });
    } catch {
      // ignore
    }
    localStorage.removeItem('chatpilot_access_token');
    localStorage.removeItem('chatpilot_user');
    setUser(null);
  };

  if (showSplash) {
    return <SplashScreen onComplete={() => setShowSplash(false)} />;
  }

  if (!user) {
    return (
      <AuthView
        onAuthenticated={handleAuthenticated}
        initialRevocationMessage={revocationMessage}
      />
    );
  }

  return (
    <ActionsProvider>
      <AuthenticatedShell
        user={user}
        pendingCount={pendingCount}
        checkPending={checkPending}
        onLogout={handleLogout}
      />
    </ActionsProvider>
  );
}

export default App;
