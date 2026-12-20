'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowUpRight,
  BookmarkCheck,
  Brain,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Circle,
  ClipboardList,
  Copy,
  History,
  ImagePlus,
  Loader2,
  MessageSquare,
  Pencil,
  Plus,
  Send,
  ShieldCheck,
  Sparkles,
  Swords,
  Trash2,
  X,
} from 'lucide-react';
import type {
  AccountFullState,
  AccountMemory,
  ChatMessage,
  ChatSession,
  ChatStreamEvent,
  CosmeticKB,
  ImmortalKB,
  ItemKB,
  MemoryCategory,
  StrategyPlan,
  TokSkillKB,
} from '@/lib/types';
import { MarkdownView } from './MarkdownView';

interface ToolActionRecord {
  tool: string;
  args: Record<string, unknown>;
  resultSummary: string;
  mutated: boolean;
}

interface ChatTabProps {
  activeAccount: AccountFullState;
  immortalsKb: ImmortalKB[];
  prefillPrompt?: string | null;
  onClearPrefill?: () => void;
  onAccountMutated: () => Promise<void>;
  onSelectImmortal: (imm: ImmortalKB) => void;
  onOpenPlansTab: () => void;
  historyDrawerOpen: boolean;
  onOpenHistoryDrawer: () => void;
  onCloseHistoryDrawer: () => void;
}

const STARTER_PROMPTS = [
  {
    icon: ClipboardList,
    label: 'Create a Strategy Plan (March Build, Event, or Growth)',
    text: 'Help me create an interactive strategy plan. Ask what goal I want to plan (long-term March Build, upcoming event prep, Castle/ToK milestone, or Migration), check my account schedule & resources, and save clear checklist stages.',
  },
  {
    icon: Swords,
    label: 'Audit my March, ToK Skills & Hero Roster',
    text: 'Audit my current Main March ToK skills and artifacts for my ToK level, and recommend exact next upgrades or swaps.',
  },
];

const MEMORY_CATEGORY_STYLE: Record<string, string> = {
  goal: 'border-[#4D7A5E]/30 bg-[#EEF5F0] text-[#265B3E]',
  constraint: 'border-[#B45309]/35 bg-[#FDF2E6] text-[#9A3412]',
  inventory: 'border-[#2563EB]/30 bg-[#EFF6FF] text-[#1D4ED8]',
  decision: 'border-[#7C3AED]/30 bg-[#F5F3FF] text-[#5B21B6]',
  correction: 'border-[#9F1239]/30 bg-[#FFF1F2] text-[#9F1239]',
  preference: 'border-bronze-500/35 bg-vellum-300 text-bronze-700',
};

