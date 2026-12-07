import React, { useState, useEffect, useRef } from 'react';
import { 
  Bot, 
  Send, 
  Sparkles, 
  Paperclip, 
  Plus, 
  Trash2, 
  Clock, 
  User, 
  AlertCircle, 
  CheckCircle2, 
  ChevronRight, 
  RefreshCw, 
  Copy, 
  Check, 
  PanelLeftClose, 
  PanelLeftOpen, 
  Search, 
  MessageSquare,
  ArrowUp,
  X,
  Sliders,
  ChevronDown,
  FileText,
  Image as ImageIcon,
  FolderGit2,
  Mail,
  Calendar,
  Database,
  GitBranch,
  Boxes,
  RotateCcw,
  Square,
  LayoutGrid,
  Mic
} from 'lucide-react';
import { API_BASE, api } from '../lib/api';

interface AttachedFile {
  id: string;
  name: string;
  type: string;
  size: number;
  content: string;
}

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  attachments?: AttachedFile[];
  metadata?: {
    provider?: string;
    model?: string;
    latency_ms?: number;
  };
  created_at: string;
}

interface Session {
  id: string;
  title: string;
  created_at: string;
  updated_at: string;
}

interface Connector {
  id: string;
  name: string;
  category: string;
  status: string;
  enabled?: boolean;
  account: string;
  permissions: string[];
  tools: Array<{ name: string; description: string; type: string }>;
  last_sync?: string;
}

interface AssistantChatViewProps {
  initialPrompt?: string;
}