export function ChatTab({
  activeAccount,
  immortalsKb,
  prefillPrompt,
  onClearPrefill,
  onAccountMutated,
  onSelectImmortal,
  onOpenPlansTab,
  historyDrawerOpen,
  onOpenHistoryDrawer,
  onCloseHistoryDrawer,
}: ChatTabProps) {
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<number | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [memories, setMemories] = useState<AccountMemory[]>([]);
  const [plans, setPlans] = useState<StrategyPlan[]>([]);

  const [sidebarTab, setSidebarTab] = useState<'history' | 'memory'>('history');
  const [newMemText, setNewMemText] = useState('');
  const [newMemCat, setNewMemCat] = useState<MemoryCategory>('goal');
  const [savingMem, setSavingMem] = useState(false);

  const [input, setInput] = useState('');
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [imageMime, setImageMime] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [streamPhase, setStreamPhase] = useState<string>('Connecting to Strategist...');
  const [streamLog, setStreamLog] = useState<Array<{ label: string; done: boolean; saved?: boolean }>>([]);
  const [expandedToolsMsgId, setExpandedToolsMsgId] = useState<number | null>(null);
  const [copiedMsgId, setCopiedMsgId] = useState<number | null>(null);
  const [editingSessionId, setEditingSessionId] = useState<number | null>(null);
  const [editingTitle, setEditingTitle] = useState('');
  const [plansByMsgId, setPlansByMsgId] = useState<Record<number, StrategyPlan[]>>({});
  const [itemsKb, setItemsKb] = useState<ItemKB[]>([]);
  const [cosmeticsKb, setCosmeticsKb] = useState<CosmeticKB[]>([]);
  const [tokSkillsKb, setTokSkillsKb] = useState<TokSkillKB[]>([]);

  useEffect(() => {
    let active = true;
    fetch('/api/kb')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!active || !d) return;
        if (Array.isArray(d.items)) setItemsKb(d.items);
        if (Array.isArray(d.cosmetics)) setCosmeticsKb(d.cosmetics);
        if (Array.isArray(d.tokSkills)) setTokSkillsKb(d.tokSkills);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const scrollEndRef = useRef<HTMLDivElement>(null);
  const lastAssistantRef = useRef<HTMLDivElement>(null);
  const wasLoadingRef = useRef<boolean>(false);
  const prevMsgCountRef = useRef<number>(0);
  const lastScrolledAssistantIdRef = useRef<number | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const touchStartRef = useRef<{ x: number; y: number; fromEdge: boolean } | null>(null);

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    const t = e.touches[0];
    if (!t) return;
    touchStartRef.current = { x: t.clientX, y: t.clientY, fromEdge: t.clientX <= 44 };
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    if (!start) return;
    const t = e.changedTouches[0];
    if (!t) return;
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    const isHorizontal = Math.abs(dx) > Math.abs(dy) * 1.4;
    if (!isHorizontal) return;

    if (!historyDrawerOpen && ((start.fromEdge && dx > 42) || dx > 88)) {
      onOpenHistoryDrawer();
    } else if (historyDrawerOpen && dx < -45) {
      onCloseHistoryDrawer();
    }
  };

  const loadSessionAndState = async (targetSessionId?: number | null) => {
    setLoadingHistory(true);
    setHistoryError(null);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    try {
      const qs = new URLSearchParams({ account: activeAccount.account.name });
      if (typeof targetSessionId === 'number') {
        qs.set('session_id', String(targetSessionId));
      }
      const res = await fetch(`/api/chat?${qs.toString()}`, { signal: controller.signal });
      if (res.ok) {
        const data = await res.json();
        setActiveSessionId(data.active_session_id ?? null);
        setSessions(data.sessions || []);
        setMessages(data.messages || []);
        setMemories(data.memories || []);
        setPlans(data.plans || []);
      } else {
        setHistoryError(`Failed to load session (HTTP ${res.status})`);
      }
    } catch (err) {
      setHistoryError(
        err instanceof Error && err.name === 'AbortError'
          ? 'Session request timed out on network.'
          : 'Unable to reach Strategist server.'
      );
    } finally {
      clearTimeout(timer);
      setLoadingHistory(false);
    }
  };

  useEffect(() => {
    setPlansByMsgId({});
    loadSessionAndState();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeAccount.account.id]);

  useEffect(() => {
    if (prefillPrompt && prefillPrompt.trim()) {
      setInput(prefillPrompt);
      onClearPrefill?.();
      setTimeout(() => textareaRef.current?.focus(), 60);
    }
  }, [prefillPrompt, onClearPrefill]);

  useEffect(() => {
    const prevCount = prevMsgCountRef.current;
    const wasLoading = wasLoadingRef.current;
    prevMsgCountRef.current = messages.length;
    wasLoadingRef.current = loading;

    const container = scrollContainerRef.current;
    if (!container) return;

    if (loading) {
      container.scrollTo({ top: container.scrollHeight, behavior: 'smooth' });
      return;
    }

    const last = messages[messages.length - 1];
    if (
      last?.role === 'assistant' &&
      (wasLoading || (messages.length > prevCount && prevCount > 0)) &&
      lastScrolledAssistantIdRef.current !== last.id
    ) {
      lastScrolledAssistantIdRef.current = last.id;
      const targetEl = lastAssistantRef.current;
      if (targetEl) {
        const targetTop = Math.max(0, targetEl.offsetTop - container.offsetTop - 12);
        container.scrollTo({ top: targetTop, behavior: 'smooth' });
      }
    } else if (messages.length !== prevCount) {
      container.scrollTo({ top: container.scrollHeight, behavior: 'auto' });
    }
  }, [messages.length, loading, messages]);

  const adjustTextareaHeight = () => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  };

  useEffect(() => {
    adjustTextareaHeight();
  }, [input]);

  const readFileToPreview = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const rawDataUrl = reader.result as string;
      const img = new Image();
      img.onload = () => {
        const maxDim = 1280;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, w, h);
          const compressed = canvas.toDataURL('image/jpeg', 0.82);
          setImagePreview(compressed);
          setImageMime('image/jpeg');
        } else {
          setImagePreview(rawDataUrl);
          setImageMime(file.type || 'image/png');
        }
      };
      img.onerror = () => {
        setImagePreview(rawDataUrl);
        setImageMime(file.type || 'image/png');
      };
      img.src = rawDataUrl;
    };
    reader.readAsDataURL(file);
  };

  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    readFileToPreview(file);
    e.target.value = '';
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (const item of items) {
      if (item.type.startsWith('image/')) {
        const file = item.getAsFile();
        if (file) {
          e.preventDefault();
          readFileToPreview(file);
          return;
        }
      }
    }
  };

  const startNewChatSession = async () => {
    onCloseHistoryDrawer();
    const res = await fetch('/api/sessions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        account: activeAccount.account.name,
        title: 'New Strategy Chat',
      }),
    });
    if (res.ok) {
      const json = await res.json();
      if (json.session) {
        setActiveSessionId(json.session.id);
        setMessages([]);
        setPlansByMsgId({});
        setSessions((prev) => [json.session, ...prev]);
      }
    }
  };

  const switchSession = async (sid: number) => {
    onCloseHistoryDrawer();
    setPlansByMsgId({});
    await loadSessionAndState(sid);
  };

  const removeSession = async (sid: number, e: React.MouseEvent) => {
    e.stopPropagation();
    const res = await fetch(`/api/sessions?id=${sid}`, { method: 'DELETE' });
    if (res.ok) {
      const remaining = sessions.filter((s) => s.id !== sid);
      setSessions(remaining);
      if (activeSessionId === sid) {
        if (remaining[0]) {
          await loadSessionAndState(remaining[0].id);
        } else {
          await startNewChatSession();
        }
      }
    }
  };

  const handleRenameSession = async (sid: number) => {
    const clean = editingTitle.trim();
    setEditingSessionId(null);
    if (!clean) return;
    const res = await fetch('/api/sessions', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: sid, title: clean }),
    });
    if (res.ok) {
      setSessions((prev) => prev.map((s) => (s.id === sid ? { ...s, title: clean } : s)));
    }
  };

  const toggleInlinePlanStage = async (planId: number, stageId: string, completed: boolean) => {
    const updateList = (list: StrategyPlan[]) =>
      list.map((p) =>
        p.id === planId
          ? { ...p, stages: p.stages.map((s) => (s.id === stageId ? { ...s, completed } : s)) }
          : p
      );
    setPlans(updateList);
    setPlansByMsgId((prev) => {
      const next: Record<number, StrategyPlan[]> = {};
      for (const [k, v] of Object.entries(prev)) next[Number(k)] = updateList(v);
      return next;
    });

    const res = await fetch('/api/plans', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: planId, stage_id: stageId, completed }),
    });
    if (res.ok) {
      const json = await res.json();
      if (json.plan) {
        const replaceOne = (list: StrategyPlan[]) => list.map((p) => (p.id === planId ? json.plan : p));
        setPlans(replaceOne);
        setPlansByMsgId((prev) => {
          const next: Record<number, StrategyPlan[]> = {};
          for (const [k, v] of Object.entries(prev)) next[Number(k)] = replaceOne(v);
          return next;
        });
      }
    }
  };

  const sendMessage = async (overrideText?: string) => {
    const text = (overrideText ?? input).trim();
    if (!text && !imagePreview) return;
    if (loading) return;

    const currentImg = imagePreview;
    const currentMime = imageMime;

    if (!overrideText) {
      setInput('');
      setImagePreview(null);
      setImageMime(null);
    }

    const tempUserMsg: ChatMessage = {
      id: Date.now(),
      account_id: activeAccount.account.id,
      session_id: activeSessionId,
      role: 'user',
      content: text || 'Analyze attached screenshot',
      image_data_url: currentImg,
      tool_actions_json: null,
      created_at: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, tempUserMsg]);
    setLoading(true);
    setStreamPhase(currentImg ? 'Reading screenshot & querying memory...' : 'Loading memory & verified KB...');
    setStreamLog([]);

    try {
      const res = await fetch('/api/chat?stream=1', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          account: activeAccount.account.name,
          session_id: activeSessionId ?? undefined,
          message:
            text ||
            'Extract account stats, Immortal chests, or inspect currency tooltip rules from this screenshot.',
          imageDataUrl: currentImg || undefined,
          imageMimeType: currentMime || undefined,
          stream: true,
        }),
      });

      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        throw new Error(json.error || `HTTP ${res.status}`);
      }

      if (!res.body) {
        const json = await res.json();
        if (json.assistantMessage) setMessages((prev) => [...prev, json.assistantMessage]);
        if (Array.isArray(json.memories)) setMemories(json.memories);
        if (Array.isArray(json.sessions)) setSessions(json.sessions);
        if (json.mutatedAccount) await onAccountMutated();
        return;
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() ?? '';

        for (const rawLine of lines) {
          const line = rawLine.trim();
          if (!line) continue;
          let ev: ChatStreamEvent;
          try {
            ev = JSON.parse(line) as ChatStreamEvent;
          } catch {
            continue;
          }

          if (ev.type === 'status' && ev.label) {
            setStreamPhase(ev.label);
          } else if (ev.type === 'tool_start') {
            setStreamPhase(ev.label || `Running ${ev.tool}...`);
            setStreamLog((prev) => [...prev, { label: ev.label || String(ev.tool), done: false }]);
          } else if (ev.type === 'tool_done') {
            setStreamLog((prev) => {
              const next = [...prev];
              for (let i = next.length - 1; i >= 0; i--) {
                if (!next[i].done) {
                  next[i] = { label: ev.resultSummary || next[i].label, done: true };
                  break;
                }
              }
              return next;
            });
          } else if (ev.type === 'memory_saved' || ev.type === 'plan_saved') {
            setStreamPhase(ev.type === 'plan_saved' ? 'Updated interactive plan...' : 'Saved persistent memory...');
            setStreamLog((prev) => {
              const next = [...prev];
              for (let i = next.length - 1; i >= 0; i--) {
                if (!next[i].done) {
                  next[i] = { label: ev.label || 'Saved', done: true, saved: true };
                  return next;
                }
              }
              return [...next, { label: ev.label || 'Saved', done: true, saved: true }];
            });
          } else if (ev.type === 'error') {
            throw new Error(ev.label || 'Strategist stream failed');
          } else if (ev.type === 'final' && ev.payload) {
            const p = ev.payload as {
              session_id?: number;
              sessions?: ChatSession[];
              assistantMessage?: ChatMessage;
              savedPlans?: StrategyPlan[];
              plans?: StrategyPlan[];
              mutatedAccount?: boolean;
              memories?: AccountMemory[];
            };
            if (typeof p.session_id === 'number') setActiveSessionId(p.session_id);
            if (Array.isArray(p.sessions)) setSessions(p.sessions);
            if (p.assistantMessage) {
              setMessages((prev) => [...prev, p.assistantMessage!]);
              if (Array.isArray(p.savedPlans) && p.savedPlans.length > 0) {
                setPlansByMsgId((prev) => ({
                  ...prev,
                  [p.assistantMessage!.id]: p.savedPlans!,
                }));
              }
            }
            if (Array.isArray(p.plans)) setPlans(p.plans);
            if (Array.isArray(p.memories)) setMemories(p.memories);
            if (p.mutatedAccount) await onAccountMutated();
          }
        }
      }
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: Date.now() + 2,
          account_id: activeAccount.account.id,
          role: 'assistant',
          content: `Connection error: ${err instanceof Error ? err.message : String(err)}`,
          image_data_url: null,
          tool_actions_json: null,
          created_at: new Date().toISOString(),
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleAddMemory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMemText.trim() || savingMem) return;
    setSavingMem(true);
    try {
      const res = await fetch('/api/memories', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          account: activeAccount.account.name,
          category: newMemCat,
          summary: newMemText.trim(),
          importance: newMemCat === 'constraint' || newMemCat === 'goal' ? 8 : 6,
        }),
      });
      if (res.ok) {
        const json = await res.json();
        if (json.memory) {
          setMemories((prev) => [
            json.memory,
            ...prev.filter((m) => m.memory_key !== json.memory.memory_key),
          ]);
        }
        setNewMemText('');
      }
    } finally {
      setSavingMem(false);
    }
  };

  const handleCompleteMemory = async (id: number) => {
    const res = await fetch('/api/memories', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ account: activeAccount.account.name, id, status: 'completed' }),
    });
    if (res.ok) setMemories((prev) => prev.filter((m) => m.id !== id));
  };

  const handleDeleteMemory = async (id: number) => {
    const res = await fetch(`/api/memories?id=${id}`, { method: 'DELETE' });
    if (res.ok) setMemories((prev) => prev.filter((m) => m.id !== id));
  };

  const copyMessage = async (msg: ChatMessage) => {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(msg.content);
      } else {
        const ta = document.createElement('textarea');
        ta.value = msg.content;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.focus();
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      setCopiedMsgId(msg.id);
      setTimeout(() => setCopiedMsgId((prev) => (prev === msg.id ? null : prev)), 1500);
    } catch {}
  };

  return (
    <div
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      className="flex h-full min-h-0 flex-1 flex-col justify-between overflow-hidden"
    >
      {/* Left Slide-Out Sidebar Drawer: always mounted for smooth slide without mobile GPU memory spikes */}
      <div
        aria-hidden={!historyDrawerOpen}
        className={`fixed inset-0 z-50 flex justify-start transition-[opacity,visibility] duration-300 ease-out ${
          historyDrawerOpen
            ? 'visible pointer-events-auto bg-[#1D1812]/45 opacity-100'
            : 'invisible pointer-events-none opacity-0'
        }`}
        onClick={onCloseHistoryDrawer}
      >
        <aside
          className={`flex h-full w-full max-w-xs flex-col border-r border-bronze-400/30 bg-vellum-100 shadow-card sm:max-w-sm transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            historyDrawerOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
          onClick={(e) => e.stopPropagation()}
        >
          {/* Sidebar Header */}
          <div className="flex items-center justify-between border-b border-bronze-400/20 px-4 py-3.5">
            <div>
              <h2 className="font-display text-lg font-bold leading-tight text-ink-900">
                {activeAccount.account.name} · Strategist
              </h2>
              <p className="text-[11px] text-ink-500">
                Swipe left to close · Chats &amp; Memory
              </p>
            </div>
            <button
              type="button"
              onClick={onCloseHistoryDrawer}
              aria-label="Close history sidebar"
              className="rounded-lg p-1.5 text-ink-500 hover:bg-vellum-300 hover:text-ink-900"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

            {/* Prominent + New Chat CTA & Section Switcher */}
            <div className="space-y-2.5 border-b border-bronze-400/15 px-4 py-3">
              <button
                type="button"
                onClick={startNewChatSession}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-bronze-600 px-3 py-2 text-xs font-semibold text-vellum-50 shadow-sm transition hover:bg-bronze-700"
              >
                <Plus className="h-3.5 w-3.5" /> New chat
              </button>

              <div className="grid grid-cols-2 gap-1 rounded-xl border border-bronze-400/25 bg-vellum-200 p-1">
                <button
                  type="button"
                  onClick={() => setSidebarTab('history')}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-[11px] font-semibold transition ${
                    sidebarTab === 'history'
                      ? 'bg-vellum-100 text-ink-900 shadow-sm'
                      : 'text-ink-500 hover:text-ink-900'
                  }`}
                >
                  <History className="h-3.5 w-3.5" />
                  <span>Chats ({sessions.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSidebarTab('memory')}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-[11px] font-semibold transition ${
                    sidebarTab === 'memory'
                      ? 'bg-vellum-100 text-bronze-700 shadow-sm'
                      : 'text-ink-500 hover:text-ink-900'
                  }`}
                >
                  <Brain className="h-3.5 w-3.5" />
                  <span>Memory ({memories.length})</span>
                </button>
              </div>
            </div>

            {/* Sidebar Body */}
            <div className="flex-1 overflow-y-auto px-3 py-3">
              {sidebarTab === 'history' ? (
                <div className="space-y-1.5">
                  {sessions.map((sess) => {
                    const isActive = sess.id === activeSessionId;
                    const isEditing = editingSessionId === sess.id;
                    return (
                      <div
                        key={sess.id}
                        onClick={() => {
                          if (!isEditing) switchSession(sess.id);
                        }}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && !isEditing) switchSession(sess.id);
                        }}
                        className={`flex cursor-pointer items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-xs transition ${
                          isActive
                            ? 'border-bronze-500/45 bg-vellum-300/75 font-semibold text-ink-900'
                            : 'border-bronze-400/20 bg-vellum-200/60 text-ink-700 hover:bg-vellum-50'
                        }`}
                      >
                        {isEditing ? (
                          <div className="flex flex-1 items-center gap-1" onClick={(e) => e.stopPropagation()}>
                            <input
                              type="text"
                              value={editingTitle}
                              onChange={(e) => setEditingTitle(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') void handleRenameSession(sess.id);
                                if (e.key === 'Escape') setEditingSessionId(null);
                              }}
                              autoFocus
                              className="min-w-0 flex-1 rounded-lg border border-bronze-400/40 bg-vellum-100 px-2 py-1 text-xs font-medium text-ink-900 focus:border-bronze-600 focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => void handleRenameSession(sess.id)}
                              title="Save title"
                              className="rounded p-1 text-[#265B3E] hover:bg-[#EEF5F0]"
                            >
                              <Check className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingSessionId(null)}
                              title="Cancel"
                              className="rounded p-1 text-ink-400 hover:bg-vellum-300"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ) : (
                          <>
                            <div className="flex min-w-0 items-center gap-2">
                              <MessageSquare className="h-3.5 w-3.5 shrink-0 text-bronze-600" />
                              <span className="truncate">{sess.title}</span>
                              {typeof sess.message_count === 'number' && (
                                <span className="shrink-0 text-[10px] text-ink-400">
                                  ({sess.message_count})
                                </span>
                              )}
                            </div>
                            <div className="flex shrink-0 items-center gap-0.5">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setEditingSessionId(sess.id);
                                  setEditingTitle(sess.title);
                                }}
                                title="Rename session"
                                className="rounded p-1 text-ink-400 hover:bg-vellum-300 hover:text-ink-900"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={(e) => removeSession(sess.id, e)}
                                title="Delete session"
                                className="rounded p-1 text-ink-400 hover:bg-[#FFF1F2] hover:text-[#9F1239]"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="space-y-3">
                  <p className="px-1 text-[10px] text-ink-500">
                    Shared across all chat sessions · FTS5 + Semantic retrieval
                  </p>
                  {memories.length === 0 ? (
                    <p className="px-1 text-[11px] italic text-ink-500">
                      No active goals saved yet. Mention targets in chat or add below.
                    </p>
                  ) : (
                    <div className="space-y-1.5">
                      {memories.map((m) => (
                        <div
                          key={m.id}
                          className="flex items-start justify-between gap-2 rounded-xl border border-bronze-400/20 bg-vellum-200/70 px-2.5 py-2 text-[11px]"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span
                                className={`rounded border px-1.5 py-0.5 text-[9px] font-bold uppercase ${
                                  MEMORY_CATEGORY_STYLE[m.category] || MEMORY_CATEGORY_STYLE.goal
                                }`}
                              >
                                {m.category}
                              </span>
                              {m.reinforcement_count > 1 && (
                                <span className="text-[9px] font-semibold text-ink-400">
                                  ×{m.reinforcement_count}
                                </span>
                              )}
                            </div>
                            <div className="mt-0.5 font-medium text-ink-900">{m.summary}</div>
                            {m.detail && <div className="text-[10px] text-ink-500">{m.detail}</div>}
                          </div>
                          <div className="flex shrink-0 items-center gap-0.5">
                            <button
                              type="button"
                              onClick={() => handleCompleteMemory(m.id)}
                              title="Mark completed"
                              className="rounded p-1 text-ink-400 hover:bg-[#EEF5F0] hover:text-[#265B3E]"
                            >
                              <BookmarkCheck className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteMemory(m.id)}
                              title="Delete memory"
                              className="rounded p-1 text-ink-400 hover:bg-[#FFF1F2] hover:text-[#9F1239]"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  <form onSubmit={handleAddMemory} className="space-y-1.5 border-t border-bronze-400/15 pt-2.5">
                    <div className="flex items-center gap-1.5">
                      <select
                        value={newMemCat}
                        onChange={(e) => setNewMemCat(e.target.value as MemoryCategory)}
                        className="rounded-lg border border-bronze-400/25 bg-vellum-200 px-2 py-1.5 text-[11px] font-semibold text-ink-700 focus:outline-none"
                      >
                        <option value="goal">Goal</option>
                        <option value="constraint">Rule</option>
                        <option value="inventory">Inventory</option>
                        <option value="decision">Decision</option>
                      </select>
                      <button
                        type="submit"
                        disabled={savingMem || !newMemText.trim()}
                        className="ml-auto inline-flex items-center gap-1 rounded-lg bg-bronze-600 px-2.5 py-1.5 text-[11px] font-semibold text-vellum-50 hover:bg-bronze-700 disabled:bg-vellum-300"
                      >
                        <Plus className="h-3.5 w-3.5" /> Save Memory
                      </button>
                    </div>
                    <input
                      type="text"
                      value={newMemText}
                      onChange={(e) => setNewMemText(e.target.value)}
                      placeholder="Save a persistent goal or rule..."
                      className="w-full rounded-lg border border-bronze-400/25 bg-vellum-200/70 px-2.5 py-1.5 text-[11px] text-ink-900 placeholder:text-ink-400 focus:border-bronze-500 focus:outline-none"
                    />
                  </form>
                </div>
              )}
            </div>
          </aside>
        </div>

      {/* Main Conversation Stream or Clean Minimal Empty Screen */}
      <div ref={scrollContainerRef} className="min-h-0 flex-1 overflow-y-auto px-2 py-2 sm:px-4">
        {loadingHistory ? (
          <div className="flex h-48 items-center justify-center text-ink-500">
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            <span className="text-xs">Loading session...</span>
          </div>
        ) : historyError ? (
          <div className="flex h-48 flex-col items-center justify-center gap-2.5 text-center">
            <span className="text-xs font-medium text-ink-500">{historyError}</span>
            <button
              type="button"
              onClick={() => loadSessionAndState(activeSessionId)}
              className="rounded-xl border border-bronze-400/35 bg-vellum-100 px-3.5 py-1.5 text-xs font-semibold text-bronze-700 hover:bg-vellum-300"
            >
              Retry loading session
            </button>
          </div>
        ) : messages.length === 0 ? (
          <div className="mx-auto my-auto flex max-w-xl flex-col items-center justify-center py-4 sm:py-12 text-center">
            <div className="mb-3.5 flex h-11 w-11 items-center justify-center rounded-2xl border border-bronze-400/35 bg-vellum-100 shadow-parchment">
              <Sparkles className="h-5 w-5 text-bronze-600" />
            </div>

            {/* Dynamic Account-Name Greeting (zero hardcoded personal name) */}
            <h1 className="font-display text-2xl font-bold tracking-wide text-ink-900 sm:text-3xl">
              Ask away, {activeAccount.account.name}
            </h1>

            {/* Compact Status Pills only (Castle, ToK, Memories) */}
            <div className="mt-2.5 flex flex-wrap items-center justify-center gap-1.5">
              <span className="rounded-full border border-bronze-400/25 bg-vellum-100 px-2.5 py-0.5 text-[11px] font-semibold text-ink-700">
                Castle {activeAccount.account.castle_level}
              </span>
              <span className="rounded-full border border-bronze-400/25 bg-vellum-100 px-2.5 py-0.5 text-[11px] font-semibold text-ink-700">
                ToK {activeAccount.account.tok_level}
              </span>
              <button
                type="button"
                onClick={() => {
                  setSidebarTab('memory');
                  onOpenHistoryDrawer();
                }}
                className="rounded-full border border-bronze-400/30 bg-vellum-100 px-2.5 py-0.5 text-[11px] font-semibold text-bronze-700 hover:bg-vellum-300/60"
              >
                {memories.length} Memories
              </button>
              {plans.filter((p) => p.status === 'active').length > 0 && (
                <button
                  type="button"
                  onClick={onOpenPlansTab}
                  className="rounded-full border border-[#4D7A5E]/30 bg-[#EEF5F0] px-2.5 py-0.5 text-[11px] font-semibold text-[#265B3E] hover:opacity-90"
                >
                  {plans.filter((p) => p.status === 'active').length} Active Plan
                  {plans.filter((p) => p.status === 'active').length > 1 ? 's' : ''}
                </button>
              )}
            </div>

            {/* Just 2 Clean Starter Prompts */}
            <div className="mt-8 w-full space-y-2.5 text-left">
              {STARTER_PROMPTS.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.label}
                    onClick={() => sendMessage(item.text)}
                    className="group flex w-full items-center gap-3.5 rounded-2xl border border-bronze-400/25 bg-vellum-100 px-4 py-3.5 text-left transition hover:border-bronze-500/45 hover:bg-vellum-300/50"
                  >
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-vellum-200 text-bronze-700 group-hover:bg-vellum-100">
                      <Icon className="h-4 w-4" />
                    </span>
                    <span className="text-sm font-medium text-ink-800 group-hover:text-ink-900">
                      {item.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="mx-auto max-w-3xl space-y-6 pb-4">
            {messages.map((msg, idx) => {
              const isLastAssistant =
                msg.role === 'assistant' && idx === messages.length - 1;
              let tools: ToolActionRecord[] = [];
              if (msg.tool_actions_json) {
                try {
                  tools = JSON.parse(msg.tool_actions_json);
                } catch {}
              }

              const mentioned =
                msg.role === 'assistant'
                  ? immortalsKb
                      .filter(
                        (im) =>
                          im.name.length >= 4 &&
                          msg.content.toLowerCase().includes(im.name.toLowerCase())
                      )
                      .slice(0, 6)
                  : [];
              const lowerMsg = msg.role === 'assistant' ? msg.content.toLowerCase() : '';
              const mentionedItems =
                msg.role === 'assistant'
                  ? itemsKb
                      .filter((it) => {
                        const base = it.name.replace(/\s*\([^)]*\)\s*/g, '').trim().toLowerCase();
                        return base.length >= 4 && lowerMsg.includes(base);
                      })
                      .slice(0, 4)
                  : [];
              const mentionedSkins =
                msg.role === 'assistant'
                  ? cosmeticsKb
                      .filter(
                        (c) =>
                          Boolean(c.image_path) &&
                          c.name.length >= 5 &&
                          lowerMsg.includes(c.name.toLowerCase())
                      )
                      .slice(0, 4)
                  : [];
              const mentionedSkills =
                msg.role === 'assistant'
                  ? tokSkillsKb
                      .filter(
                        (sk) =>
                          Boolean(sk.icon_path) &&
                          sk.name.length >= 4 &&
                          lowerMsg.includes(sk.name.toLowerCase())
                      )
                      .slice(0, 4)
                  : [];

              if (msg.role === 'user') {
                return (
                  <div key={msg.id} className="flex justify-end">
                    <div className="max-w-[85%] rounded-2xl rounded-br-sm bg-vellum-300 px-4 py-3 text-sm leading-relaxed text-ink-900 shadow-parchment whitespace-pre-wrap">
                      {msg.image_data_url && (
                        <img
                          src={msg.image_data_url}
                          alt="Uploaded game screenshot"
                          className="mb-2.5 max-h-56 rounded-xl border border-bronze-400/25 object-contain"
                        />
                      )}
                      {msg.content}
                    </div>
                  </div>
                );
              }

              const toolsOpen = expandedToolsMsgId === msg.id;
              const memSavedCount = tools.filter((t) => t.tool === 'upsert_memory' && t.mutated).length;
              const inlinePlans = plansByMsgId[msg.id] || [];

              return (
                <div
                  key={msg.id}
                  ref={isLastAssistant ? lastAssistantRef : undefined}
                  className="space-y-2.5 scroll-mt-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-bronze-700">
                      <Sparkles className="h-3.5 w-3.5" />
                      <span>Norheim Strategist</span>
                      {tools.length > 0 && (
                        <button
                          onClick={() => setExpandedToolsMsgId(toolsOpen ? null : msg.id)}
                          className="inline-flex items-center gap-1 rounded-full border border-bronze-400/25 bg-vellum-100 px-2 py-0.5 text-[10px] font-medium text-ink-500 hover:text-ink-900"
                        >
                          <ShieldCheck className="h-3 w-3 text-[#2E7D52]" />
                          {tools.length} verified check{tools.length > 1 ? 's' : ''}
                          {toolsOpen ? (
                            <ChevronDown className="h-2.5 w-2.5" />
                          ) : (
                            <ChevronRight className="h-2.5 w-2.5" />
                          )}
                        </button>
                      )}
                      {memSavedCount > 0 && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-[#4D7A5E]/30 bg-[#EEF5F0] px-2 py-0.5 text-[10px] font-semibold text-[#265B3E]">
                          <Brain className="h-2.5 w-2.5" />
                          Memory updated
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => copyMessage(msg)}
                      title="Copy reply"
                      className="inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[10px] font-medium text-ink-400 hover:bg-vellum-300/60 hover:text-ink-900"
                    >
                      {copiedMsgId === msg.id ? (
                        <>
                          <Check className="h-3 w-3 text-[#2E7D52]" /> Copied
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" /> Copy
                        </>
                      )}
                    </button>
                  </div>

                  {toolsOpen && tools.length > 0 && (
                    <div className="rounded-xl border border-bronze-400/20 bg-vellum-100 px-3 py-2 text-[11px] text-ink-700 space-y-1">
                      {tools.map((t, idx) => (
                        <div key={idx} className="flex items-center justify-between gap-2">
                          <span className="font-mono text-bronze-700">{t.tool}</span>
                          <span className="truncate text-ink-500">{t.resultSummary}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="pl-0.5">
                    <MarkdownView content={msg.content} />
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => copyMessage(msg)}
                      className="inline-flex items-center gap-1 rounded-lg border border-bronze-400/20 bg-vellum-100 px-2 py-0.5 text-[10px] font-medium text-ink-500 hover:bg-vellum-300/60 hover:text-ink-900"
                    >
                      {copiedMsgId === msg.id ? (
                        <>
                          <Check className="h-3 w-3 text-[#2E7D52]" /> Copied
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" /> Copy reply
                        </>
                      )}
                    </button>
                  </div>

                  {/* Live Interactive Plan Preview Card generated inside Chat */}
                  {inlinePlans.map((plan) => {
                    const done = plan.stages.filter((s) => s.completed).length;
                    return (
                      <div
                        key={plan.id}
                        className="rounded-2xl border border-bronze-500/35 bg-vellum-100 p-3.5 shadow-parchment space-y-2.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <ClipboardList className="h-4 w-4 text-bronze-600" />
                            <div>
                              <div className="font-display text-xs font-bold text-ink-900">
                                {plan.title}
                              </div>
                              <div className="text-[10px] text-ink-500">
                                {done}/{plan.stages.length} stages completed
                                {plan.target_date ? ` · Target ${plan.target_date}` : ''}
                              </div>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={onOpenPlansTab}
                            className="inline-flex items-center gap-1 rounded-lg border border-bronze-400/30 bg-vellum-200 px-2.5 py-1 text-[10px] font-bold text-bronze-700 hover:bg-vellum-300"
                          >
                            Open Plans <ArrowUpRight className="h-3 w-3" />
                          </button>
                        </div>

                        {plan.resources.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {plan.resources.map((r, idx) => (
                              <span
                                key={idx}
                                className="rounded-md border border-bronze-400/20 bg-vellum-200 px-2 py-0.5 text-[10px] font-medium text-ink-700"
                              >
                                <strong>{r.label}:</strong> {r.have}
                                {r.target ? ` -> ${r.target}` : ''}
                              </span>
                            ))}
                          </div>
                        )}

                        <div className="space-y-1.5">
                          {plan.stages.map((st) => (
                            <button
                              key={st.id}
                              type="button"
                              onClick={() => toggleInlinePlanStage(plan.id, st.id, !st.completed)}
                              className="flex w-full items-start gap-2 rounded-xl border border-bronze-400/20 bg-vellum-200/60 px-2.5 py-1.5 text-left text-[11px] hover:bg-vellum-50"
                            >
                              {st.completed ? (
                                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#2E7D52]" />
                              ) : (
                                <Circle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-bronze-600" />
                              )}
                              <div className="min-w-0 flex-1">
                                <span className={st.completed ? 'line-through text-ink-400' : 'font-semibold text-ink-900'}>
                                  {st.phase}
                                </span>
                                {st.chest_budget && (
                                  <span className="ml-2 text-[10px] text-bronze-700">
                                    [{st.chest_budget}]
                                  </span>
                                )}
                              </div>
                            </button>
                          ))}
                        </div>
                      </div>
                    );
                  })}

                  {mentioned.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                      {mentioned.map((imm) => (
                        <button
                          key={imm.id}
                          onClick={() => onSelectImmortal(imm)}
                          className="inline-flex items-center gap-1.5 rounded-full border border-bronze-400/30 bg-vellum-100 px-2.5 py-1 text-[11px] font-semibold text-ink-900 transition hover:border-bronze-500 hover:bg-vellum-300/60"
                        >
                          {imm.portrait_path && (
                            <img
                              src={imm.portrait_path}
                              alt={imm.name}
                              className="h-4 w-4 rounded-full object-cover"
                            />
                          )}
                          <span>{imm.name}</span>
                        </button>
                      ))}
                    </div>
                  )}

                  {(mentionedItems.length > 0 || mentionedSkills.length > 0 || mentionedSkins.length > 0) && (
                    <div className="space-y-2 pt-1">
                      {(mentionedItems.length > 0 || mentionedSkills.length > 0) && (
                        <div className="flex flex-wrap items-center gap-1.5">
                          {mentionedItems.map((it) => (
                            <div
                              key={`it-${it.id}`}
                              title={it.usage}
                              className="inline-flex items-center gap-1.5 rounded-xl border border-bronze-400/25 bg-vellum-100 px-2.5 py-1 text-[11px] text-ink-800"
                            >
                              {it.icon_path && (
                                <img
                                  src={it.icon_path}
                                  alt={it.name}
                                  className="h-4 w-4 rounded object-contain"
                                />
                              )}
                              <span className="font-semibold">{it.name}</span>
                              <span className="text-[10px] text-ink-500">
                                ({it.carryover_status === 'carries_over' ? 'Carries' : 'Expires'})
                              </span>
                            </div>
                          ))}
                          {mentionedSkills.map((sk) => (
                            <div
                              key={`sk-${sk.id}`}
                              title={sk.description}
                              className="inline-flex items-center gap-1.5 rounded-xl border border-bronze-400/25 bg-vellum-100 px-2.5 py-1 text-[11px] text-ink-800"
                            >
                              {sk.icon_path && (
                                <img
                                  src={sk.icon_path}
                                  alt={sk.name}
                                  className="h-4 w-4 rounded-full object-cover"
                                />
                              )}
                              <span className="font-semibold">{sk.name}</span>
                              <span className="text-[10px] text-bronze-700">ToK Lv {sk.unlock_level}</span>
                            </div>
                          ))}
                        </div>
                      )}

                      {mentionedSkins.length > 0 && (
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                          {mentionedSkins.map((skin) => (
                            <div
                              key={`skin-${skin.id}`}
                              className="flex items-center gap-2.5 rounded-xl border border-bronze-400/30 bg-vellum-100 p-2 text-xs shadow-sm"
                            >
                              {skin.image_path && (
                                <img
                                  src={skin.image_path}
                                  alt={skin.name}
                                  className="h-12 w-16 shrink-0 rounded-lg border border-bronze-400/20 object-cover"
                                />
                              )}
                              <div className="min-w-0">
                                <div className="truncate font-display text-xs font-bold text-ink-900">
                                  {skin.name}
                                </div>
                                <div className="text-[10px] font-semibold text-bronze-700">
                                  {skin.gives_combat_stats ? 'Grants Combat Stats' : 'Cosmetic'}
                                </div>
                                <div className="line-clamp-2 text-[10px] text-ink-600">
                                  {skin.stats_summary}
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}

            {/* Compact Single-Line Animated Thinking Ticker */}
            {loading && (() => {
              const doneCount = streamLog.filter((s) => s.done).length;
              const activeStep = [...streamLog].reverse().find((s) => !s.done);
              const lastDone = [...streamLog].reverse().find((s) => s.done);
              const displayLabel = activeStep?.label || streamPhase || lastDone?.label || 'Thinking...';
              return (
                <div className="rounded-2xl border border-bronze-400/25 bg-vellum-100 px-3.5 py-2.5 shadow-parchment">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="relative flex h-6 w-6 shrink-0 items-center justify-center">
                        <span className="absolute inset-0 animate-spin rounded-full border-2 border-bronze-400/25 border-t-bronze-600" />
                        <Sparkles className="h-3 w-3 animate-pulse text-bronze-700" />
                      </div>
                      <span
                        key={displayLabel}
                        className="truncate text-xs font-semibold text-ink-900 transition-all duration-300"
                      >
                        {displayLabel}
                      </span>
                    </div>

                    {doneCount > 0 && (
                      <span
                        key={doneCount}
                        className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#4D7A5E]/35 bg-[#EEF5F0] px-2 py-0.5 text-[10px] font-bold text-[#265B3E] transition-all duration-300"
                      >
                        <Check className="h-3 w-3 text-[#2E7D52]" />
                        <span>{doneCount}</span>
                      </span>
                    )}
                  </div>
                  <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-vellum-300">
                    <div className="h-full w-2/3 animate-pulse rounded-full bg-gradient-to-r from-bronze-500 via-[#D97706] to-bronze-600" />
                  </div>
                </div>
              );
            })()}
            <div ref={scrollEndRef} />
          </div>
        )}
      </div>

      {/* Bottom Clean Gemini-Style Composer Pill */}
      <div className="shrink-0 mx-auto w-full max-w-3xl bg-vellum-200/95 pb-2 pt-2">
        {imagePreview && (
          <div className="mb-2 flex items-center gap-2.5 px-2">
            <div className="relative">
              <img
                src={imagePreview}
                alt="Preview"
                className="h-14 w-14 rounded-xl border border-bronze-500/40 object-cover"
              />
              <button
                onClick={() => {
                  setImagePreview(null);
                  setImageMime(null);
                }}
                aria-label="Remove image"
                className="absolute -right-1.5 -top-1.5 rounded-full bg-ink-900 p-0.5 text-vellum-50"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
            <span className="text-xs text-ink-500">
              Screenshot attached — ready for tooltip verification, chest analysis, or stat sync
            </span>
          </div>
        )}

        <div className="flex items-end gap-2 rounded-3xl border border-bronze-400/35 bg-vellum-100 px-3 py-2 shadow-parchment focus-within:border-bronze-500">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleImageSelect}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            title="Attach or paste (Ctrl+V) game screenshot or (i) currency tooltip"
            className="mb-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-ink-500 transition hover:bg-vellum-300/70 hover:text-ink-900"
          >
            <ImagePlus className="h-4 w-4" />
          </button>

          <textarea
            ref={textareaRef}
            rows={1}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onPaste={handlePaste}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                e.preventDefault();
                sendMessage();
              }
            }}
            placeholder={`Ask ${activeAccount.account.name}'s Strategist... (Enter for new line)`}
            className="max-h-40 flex-1 resize-none bg-transparent py-2 text-sm text-ink-900 placeholder:text-ink-400 focus:outline-none"
          />

          <button
            type="button"
            onClick={() => sendMessage()}
            disabled={loading || (!input.trim() && !imagePreview)}
            aria-label="Send message"
            className="mb-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-bronze-600 text-vellum-50 transition hover:bg-bronze-700 disabled:bg-vellum-300 disabled:text-ink-400"
          >
            <Send className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