export const AssistantChatView: React.FC<AssistantChatViewProps> = ({ initialPrompt = '' }) => {
  const [sessions, setSessions] = useState<Session[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputText, setInputText] = useState(initialPrompt);
  const [loading, setLoading] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true
  );
  const [searchSession, setSearchSession] = useState('');
  
  // Model & contact context
  const [selectedModel, setSelectedModel] = useState('Groq: Qwen 3.8-27b');
  const [selectedContact, setSelectedContact] = useState<string>('Parveen');
  const [showAttachMenu, setShowAttachMenu] = useState(false);
  const [showModelMenu, setShowModelMenu] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Voice recording state
  const [isRecording, setIsRecording] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  const AVAILABLE_MODELS = [
    { label: 'Groq: Qwen 3.8-27b', provider: 'groq', model: 'qwen/qwen3.8-27b', speed: 'Fast (0.8s)', badge: 'Default' },
    { label: 'Gemini: Flash Lite Latest', provider: 'gemini', model: 'gemini-flash-lite-latest', speed: '1.2s', badge: 'Multimodal' },
    { label: 'OpenRouter: DeepSeek Chat', provider: 'openrouter', model: 'deepseek/deepseek-chat', speed: '1.8s', badge: 'Deep Reasoning' },
    { label: 'OpenRouter: Llama 3.3 70B', provider: 'openrouter', model: 'meta-llama/llama-3.3-70b-instruct', speed: 'Ultra Fast', badge: 'Flagship' },
  ];

  const loadActiveModel = async () => {
    try {
      const active = await api.getActiveModel();
      if (active && active.provider_name) {
        const found = AVAILABLE_MODELS.find(m => m.provider === active.provider_name && m.model === active.model_name);
        if (found) setSelectedModel(found.label);
      }
    } catch {}
  };

  const handleSelectModel = async (m: typeof AVAILABLE_MODELS[0]) => {
    setSelectedModel(m.label);
    setShowModelMenu(false);
    try {
      await api.setActiveModel({ provider_name: m.provider, model_name: m.model });
    } catch (e) {
      console.error('Failed to set active model:', e);
    }
  };

  const toggleVoiceRecording = async () => {
    if (isRecording) {
      mediaRecorderRef.current?.stop();
      setIsRecording(false);
    } else {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const recorder = new MediaRecorder(stream);
        audioChunksRef.current = [];
        recorder.ondataavailable = (e) => {
          if (e.data.size > 0) audioChunksRef.current.push(e.data);
        };
        recorder.onstop = async () => {
          const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/wav' });
          const reader = new FileReader();
          reader.readAsDataURL(audioBlob);
          reader.onloadend = async () => {
            const base64Audio = (reader.result as string).split(',')[1];
            try {
              const res = await api.transcribeAudio({ audio_base64: base64Audio });
              if (res.text) {
                setInputText((prev) => (prev ? `${prev} ${res.text}` : res.text));
              }
            } catch (err) {
              console.error('Transcription failed:', err);
            }
          };
          stream.getTracks().forEach((track) => track.stop());
        };
        recorder.start();
        mediaRecorderRef.current = recorder;
        setIsRecording(true);
      } catch (err) {
        console.warn('Microphone access note:', err);
        alert('Microphone access is required for voice input.');
      }
    }
  };

  // Attachments state
  const [attachments, setAttachments] = useState<AttachedFile[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Claude-Style Connector Popover & Modal States
  const [showPlusMenu, setShowPlusMenu] = useState(false);
  const [showPluginsFlyout, setShowPluginsFlyout] = useState(false);
  const [pluginSearchText, setPluginSearchText] = useState('');
  const [showConnectorsModal, setShowConnectorsModal] = useState(false);
  const [connectors, setConnectors] = useState<Connector[]>([]);
  const [activeConnectorDetail, setActiveConnectorDetail] = useState<Connector | null>(null);
  const [filterCategory, setFilterCategory] = useState<'all' | 'connected' | 'not_connected' | 'attention'>('all');
  const [directorySearch, setDirectorySearch] = useState('');

  // Add MCP Server modal state
  const [showAddMcpModal, setShowAddMcpModal] = useState(false);
  const [newMcpName, setNewMcpName] = useState('');
  const [newMcpTransport, setNewMcpTransport] = useState<'stdio' | 'sse' | 'http'>('stdio');
  const [newMcpCommand, setNewMcpCommand] = useState('');
  const [testingConnectorId, setTestingConnectorId] = useState<string | null>(null);
  const [testResult, setTestResult] = useState<any | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Morning thoughts';
    if (hour < 18) return 'Afternoon thoughts';
    return 'Evening thoughts';
  };

  useEffect(() => {
    loadSessions();
    loadConnectors();
    loadActiveModel();
  }, []);

  useEffect(() => {
    if (activeSessionId) {
      loadMessages(activeSessionId);
    }
  }, [activeSessionId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const loadSessions = async () => {
    try {
      const res = await fetch(`${API_BASE}/assistant/sessions`);
      const data = await res.json();
      if (Array.isArray(data) && data.length > 0) {
        setSessions(data);
        setActiveSessionId(data[0].id);
      } else {
        createNewSession();
      }
    } catch {
      createNewSession();
    }
  };

  const loadConnectors = async () => {
    try {
      const res = await fetch(`${API_BASE}/connectors`);
      const data = await res.json();
      if (Array.isArray(data)) {
        setConnectors(data);
      }
    } catch (e) {
      console.error('Failed to load connectors', e);
    }
  };

  const handleToggleConnector = async (id: string, currentEnabled?: boolean) => {
    try {
      await fetch(`${API_BASE}/connectors/${id}/toggle`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enabled: !currentEnabled })
      });
      setConnectors(prev => prev.map(c => c.id === id ? { ...c, enabled: !currentEnabled } : c));
    } catch {
      setConnectors(prev => prev.map(c => c.id === id ? { ...c, enabled: !currentEnabled } : c));
    }
  };

  const handleTestConnector = async (id: string) => {
    setTestingConnectorId(id);
    setTestResult(null);
    try {
      const res = await fetch(`${API_BASE}/connectors/${id}/test`, { method: 'POST' });
      const data = await res.json();
      setTestResult(data);
    } catch (e: any) {
      setTestResult({ success: false, error: e.message });
    } finally {
      setTestingConnectorId(null);
    }
  };

  const handleAddMcpServer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMcpName || !newMcpCommand) return;
    try {
      const res = await fetch(`${API_BASE}/connectors/mcp/add`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newMcpName,
          transport: newMcpTransport,
          command_or_url: newMcpCommand,
          environment_variables: {}
        })
      });
      const data = await res.json();
      if (data.server) {
        setConnectors(prev => [...prev, data.server]);
      }
      setShowAddMcpModal(false);
      setNewMcpName('');
      setNewMcpCommand('');
    } catch (e) {
      console.error(e);
    }
  };

  const createNewSession = async () => {
    try {
      const res = await fetch(`${API_BASE}/assistant/sessions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: 'New chat' })
      });
      const newSession = await res.json();
      setSessions(prev => [newSession, ...prev]);
      setActiveSessionId(newSession.id);
      setMessages([]);
    } catch {
      const localId = 'session-' + Date.now();
      const localSession = {
        id: localId,
        title: 'New chat',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      };
      setSessions(prev => [localSession, ...prev]);
      setActiveSessionId(localId);
      setMessages([]);
    }
  };

  const loadMessages = async (sessionId: string) => {
    try {
      const res = await fetch(`${API_BASE}/assistant/sessions/${sessionId}/messages`);
      const data = await res.json();
      if (Array.isArray(data)) {
        setMessages(data);
      }
    } catch {
      setMessages([]);
    }
  };

  const handleDeleteSession = async (sessionId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await fetch(`${API_BASE}/assistant/sessions/${sessionId}`, { method: 'DELETE' });
      const nextSessions = sessions.filter(s => s.id !== sessionId);
      setSessions(nextSessions);
      if (activeSessionId === sessionId) {
        if (nextSessions.length > 0) {
          setActiveSessionId(nextSessions[0].id);
        } else {
          createNewSession();
        }
      }
    } catch {
      // ignore
    }
  };

  // Handle File Input Selection
  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;

    Array.from(files).forEach((file) => {
      const reader = new FileReader();
      const isText = file.type.includes('text') || file.name.endsWith('.txt') || file.name.endsWith('.md') || file.name.endsWith('.csv');

      if (isText) {
        reader.onload = (ev) => {
          setAttachments(prev => [...prev, {
            id: 'file-' + Date.now() + Math.random(),
            name: file.name,
            type: file.type || 'text/plain',
            size: file.size,
            content: (ev.target?.result as string) || ''
          }]);
        };
        reader.readAsText(file);
      } else {
        reader.onload = (ev) => {
          setAttachments(prev => [...prev, {
            id: 'file-' + Date.now() + Math.random(),
            name: file.name,
            type: file.type || 'application/octet-stream',
            size: file.size,
            content: (ev.target?.result as string) || ''
          }]);
        };
        reader.readAsDataURL(file);
      }
    });

    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleRemoveAttachment = (id: string) => {
    setAttachments(prev => prev.filter(a => a.id !== id));
  };

  const handleSendMessage = async (textToSend?: string) => {
    const text = (textToSend || inputText).trim();
    if ((!text && attachments.length === 0) || loading) return;

    const currentAttachments = [...attachments];
    setInputText('');
    setAttachments([]);
    setShowModelMenu(false);
    setShowAttachMenu(false);

    const userMsg: Message = {
      id: 'usr-' + Date.now(),
      role: 'user',
      content: text || (currentAttachments.length > 0 ? `Attached ${currentAttachments.map(a => a.name).join(', ')}` : ''),
      attachments: currentAttachments,
      created_at: new Date().toISOString()
    };
    setMessages(prev => [...prev, userMsg]);
    setLoading(true);

    try {
      let currentId = activeSessionId;
      if (!currentId) {
        const newSessionRes = await fetch(`${API_BASE}/assistant/sessions`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ title: text.slice(0, 30) || 'Attachment Inquest' })
        });
        const newSession = await newSessionRes.json();
        currentId = newSession.id;
        setActiveSessionId(currentId);
        setSessions(prev => [newSession, ...prev]);
      }

      const res = await fetch(`${API_BASE}/assistant/sessions/${currentId}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: text,
          attachments: currentAttachments,
          provider: selectedModel.toLowerCase().includes('gemini') ? 'gemini' : selectedModel.toLowerCase().includes('openrouter') ? 'openrouter' : 'groq',
          model: selectedModel.toLowerCase().includes('gemini') ? 'gemini-flash-lite-latest' : selectedModel.toLowerCase().includes('openrouter') ? 'deepseek/deepseek-chat' : 'qwen/qwen3.8-27b',
          contact_filter: selectedContact
        })
      });

      const data = await res.json();
      if (data.assistant_message) {
        setMessages(prev => [...prev, data.assistant_message]);
      } else {
        setMessages(prev => [
          ...prev,
          {
            id: 'asst-' + Date.now(),
            role: 'assistant',
            content: data.reply || data.content || "I have received your message.",
            metadata: {
              provider: data.provider || 'groq',
              model: data.model || 'qwen/qwen3.8-27b',
              latency_ms: data.latency_ms
            },
            created_at: new Date().toISOString()
          }
        ]);
      }

      if (messages.length <= 1) {
        setSessions(prev => prev.map(s => s.id === currentId ? { ...s, title: (text || 'Document Review').slice(0, 30) } : s));
      }
    } catch {
      setMessages(prev => [
        ...prev,
        {
          id: 'err-' + Date.now(),
          role: 'assistant',
          content: "Sorry, I encountered an issue connecting to the model or tools.",
          created_at: new Date().toISOString()
        }
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const filteredSessions = sessions.filter(s =>
    (s.title || '').toLowerCase().includes(searchSession.toLowerCase())
  );

  return (
    <div className="flex h-full w-full bg-[#0B0B0D] text-[#F4F0EB] overflow-hidden font-sans relative">
      {/* Hidden File Input */}
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileSelect}
        multiple
        accept=".png,.jpg,.jpeg,.webp,.pdf,.txt,.md,.csv,.docx,.xlsx"
        className="hidden"
      />

      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          className="md:hidden fixed inset-0 bg-black/70 z-20"
        />
      )}

      {/* 1. SESSIONS SIDEBAR */}
      <aside
        className={`transition-all duration-200 ease-out z-30 md:z-20 flex flex-col h-full bg-[#101013] border-r border-white/[0.08] shrink-0 ${
          sidebarOpen
            ? 'fixed md:relative inset-y-0 left-0 w-64 lg:w-72'
            : 'w-0 -translate-x-full overflow-hidden border-none'
        }`}
      >
        <div className="p-3 border-b border-white/[0.08] flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={createNewSession}
            className="flex-1 flex items-center justify-center gap-2 px-3 py-2 bg-[#151518] hover:bg-[#1B1B20] text-[#F4F0EB] border border-white/[0.1] rounded-xl text-xs font-semibold transition"
          >
            <Plus className="w-3.5 h-3.5 text-[#C51F3A]" />
            <span>New chat</span>
          </button>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="p-2 rounded-lg text-[#96939A] hover:text-[#F4F0EB] hover:bg-[#1B1B20] transition"
            title="Close sidebar"
          >
            <PanelLeftClose className="w-4 h-4" />
          </button>
        </div>

        {/* Search */}
        <div className="px-3 pt-3">
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#6B6870]" />
            <input
              type="text"
              placeholder="Search sessions..."
              value={searchSession}
              onChange={(e) => setSearchSession(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 bg-[#151518] border border-white/[0.08] rounded-xl text-xs text-[#F4F0EB] placeholder-[#6B6870] focus:outline-none focus:border-[#C51F3A]"
            />
          </div>
        </div>

        {/* Sessions list */}
        <div className="flex-1 overflow-y-auto px-3 py-3 space-y-1">
          <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#6B6870] px-2 block mb-1.5">
            Recents
          </span>
          {filteredSessions.map((s) => {
            const isActive = activeSessionId === s.id;
            return (
              <div
                key={s.id}
                onClick={() => {
                  setActiveSessionId(s.id);
                  if (typeof window !== 'undefined' && window.innerWidth < 768) {
                    setSidebarOpen(false);
                  }
                }}
                className={`group flex items-center justify-between px-3 py-2 rounded-xl text-xs cursor-pointer transition border ${
                  isActive
                    ? 'bg-[#1B1B20] font-semibold text-[#F4F0EB] border-[#C51F3A]/45'
                    : 'text-[#96939A] border-transparent hover:bg-[#151518] hover:text-[#F4F0EB]'
                }`}
              >
                <div className="flex items-center gap-2 truncate">
                  <MessageSquare className={`w-3.5 h-3.5 shrink-0 ${isActive ? 'text-[#C51F3A]' : 'text-[#6B6870]'}`} />
                  <span className="truncate">{s.title || 'Untitled'}</span>
                </div>
                <button
                  type="button"
                  onClick={(e) => handleDeleteSession(s.id, e)}
                  className="opacity-0 group-hover:opacity-100 p-1 text-[#6B6870] hover:text-[#F28B9C] transition"
                  title="Delete chat"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            );
          })}
        </div>
      </aside>

      {/* 2. MAIN CHAT AREA */}
      <div className="flex-1 flex flex-col h-full overflow-hidden relative min-w-0">
        {/* Top Navbar */}
        <header className="h-14 border-b border-white/[0.08] flex items-center justify-between px-4 sm:px-6 bg-[#0B0B0D]/90 backdrop-blur-sm z-10 gap-2">
          <div className="flex items-center gap-3 min-w-0">
            {!sidebarOpen && (
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                className="p-1.5 rounded-lg text-[#96939A] hover:text-[#F4F0EB] hover:bg-[#151518] transition"
                title="Open sidebar"
              >
                <PanelLeftOpen className="w-4 h-4" />
              </button>
            )}
            <h2 className="font-serif font-semibold text-base text-[#F4F0EB] truncate">Ask ChatPilot</h2>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowConnectorsModal(true)}
              className="px-3 py-1.5 bg-[#151518] hover:bg-[#1B1B20] border border-white/[0.1] rounded-xl font-mono text-[11px] font-semibold text-[#F4F0EB] flex items-center gap-1.5 transition"
            >
              <Boxes className="w-3.5 h-3.5 text-[#C51F3A]" />
              <span className="hidden sm:inline">
                {connectors.length > 0 ? `Connectors & Tools (${connectors.length})` : 'Connectors & Tools'}
              </span>
              <span className="sm:hidden">
                {connectors.length > 0 ? `Tools (${connectors.length})` : 'Tools'}
              </span>
            </button>

            {/* Interactive One-Tap Model Switcher */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowModelMenu(!showModelMenu)}
                className="px-3 py-1.5 bg-[#151518] hover:bg-[#1B1B20] border border-white/[0.1] rounded-xl font-mono text-[11px] font-semibold text-[#F4F0EB] flex items-center gap-1.5 transition"
                title="Switch active AI model"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-[#6E9A74] animate-pulse" />
                <span className="max-w-[110px] sm:max-w-none truncate">{selectedModel}</span>
                <ChevronDown className="w-3 h-3 text-[#96939A]" />
              </button>

              {showModelMenu && (
                <div className="absolute right-0 top-10 w-64 bg-[#151518] border border-white/[0.12] rounded-2xl shadow-2xl p-2 z-50 space-y-1 font-sans">
                  <span className="font-mono text-[9px] uppercase font-semibold tracking-wider text-[#96939A] px-2 block mb-1">
                    Select Active AI Model
                  </span>
                  {AVAILABLE_MODELS.map((m) => {
                    const isCurrent = selectedModel === m.label;
                    return (
                      <button
                        key={m.model}
                        type="button"
                        onClick={() => handleSelectModel(m)}
                        className={`w-full text-left px-2.5 py-2 rounded-xl text-xs transition flex items-center justify-between gap-2 ${
                          isCurrent
                            ? 'bg-[#C51F3A] text-[#F4F0EB] font-semibold'
                            : 'hover:bg-[#1B1B20] text-[#F4F0EB]'
                        }`}
                      >
                        <div className="truncate">
                          <span className="block truncate">{m.label}</span>
                          <span className={`font-mono text-[9px] ${isCurrent ? 'text-[#F4F0EB]/80' : 'text-[#96939A]'}`}>
                            {m.speed}
                          </span>
                        </div>
                        <span
                          className={`font-mono text-[8px] font-semibold px-1.5 py-0.5 rounded-md shrink-0 ${
                            isCurrent ? 'bg-black/25 text-[#F4F0EB]' : 'bg-[#101013] text-[#96939A] border border-white/[0.08]'
                          }`}
                        >
                          {m.badge}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Chat Scroll Container */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-8">
          {messages.length === 0 ? (
            /* EMPTY STATE */
            <div className="max-w-2xl mx-auto mt-8 sm:mt-20 text-center space-y-6">
              <div className="inline-flex items-center gap-2.5">
                <span className="text-[#C51F3A] text-xl font-serif">✻</span>
                <h1 className="font-serif text-3xl sm:text-4xl font-semibold tracking-[-0.02em] text-[#F4F0EB]">
                  {getGreeting()}
                </h1>
              </div>

              {/* Main Composer Box */}
              <div className="bg-[#151518] border border-white/[0.1] rounded-2xl p-4 text-left space-y-3 focus-within:border-[#C51F3A]/60 transition">
                {attachments.length > 0 && (
                  <div className="flex flex-wrap gap-2 pb-2 border-b border-white/[0.06]">
                    {attachments.map((a) => (
                      <div key={a.id} className="flex items-center gap-1.5 px-2.5 py-1 bg-[#101013] rounded-xl text-xs font-mono text-[#F4F0EB] border border-white/[0.08]">
                        <FileText className="w-3.5 h-3.5 text-[#C51F3A]" />
                        <span className="truncate max-w-[140px]">{a.name}</span>
                        <span className="text-[#6B6870] text-[10px]">({(a.size / 1024).toFixed(0)}KB)</span>
                        <button type="button" onClick={() => handleRemoveAttachment(a.id)} className="text-[#96939A] hover:text-[#F28B9C] p-0.5">
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <textarea
                  rows={3}
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      handleSendMessage();
                    }
                  }}
                  placeholder="How can I help today? (e.g. 'Enable Parveen auto-reply', 'Search Drive', or attach notes)"
                  className="w-full bg-transparent resize-none text-sm sm:text-base text-[#F4F0EB] placeholder:text-[#6B6870] focus:outline-none"
                />

                <div className="flex items-center justify-between pt-2.5 border-t border-white/[0.06]">
                  <div className="flex items-center gap-2">
                    <div className="relative">
                      <button
                        type="button"
                        onClick={() => {
                          setShowPlusMenu(!showPlusMenu);
                          setShowPluginsFlyout(false);
                        }}
                        className={`w-7 h-7 rounded-xl flex items-center justify-center transition border ${
                          showPlusMenu
                            ? 'bg-[#C51F3A] text-[#F4F0EB] border-[#C51F3A]'
                            : 'bg-[#101013] text-[#96939A] hover:text-[#F4F0EB] hover:bg-[#1B1B20] border-white/[0.1]'
                        }`}
                        title="Upload files or configure MCP tools"
                      >
                        <Plus className="w-4 h-4" />
                      </button>

                      {showPlusMenu && (
                        <div className="absolute left-0 bottom-10 z-40 w-64 max-w-[calc(100vw-2rem)] bg-[#151518] border border-white/[0.12] rounded-2xl shadow-2xl p-2 space-y-1.5 font-sans">
                          <span className="font-mono text-[9px] uppercase font-semibold tracking-wider text-[#96939A] px-2 block mb-0.5">
                            Actions &amp; Integrations
                          </span>

                          <button
                            type="button"
                            onClick={() => {
                              fileInputRef.current?.click();
                              setShowPlusMenu(false);
                            }}
                            className="w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-xs text-[#F4F0EB] hover:bg-[#1B1B20] transition group"
                          >
                            <span className="flex items-center gap-2 font-medium">
                              <Paperclip className="w-4 h-4 text-[#96939A] group-hover:text-[#C51F3A]" />
                              <span>Upload &amp; index notes</span>
                            </span>
                            <span className="font-mono text-[9px] text-[#6B6870]">PDF/DOCX</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setShowPlusMenu(false);
                              toggleVoiceRecording();
                            }}
                            className={`w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-xs transition ${
                              isRecording ? 'bg-[#C51F3A]/20 text-[#F28B9C] font-semibold' : 'text-[#F4F0EB] hover:bg-[#1B1B20]'
                            }`}
                          >
                            <span className="flex items-center gap-2 font-medium">
                              <Mic className={`w-4 h-4 ${isRecording ? 'text-[#C51F3A] animate-pulse' : 'text-[#96939A]'}`} />
                              <span>{isRecording ? 'Stop Recording' : 'Voice Dictation (Whisper)'}</span>
                            </span>
                            <span className="font-mono text-[9px] text-[#6B6870]">Audio</span>
                          </button>

                          <div className="border-t border-white/[0.08] pt-1.5 space-y-1">
                            <span className="font-mono text-[9px] uppercase font-semibold text-[#6B6870] px-2 block">
                              Cloud Integrations
                            </span>

                            <div className="flex items-center justify-between px-2.5 py-1.5 rounded-xl text-xs">
                              <span className="flex items-center gap-2 font-medium text-[#F4F0EB] truncate">
                                <FolderGit2 className="w-3.5 h-3.5 text-[#96939A] shrink-0" />
                                <span className="truncate">Google Drive</span>
                              </span>
                              <span
                                className={`font-mono text-[9px] px-1.5 py-0.5 rounded-md border font-semibold ${
                                  connectors.find((c) => c.id === 'google_drive')?.status === 'connected'
                                    ? 'bg-[#1D261D] text-[#9BC49E] border-[#334434]'
                                    : 'bg-[#292115] text-[#DFAC5C] border-[#4A3921]'
                                }`}
                              >
                                {connectors.find((c) => c.id === 'google_drive')?.status === 'connected' ? 'Connected' : 'Setup'}
                              </span>
                            </div>

                            <div className="flex items-center justify-between px-2.5 py-1.5 rounded-xl text-xs">
                              <span className="flex items-center gap-2 font-medium text-[#F4F0EB] truncate">
                                <Mail className="w-3.5 h-3.5 text-[#96939A] shrink-0" />
                                <span className="truncate">Gmail</span>
                              </span>
                              <span
                                className={`font-mono text-[9px] px-1.5 py-0.5 rounded-md border font-semibold ${
                                  connectors.find((c) => c.id === 'gmail')?.status === 'connected'
                                    ? 'bg-[#1D261D] text-[#9BC49E] border-[#334434]'
                                    : 'bg-[#292115] text-[#DFAC5C] border-[#4A3921]'
                                }`}
                              >
                                {connectors.find((c) => c.id === 'gmail')?.status === 'connected' ? 'Connected' : 'Setup'}
                              </span>
                            </div>

                            <div className="flex items-center justify-between px-2.5 py-1.5 rounded-xl text-xs">
                              <span className="flex items-center gap-2 font-medium text-[#F4F0EB] truncate">
                                <Calendar className="w-3.5 h-3.5 text-[#96939A] shrink-0" />
                                <span className="truncate">Calendar</span>
                              </span>
                              <span
                                className={`font-mono text-[9px] px-1.5 py-0.5 rounded-md border font-semibold ${
                                  connectors.find((c) => c.id === 'google_calendar')?.status === 'connected'
                                    ? 'bg-[#1D261D] text-[#9BC49E] border-[#334434]'
                                    : 'bg-[#292115] text-[#DFAC5C] border-[#4A3921]'
                                }`}
                              >
                                {connectors.find((c) => c.id === 'google_calendar')?.status === 'connected' ? 'Connected' : 'Setup'}
                              </span>
                            </div>
                          </div>

                          <div className="border-t border-white/[0.08] pt-1">
                            <button
                              type="button"
                              onClick={() => {
                                setShowConnectorsModal(true);
                                setShowPlusMenu(false);
                              }}
                              className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl text-xs font-semibold text-[#C51F3A] hover:bg-[#1B1B20] transition"
                            >
                              <span className="flex items-center gap-1.5">
                                <Boxes className="w-3.5 h-3.5" />
                                <span>Manage Connectors &amp; Auth</span>
                              </span>
                              <ChevronRight className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => setShowAttachMenu(!showAttachMenu)}
                      className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-mono text-[#96939A] hover:text-[#F4F0EB] hover:bg-[#1B1B20] transition"
                    >
                      <span>+ {selectedContact}</span>
                      <ChevronDown className="w-2.5 h-2.5 text-[#6B6870]" />
                    </button>

                    {showAttachMenu && (
                      <div className="absolute left-10 bottom-24 z-30 w-44 bg-[#151518] border border-white/[0.12] rounded-xl shadow-xl p-1 space-y-0.5">
                        {['Parveen', 'Afiza 🌷🤍', 'All Contacts'].map((c) => (
                          <button
                            key={c}
                            type="button"
                            onClick={() => {
                              setSelectedContact(c);
                              setShowAttachMenu(false);
                            }}
                            className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs font-sans ${
                              selectedContact === c
                                ? 'bg-[#C51F3A] text-[#F4F0EB] font-semibold'
                                : 'text-[#96939A] hover:bg-[#1B1B20] hover:text-[#F4F0EB]'
                            }`}
                          >
                            {c}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={toggleVoiceRecording}
                      className={`w-8 h-8 rounded-full flex items-center justify-center transition ${
                        isRecording
                          ? 'bg-[#C51F3A] text-[#F4F0EB] animate-pulse'
                          : 'bg-[#101013] border border-white/[0.1] text-[#96939A] hover:text-[#F4F0EB] hover:bg-[#1B1B20]'
                      }`}
                      title={isRecording ? 'Click to finish speaking' : 'Speak to ChatPilot (Voice Input via Whisper)'}
                    >
                      <Mic className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      onClick={() => handleSendMessage()}
                      disabled={!inputText.trim() && attachments.length === 0}
                      className={`w-8 h-8 rounded-full flex items-center justify-center transition ${
                        inputText.trim() || attachments.length > 0
                          ? 'bg-[#C51F3A] text-[#F4F0EB] hover:bg-[#D62845] shadow-[0_2px_12px_rgba(197,31,58,0.3)]'
                          : 'bg-[#1B1B20] text-[#6B6870] cursor-not-allowed'
                      }`}
                    >
                      <ArrowUp className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Suggestions pills */}
              <div className="flex flex-wrap justify-center gap-2 pt-1">
                {[
                  "Enable Parveen's auto-reply",
                  'Disable Afiza',
                  'Search my Drive for project doc',
                  'Show my calendar for tomorrow',
                  'What did Parveen message today?',
                ].map((s, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => handleSendMessage(s)}
                    className="px-3.5 py-1.5 rounded-xl bg-[#151518] hover:bg-[#1B1B20] border border-white/[0.08] text-xs text-[#96939A] hover:text-[#F4F0EB] transition font-sans"
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            /* CONVERSATION MESSAGE LIST */
            <div className="max-w-3xl mx-auto space-y-6 pb-36">
              {messages.map((m) => {
                const isUser = m.role === 'user';
                return (
                  <div
                    key={m.id}
                    className={`flex gap-3 ${isUser ? 'justify-end' : 'justify-start'}`}
                  >
                    {!isUser && (
                      <div className="w-8 h-8 rounded-xl bg-[#C51F3A] text-[#F4F0EB] flex items-center justify-center shrink-0 mt-0.5">
                        <Bot className="w-4 h-4" />
                      </div>
                    )}
                    <div className="max-w-[85%] sm:max-w-[75%] space-y-1.5">
                      {m.attachments && m.attachments.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 justify-end mb-1">
                          {m.attachments.map((att) => (
                            <span
                              key={att.id}
                              className="inline-flex items-center gap-1 px-2.5 py-0.5 bg-[#151518] rounded-lg font-mono text-[10px] text-[#96939A] border border-white/[0.08]"
                            >
                              <FileText className="w-3 h-3 text-[#C51F3A]" />
                              {att.name}
                            </span>
                          ))}
                        </div>
                      )}

                      <div
                        className={`p-4 rounded-2xl text-sm leading-relaxed ${
                          isUser
                            ? 'bg-[#C51F3A] text-[#F4F0EB] rounded-tr-xs'
                            : 'bg-[#151518] border border-white/[0.08] text-[#F4F0EB] rounded-tl-xs'
                        }`}
                      >
                        <p className="whitespace-pre-wrap font-sans">{m.content}</p>
                      </div>

                      {!isUser && (
                        <div className="flex items-center gap-3 text-[10px] font-mono text-[#6B6870] px-1">
                          <span>{m.metadata?.model || selectedModel}</span>
                          {m.metadata?.latency_ms ? <span>~{m.metadata.latency_ms}ms</span> : null}
                          <button
                            type="button"
                            onClick={() => handleCopy(m.id, m.content)}
                            className="hover:text-[#F4F0EB] transition flex items-center gap-1"
                          >
                            {copiedId === m.id ? <Check className="w-3 h-3 text-[#9BC49E]" /> : <Copy className="w-3 h-3" />}
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}

              {loading && (
                <div className="flex gap-3 items-center">
                  <div className="w-8 h-8 rounded-xl bg-[#C51F3A] text-[#F4F0EB] flex items-center justify-center shrink-0">
                    <Bot className="w-4 h-4" />
                  </div>
                  <div className="px-4 py-2.5 bg-[#151518] border border-white/[0.08] rounded-2xl text-xs font-mono text-[#96939A] flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-[#C51F3A] animate-pulse" />
                    <span>ChatPilot is processing tools &amp; reasoning...</span>
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>
          )}
        </div>

        {/* Floating Bottom Input Bar for Active Chat */}
        {messages.length > 0 && (
          <div className="absolute bottom-4 left-0 right-0 px-4 flex justify-center pointer-events-none">
            <div className="w-full max-w-3xl bg-[#151518] border border-white/[0.12] rounded-2xl shadow-2xl p-3 pointer-events-auto space-y-2">
              {attachments.length > 0 && (
                <div className="flex flex-wrap gap-2 pb-2 border-b border-white/[0.06]">
                  {attachments.map((a) => (
                    <div key={a.id} className="flex items-center gap-1.5 px-2 py-0.5 bg-[#101013] rounded-lg text-xs font-mono text-[#F4F0EB] border border-white/[0.08]">
                      <FileText className="w-3 h-3 text-[#C51F3A]" />
                      <span className="truncate max-w-[120px]">{a.name}</span>
                      <button type="button" onClick={() => handleRemoveAttachment(a.id)} className="text-[#96939A] hover:text-[#F28B9C]">
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <textarea
                rows={1}
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSendMessage();
                  }
                }}
                placeholder="Reply to ChatPilot or instruct tool actions..."
                className="w-full bg-transparent resize-none text-sm text-[#F4F0EB] placeholder:text-[#6B6870] focus:outline-none max-h-32"
              />

              <div className="flex items-center justify-between pt-1.5 border-t border-white/[0.06]">
                <div className="flex items-center gap-2">
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => {
                        setShowPlusMenu(!showPlusMenu);
                        setShowPluginsFlyout(false);
                      }}
                      className={`w-7 h-7 rounded-xl flex items-center justify-center transition border ${
                        showPlusMenu
                          ? 'bg-[#C51F3A] text-[#F4F0EB] border-[#C51F3A]'
                          : 'bg-[#101013] text-[#96939A] hover:text-[#F4F0EB] hover:bg-[#1B1B20] border-white/[0.1]'
                      }`}
                      title="Upload files or configure MCP tools"
                    >
                      <Plus className="w-4 h-4" />
                    </button>

                    {showPlusMenu && (
                      <div className="absolute left-0 bottom-10 z-40 w-64 max-w-[calc(100vw-2rem)] bg-[#151518] border border-white/[0.12] rounded-2xl shadow-2xl p-2 space-y-1.5 font-sans">
                        <span className="font-mono text-[9px] uppercase font-semibold tracking-wider text-[#96939A] px-2 block mb-0.5">
                          Actions &amp; Integrations
                        </span>

                        <button
                          type="button"
                          onClick={() => {
                            fileInputRef.current?.click();
                            setShowPlusMenu(false);
                          }}
                          className="w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-xs text-[#F4F0EB] hover:bg-[#1B1B20] transition group"
                        >
                          <span className="flex items-center gap-2 font-medium">
                            <Paperclip className="w-4 h-4 text-[#96939A] group-hover:text-[#C51F3A]" />
                            <span>Upload &amp; index notes</span>
                          </span>
                          <span className="font-mono text-[9px] text-[#6B6870]">PDF/DOCX</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setShowPlusMenu(false);
                            toggleVoiceRecording();
                          }}
                          className={`w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-xs transition ${
                            isRecording ? 'bg-[#C51F3A]/20 text-[#F28B9C] font-semibold' : 'text-[#F4F0EB] hover:bg-[#1B1B20]'
                          }`}
                        >
                          <span className="flex items-center gap-2 font-medium">
                            <Mic className={`w-4 h-4 ${isRecording ? 'text-[#C51F3A] animate-pulse' : 'text-[#96939A]'}`} />
                            <span>{isRecording ? 'Stop Recording' : 'Voice Dictation (Whisper)'}</span>
                          </span>
                          <span className="font-mono text-[9px] text-[#6B6870]">Audio</span>
                        </button>

                        <div className="border-t border-white/[0.08] pt-1">
                          <button
                            type="button"
                            onClick={() => {
                              setShowConnectorsModal(true);
                              setShowPlusMenu(false);
                            }}
                            className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl text-xs font-semibold text-[#C51F3A] hover:bg-[#1B1B20] transition"
                          >
                            <span className="flex items-center gap-1.5">
                              <Boxes className="w-3.5 h-3.5" />
                              <span>Manage Connectors &amp; Auth</span>
                            </span>
                            <ChevronRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="p-1.5 rounded-lg text-[#96939A] hover:text-[#F4F0EB] hover:bg-[#1B1B20] transition flex items-center gap-1 text-xs font-mono"
                  >
                    <Paperclip className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Attach</span>
                  </button>

                  <button
                    type="button"
                    onClick={toggleVoiceRecording}
                    className={`p-1.5 rounded-lg transition flex items-center gap-1 text-xs font-mono ${
                      isRecording ? 'bg-[#C51F3A] text-[#F4F0EB] animate-pulse' : 'text-[#96939A] hover:text-[#F4F0EB] hover:bg-[#1B1B20]'
                    }`}
                    title={isRecording ? 'Stop voice recording' : 'Record voice (Groq Whisper)'}
                  >
                    <Mic className="w-3.5 h-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowAttachMenu(!showAttachMenu)}
                    className="flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-mono text-[#96939A] hover:text-[#F4F0EB] hover:bg-[#1B1B20] transition"
                  >
                    <span>{selectedContact}</span>
                    <ChevronDown className="w-2.5 h-2.5 text-[#6B6870]" />
                  </button>

                  {showAttachMenu && (
                    <div className="absolute left-4 bottom-14 z-30 w-44 bg-[#151518] border border-white/[0.12] rounded-xl shadow-xl p-1 space-y-0.5">
                      {['Parveen', 'Afiza 🌷🤍', 'All Contacts'].map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => {
                            setSelectedContact(c);
                            setShowAttachMenu(false);
                          }}
                          className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs font-sans ${
                            selectedContact === c
                              ? 'bg-[#C51F3A] text-[#F4F0EB] font-semibold'
                              : 'text-[#96939A] hover:bg-[#1B1B20] hover:text-[#F4F0EB]'
                          }`}
                        >
                          {c}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => handleSendMessage()}
                  disabled={!inputText.trim() && attachments.length === 0}
                  className={`w-8 h-8 rounded-full flex items-center justify-center transition ${
                    inputText.trim() || attachments.length > 0
                      ? 'bg-[#C51F3A] text-[#F4F0EB] hover:bg-[#D62845]'
                      : 'bg-[#1B1B20] text-[#6B6870] cursor-not-allowed'
                  }`}
                >
                  <ArrowUp className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* 3. CONNECTOR & MCP DIRECTORY MODAL */}
      {showConnectorsModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="w-full max-w-4xl bg-[#151518] rounded-2xl border border-white/[0.1] shadow-2xl p-6 sm:p-8 space-y-6 max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between pb-4 border-b border-white/[0.08] gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-[#C51F3A]/15 border border-[#C51F3A]/35 text-[#F28B9C] flex items-center justify-center shrink-0">
                  <Boxes className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h2 className="font-serif font-semibold text-xl sm:text-2xl text-[#F4F0EB] truncate">
                    Connector Directory &amp; MCP Ecosystem
                  </h2>
                  <p className="text-xs text-[#96939A] font-sans truncate">
                    Integrate Google Workspace, GitHub, Supabase, and Model Context Protocol tools.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setShowAddMcpModal(true)}
                  className="px-3 py-1.5 rounded-xl bg-[#C51F3A] hover:bg-[#D62845] text-[#F4F0EB] text-xs font-sans font-semibold transition flex items-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Add MCP Server</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowConnectorsModal(false);
                    setActiveConnectorDetail(null);
                  }}
                  className="p-1.5 rounded-lg hover:bg-[#1B1B20] text-[#96939A] hover:text-[#F4F0EB] transition"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="flex items-center gap-1.5 overflow-x-auto w-full sm:w-auto pb-1 sm:pb-0">
                {(['all', 'connected', 'not_connected', 'attention'] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setFilterCategory(tab)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-mono capitalize transition ${
                      filterCategory === tab
                        ? 'bg-[#C51F3A] text-[#F4F0EB] font-semibold'
                        : 'bg-[#101013] border border-white/[0.08] text-[#96939A] hover:text-[#F4F0EB]'
                    }`}
                  >
                    {tab.replace('_', ' ')}
                  </button>
                ))}
              </div>

              <div className="relative w-full sm:w-64">
                <Search className="w-3.5 h-3.5 text-[#6B6870] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={directorySearch}
                  onChange={(e) => setDirectorySearch(e.target.value)}
                  placeholder="Search connectors, tools..."
                  className="w-full pl-8 pr-3 py-1.5 bg-[#101013] border border-white/[0.1] rounded-xl text-xs text-[#F4F0EB] placeholder:text-[#6B6870] focus:outline-none focus:border-[#C51F3A]"
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto pr-1 grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {connectors
                .filter((conn) => {
                  if (filterCategory === 'connected' && conn.status !== 'connected') return false;
                  if (filterCategory === 'not_connected' && conn.status === 'connected') return false;
                  if (filterCategory === 'attention' && conn.status !== 'requires_attention' && conn.status !== 'blocked') return false;
                  if (directorySearch) {
                    const q = directorySearch.toLowerCase();
                    return conn.name.toLowerCase().includes(q) || conn.category.toLowerCase().includes(q);
                  }
                  return true;
                })
                .map((conn) => (
                  <div
                    key={conn.id}
                    onClick={() => setActiveConnectorDetail(conn)}
                    className="p-4 rounded-2xl bg-[#101013] border border-white/[0.08] hover:border-[#C51F3A]/50 transition cursor-pointer flex flex-col justify-between space-y-3 group"
                  >
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-xl bg-[#151518] border border-white/[0.08] flex items-center justify-center text-[#F4F0EB]">
                            {conn.id === 'github' ? <GitBranch className="w-4 h-4 text-[#F4F0EB]" />
                              : conn.id === 'google_drive' ? <FolderGit2 className="w-4 h-4 text-[#96939A]" />
                              : conn.id === 'gmail' ? <Mail className="w-4 h-4 text-[#C51F3A]" />
                              : conn.id === 'google_calendar' ? <Calendar className="w-4 h-4 text-[#6E9A74]" />
                              : conn.id === 'google_docs' ? <FileText className="w-4 h-4 text-[#96939A]" />
                              : conn.id === 'google_sheets' ? <LayoutGrid className="w-4 h-4 text-[#6E9A74]" />
                              : conn.id === 'supabase' ? <Database className="w-4 h-4 text-[#6E9A74]" />
                              : <Boxes className="w-4 h-4 text-[#C51F3A]" />}
                          </div>
                          <div>
                            <h4 className="font-serif font-semibold text-sm text-[#F4F0EB] group-hover:text-[#F28B9C] transition">
                              {conn.name}
                            </h4>
                            <span className="text-[10px] font-mono text-[#6B6870]">{conn.category}</span>
                          </div>
                        </div>

                        <span
                          className={`px-2 py-0.5 rounded-md font-mono text-[9px] font-semibold uppercase tracking-wider border ${
                            conn.status === 'connected'
                              ? 'bg-[#1D261D] text-[#9BC49E] border-[#334434]'
                              : conn.status === 'requires_attention' || conn.status === 'blocked'
                              ? 'bg-[#292115] text-[#DFAC5C] border-[#4A3921]'
                              : 'bg-[#151518] text-[#96939A] border-white/[0.08]'
                          }`}
                        >
                          {conn.status}
                        </span>
                      </div>

                      <p className="font-mono text-[11px] text-[#96939A] truncate">{conn.account}</p>
                    </div>

                    <div className="pt-2.5 border-t border-white/[0.06] flex items-center justify-between text-xs">
                      <div className="flex items-center gap-1.5 font-mono text-[10px] text-[#96939A]">
                        <Boxes className="w-3 h-3 text-[#C51F3A]" />
                        <span>{conn.tools.length} active tools</span>
                      </div>

                      <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          onClick={() => handleTestConnector(conn.id)}
                          disabled={testingConnectorId === conn.id}
                          className="px-2.5 py-0.5 rounded-lg border border-white/[0.1] text-[10px] font-mono text-[#96939A] hover:text-[#F4F0EB] hover:bg-[#1B1B20] transition"
                        >
                          {testingConnectorId === conn.id ? 'Testing...' : 'Test'}
                        </button>

                        <button
                          type="button"
                          onClick={() => handleToggleConnector(conn.id, conn.enabled !== false)}
                          className={`w-7 h-4 rounded-full transition p-0.5 flex items-center ${
                            conn.enabled !== false ? 'bg-[#C51F3A] justify-end' : 'bg-[#2A2A32] justify-start'
                          }`}
                          title={conn.enabled !== false ? 'Enabled for Assistant' : 'Disabled'}
                        >
                          <span className="w-3 h-3 rounded-full bg-[#F4F0EB]" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
            </div>

            {testResult && (
              <div className="p-3 bg-[#101013] border border-white/[0.1] rounded-xl flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#6E9A74]" />
                  <span className="font-mono text-[#F4F0EB]">{testResult.details || 'Connection verified successfully.'}</span>
                  {testResult.latency_ms && (
                    <span className="px-1.5 py-0.5 rounded-md bg-[#151518] border border-white/[0.08] font-mono text-[10px] text-[#96939A]">
                      {testResult.latency_ms}ms
                    </span>
                  )}
                </div>
                <button type="button" onClick={() => setTestResult(null)} className="text-[#96939A] hover:text-[#F4F0EB]">✕</button>
              </div>
            )}

            <div className="pt-3 border-t border-white/[0.08] flex items-center justify-between text-xs text-[#96939A]">
              <span>Active Connectors: {connectors.filter((c) => c.enabled !== false).length} of {connectors.length} enabled</span>
              <button
                type="button"
                onClick={() => {
                  setShowConnectorsModal(false);
                  setActiveConnectorDetail(null);
                }}
                className="px-5 py-2 rounded-xl bg-[#C51F3A] hover:bg-[#D62845] text-[#F4F0EB] font-sans text-xs font-semibold transition"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 4. CONNECTOR DETAIL DRAWER */}
      {activeConnectorDetail && (
        <div className="fixed inset-0 z-50 flex items-center justify-end bg-black/75 backdrop-blur-sm p-4">
          <div className="w-full max-w-md bg-[#151518] h-full max-h-[85vh] rounded-2xl border border-white/[0.1] shadow-2xl p-6 flex flex-col justify-between">
            <div className="space-y-5 overflow-y-auto pr-1">
              <div className="flex items-center justify-between pb-3 border-b border-white/[0.08]">
                <div>
                  <h3 className="font-serif text-xl font-semibold text-[#F4F0EB]">{activeConnectorDetail.name}</h3>
                  <span className="text-xs text-[#96939A] font-mono">{activeConnectorDetail.category}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveConnectorDetail(null)}
                  className="p-1 rounded-lg text-[#96939A] hover:text-[#F4F0EB]"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-3.5 bg-[#101013] border border-white/[0.08] rounded-xl space-y-1 font-mono text-xs">
                <div className="text-[#6B6870] text-[10px]">ACCOUNT IDENTITY</div>
                <div className="font-semibold text-[#F4F0EB]">{activeConnectorDetail.account}</div>
                <div className="text-[10px] text-[#96939A] pt-1">LAST SYNC: {activeConnectorDetail.last_sync || 'Live Session'}</div>
              </div>

              <div className="space-y-2">
                <h5 className="font-mono text-[10px] font-semibold text-[#96939A] uppercase tracking-wider">
                  Granted Scopes &amp; Permissions
                </h5>
                <div className="space-y-1.5">
                  {activeConnectorDetail.permissions.map((p) => (
                    <div key={p} className="p-2.5 bg-[#101013] border border-white/[0.06] rounded-xl flex items-center gap-2 text-xs font-mono text-[#F4F0EB]">
                      <Check className="w-3.5 h-3.5 text-[#6E9A74]" />
                      <span>{p}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <h5 className="font-mono text-[10px] font-semibold text-[#96939A] uppercase tracking-wider">
                  Assistant Tools &amp; Capabilities
                </h5>
                <div className="space-y-2">
                  {activeConnectorDetail.tools.map((t) => (
                    <div key={t.name} className="p-3 bg-[#101013] border border-white/[0.06] rounded-xl space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs font-semibold text-[#F28B9C]">{t.name}</span>
                        <span
                          className={`px-1.5 py-0.5 rounded-md font-mono text-[9px] uppercase border ${
                            t.type === 'read_only'
                              ? 'bg-[#1D261D] text-[#9BC49E] border-[#334434]'
                              : 'bg-[#292115] text-[#DFAC5C] border-[#4A3921]'
                          }`}
                        >
                          {t.type}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#96939A] leading-relaxed">{t.description}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-white/[0.08] flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleTestConnector(activeConnectorDetail.id)}
                disabled={testingConnectorId === activeConnectorDetail.id}
                className="flex-1 py-2.5 rounded-xl border border-white/[0.1] hover:bg-[#1B1B20] text-xs font-sans font-semibold text-[#F4F0EB] transition"
              >
                {testingConnectorId === activeConnectorDetail.id ? 'Testing...' : 'Test Connection'}
              </button>
              <button
                type="button"
                onClick={() => setActiveConnectorDetail(null)}
                className="flex-1 py-2.5 rounded-xl bg-[#C51F3A] hover:bg-[#D62845] text-[#F4F0EB] text-xs font-sans font-semibold transition"
              >
                Close Inspector
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 5. ADD MCP SERVER MODAL */}
      {showAddMcpModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="w-full max-w-md bg-[#151518] rounded-2xl border border-white/[0.1] shadow-2xl p-6 sm:p-7 space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-white/[0.08]">
              <div className="flex items-center gap-2.5">
                <Boxes className="w-5 h-5 text-[#C51F3A]" />
                <h3 className="font-serif text-lg font-semibold text-[#F4F0EB]">Register MCP Server</h3>
              </div>
              <button type="button" onClick={() => setShowAddMcpModal(false)} className="text-[#96939A] hover:text-[#F4F0EB]">
                ✕
              </button>
            </div>

            <form onSubmit={handleAddMcpServer} className="space-y-4 text-xs font-sans">
              <div className="space-y-1.5">
                <label className="font-mono text-[10px] uppercase tracking-wider font-semibold text-[#96939A]">
                  Server Identifier Name
                </label>
                <input
                  type="text"
                  required
                  value={newMcpName}
                  onChange={(e) => setNewMcpName(e.target.value)}
                  placeholder="e.g. Filesystem Tools or PostgreSQL MCP"
                  className="w-full px-3 py-2.5 bg-[#101013] border border-white/[0.1] rounded-xl text-[#F4F0EB] placeholder-[#6B6870] focus:outline-none focus:border-[#C51F3A]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="font-mono text-[10px] uppercase tracking-wider font-semibold text-[#96939A]">
                  Transport Protocol
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(['stdio', 'sse', 'http'] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setNewMcpTransport(t)}
                      className={`py-2 rounded-xl border font-mono uppercase text-[11px] transition ${
                        newMcpTransport === t
                          ? 'bg-[#C51F3A] text-[#F4F0EB] border-[#C51F3A] font-semibold'
                          : 'bg-[#101013] border-white/[0.1] text-[#96939A] hover:text-[#F4F0EB]'
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="font-mono text-[10px] uppercase tracking-wider font-semibold text-[#96939A]">
                  {newMcpTransport === 'stdio' ? 'Command Line Entrypoint' : 'Server Endpoint URL'}
                </label>
                <input
                  type="text"
                  required
                  value={newMcpCommand}
                  onChange={(e) => setNewMcpCommand(e.target.value)}
                  placeholder={newMcpTransport === 'stdio' ? 'npx -y @modelcontextprotocol/server-filesystem /path' : 'http://localhost:8080/sse'}
                  className="w-full px-3 py-2.5 font-mono bg-[#101013] border border-white/[0.1] rounded-xl text-[#F4F0EB] placeholder-[#6B6870] focus:outline-none focus:border-[#C51F3A]"
                />
              </div>

              <div className="pt-2 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddMcpModal(false)}
                  className="flex-1 py-2.5 rounded-xl border border-white/[0.1] text-xs font-sans font-semibold text-[#96939A] hover:text-[#F4F0EB] hover:bg-[#1B1B20] transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-xl bg-[#C51F3A] hover:bg-[#D62845] text-[#F4F0EB] text-xs font-sans font-semibold transition"
                >
                  Connect &amp; Discover
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
