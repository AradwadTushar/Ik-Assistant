'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Calendar,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  Coins,
  Edit3,
  MessageSquarePlus,
  Plus,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import type {
  AccountFullState,
  CarryoverStatus,
  ChronicleChapterKB,
  CosmeticKB,
  EventCatalogItem,
  EventCurrencyRule,
  ItemKB,
  ServerClock,
  ShopKB,
  SystemKB,
} from '@/lib/types';
import {
  computeLiveServerAgeSeconds,
  computeServerBirthDateUtc,
  formatServerAge,
  IK_EVENT_SCHEDULE_RULES,
  projectServerWeekEvents,
  type EventScheduleRule,
  type ProjectedEventSpan,
} from '@/lib/events-schedule';
import { toBullets } from './theme';

interface EventsTabProps {
  activeAccount: AccountFullState;
  currencies: EventCurrencyRule[];
  eventsCatalog: EventCatalogItem[];
  onRefresh: () => Promise<void>;
  onOpenChatWithPrompt: (prompt: string) => void;
}

const EVENT_CAT_BAR_STYLE: Record<EventScheduleRule['category'], string> = {
  Progression: 'border-[#B45309]/40 bg-[#FDE6C4] text-[#78350F]',
  PvP: 'border-[#B83830]/40 bg-[#FCE2E0] text-[#7F1D1D]',
  'Alliance Co-op': 'border-[#2563EB]/35 bg-[#DBEAFE] text-[#1E3A8A]',
  'Wheel / Gacha': 'border-[#7C3AED]/35 bg-[#EDE9FE] text-[#4C1D95]',
  Festival: 'border-[#0D9488]/35 bg-[#CCFBF1] text-[#134E4A]',
  'PvE Challenge': 'border-[#4D7A5E]/35 bg-[#DCFCE7] text-[#14532D]',
};

function formatColHeader(d: Date): { dow: string; md: string; iso: string } {
  const dow = d.toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' });
  const md = `${d.getUTCMonth() + 1}/${d.getUTCDate()}`;
  return { dow, md, iso: d.toISOString().slice(0, 10) };
}

export function EventsTab({
  activeAccount,
  currencies,
  eventsCatalog,
  onRefresh,
  onOpenChatWithPrompt,
}: EventsTabProps) {
  const [viewMode, setViewMode] = useState<'calendar' | 'guide' | 'currencies' | 'decorations'>('calendar');

  // Editable server age clocks
  const [serverClocks, setServerClocks] = useState<ServerClock[]>([]);
  const [selectedServer, setSelectedServer] = useState<number>(activeAccount.account.server_number || 590);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [weekOffset, setWeekOffset] = useState<number>(0);
  const [selectedSpan, setSelectedSpan] = useState<ProjectedEventSpan | null>(null);
  const detailCardRef = useRef<HTMLElement | null>(null);
  const shouldScrollDetailRef = useRef(false);

  useEffect(() => {
    if (!selectedSpan || !shouldScrollDetailRef.current) return;
    shouldScrollDetailRef.current = false;
    const id = requestAnimationFrame(() => {
      detailCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    return () => cancelAnimationFrame(id);
  }, [selectedSpan]);

  const [editingClock, setEditingClock] = useState(false);
  const [editServerNum, setEditServerNum] = useState('');
  const [editAgeText, setEditAgeText] = useState('');
  const [editSeasonLabel, setEditSeasonLabel] = useState('');
  const [clockError, setClockError] = useState('');

  const [currencySearch, setCurrencySearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | CarryoverStatus>('all');
  const [eventGuideQuery, setEventGuideQuery] = useState('');
  const [collapsedEvents, setCollapsedEvents] = useState<Record<string, boolean>>({});
  const [collapsedCurrencies, setCollapsedCurrencies] = useState<Record<string, boolean>>({});
  const [chroniclesOpen, setChroniclesOpen] = useState(true);
  const [itemsOpen, setItemsOpen] = useState(true);
  const [itemsKb, setItemsKb] = useState<ItemKB[]>([]);
  const [chroniclesKb, setChroniclesKb] = useState<ChronicleChapterKB[]>([]);
  const [cosmeticsKb, setCosmeticsKb] = useState<CosmeticKB[]>([]);
  const [systemsKb, setSystemsKb] = useState<SystemKB[]>([]);
  const [shopsKb, setShopsKb] = useState<ShopKB[]>([]);
  const [decorQuery, setDecorQuery] = useState('');
  const [collapsedDecor, setCollapsedDecor] = useState<Record<string, boolean>>({});
  const [systemsOpen, setSystemsOpen] = useState(true);
  const [shopsOpen, setShopsOpen] = useState(true);

  useEffect(() => {
    let active = true;
    fetch('/api/kb')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!active || !d) return;
        if (Array.isArray(d.items)) setItemsKb(d.items);
        if (Array.isArray(d.chronicles)) setChroniclesKb(d.chronicles);
        if (Array.isArray(d.cosmetics)) setCosmeticsKb(d.cosmetics);
        if (Array.isArray(d.systems)) setSystemsKb(d.systems);
        if (Array.isArray(d.shops)) setShopsKb(d.shops);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  // Wallet Editor Modal
  const [editingWallet, setEditingWallet] = useState(false);
  const [gems, setGems] = useState('');
  const [grails, setGrails] = useState('');
  const [tokensLight, setTokensLight] = useState('');
  const [stones, setStones] = useState('');
  const [soulCrystals, setSoulCrystals] = useState('');

  // Verify Tooltip Currency Modal
  const [showAddRule, setShowAddRule] = useState(false);
  const [newCurrName, setNewCurrName] = useState('');
  const [newEventName, setNewEventName] = useState('');
  const [newStatus, setNewStatus] = useState<'carries_over' | 'expires'>('expires');
  const [newCapNotes, setNewCapNotes] = useState('');
  const [newStratNotes, setNewStratNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const loadServers = async () => {
    const res = await fetch('/api/servers');
    if (res.ok) {
      const json = await res.json();
      setServerClocks(json.servers || []);
    }
  };

  useEffect(() => {
    loadServers();
  }, []);

  useEffect(() => {
    setSelectedServer(activeAccount.account.server_number || 590);
  }, [activeAccount.account.server_number]);

  // Tick live server age clock cleanly every second
  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const activeClock = useMemo<ServerClock>(() => {
    const found = serverClocks.find((s) => s.server_number === selectedServer);
    if (found) return found;
    return {
      id: 0,
      server_number: selectedServer,
      server_age_seconds: 30 * 86400,
      anchor_utc: new Date().toISOString(),
      season_label: 'Custom Server (Edit DD HH:MM:SS)',
      notes: '',
      updated_at: '',
    };
  }, [serverClocks, selectedServer]);

  const liveAgeText = useMemo(
    () => formatServerAge(computeLiveServerAgeSeconds(activeClock, nowMs)),
    [activeClock, nowMs]
  );

  const serverBirthDate = useMemo(
    () => computeServerBirthDateUtc(activeClock).toISOString().slice(0, 10),
    [activeClock]
  );

  const weekView = useMemo(
    () => projectServerWeekEvents(activeClock, weekOffset, nowMs),
    [activeClock, weekOffset, nowMs]
  );

  const weekDayHeaders = useMemo(() => {
    return Array.from({ length: 7 }, (_, idx) => {
      const d = new Date(weekView.weekStart.getTime() + idx * 86400000);
      return formatColHeader(d);
    });
  }, [weekView.weekStart]);

  const todayIso = new Date(nowMs).toISOString().slice(0, 10);

  const openClockEditor = (targetSrv?: number) => {
    const srv = targetSrv ?? selectedServer;
    const found = serverClocks.find((s) => s.server_number === srv);
    setEditServerNum(String(srv));
    setEditAgeText(
      found
        ? formatServerAge(computeLiveServerAgeSeconds(found, Date.now()))
        : '30D 00:00:00'
    );
    setEditSeasonLabel(found?.season_label || 'Preparation / Season 1');
    setClockError('');
    setEditingClock(true);
  };

  const saveServerClock = async (e: React.FormEvent) => {
    e.preventDefault();
    setClockError('');
    const num = Number(editServerNum);
    if (!Number.isFinite(num) || num <= 0) {
      setClockError('Enter a valid positive server number (e.g. 590, 591, 592).');
      return;
    }
    setSaving(true);
    try {
      const res = await fetch('/api/servers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          server_number: num,
          server_age_text: editAgeText.trim(),
          season_label: editSeasonLabel.trim(),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setClockError(json.error || 'Failed to save server clock.');
        return;
      }
      await loadServers();
      setSelectedServer(num);
      setEditingClock(false);
    } finally {
      setSaving(false);
    }
  };

  const filteredCurrencies = useMemo(() => {
    const q = currencySearch.trim().toLowerCase();
    return currencies.filter((c) => {
      if (statusFilter !== 'all' && c.carryover_status !== statusFilter) return false;
      if (!q) return true;
      return (
        c.currency_name.toLowerCase().includes(q) ||
        c.event_name.toLowerCase().includes(q) ||
        c.strategy_notes.toLowerCase().includes(q)
      );
    });
  }, [currencies, currencySearch, statusFilter]);

  const filteredGuideEvents = useMemo(() => {
    const q = eventGuideQuery.trim().toLowerCase();
    if (!q) return eventsCatalog;
    return eventsCatalog.filter(
      (ev) =>
        ev.name.toLowerCase().includes(q) ||
        ev.category.toLowerCase().includes(q) ||
        ev.paid_vs_free.toLowerCase().includes(q)
    );
  }, [eventsCatalog, eventGuideQuery]);

  const openWalletEditor = () => {
    setGems(String(activeAccount.account.gems));
    setGrails(String(activeAccount.account.eternal_grails));
    setTokensLight(String(activeAccount.account.tokens_of_light));
    setStones(String(activeAccount.account.philosopher_stones));
    setSoulCrystals(String(activeAccount.account.soul_crystals));
    setEditingWallet(true);
  };

  const saveWallet = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await fetch('/api/accounts', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          account: activeAccount.account.name,
          updates: {
            gems: Number(gems) || 0,
            eternal_grails: Number(grails) || 0,
            tokens_of_light: Number(tokensLight) || 0,
            philosopher_stones: Number(stones) || 0,
            soul_crystals: Number(soulCrystals) || 0,
          },
          reason: 'Updated permanent currency wallet from Events tab',
        }),
      });
      setEditingWallet(false);
      await onRefresh();
    } finally {
      setSaving(false);
    }
  };

  const saveCurrencyRule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCurrName.trim() || !newEventName.trim()) return;
    setSaving(true);
    try {
      await fetch('/api/currencies', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          currency_name: newCurrName.trim(),
          event_name: newEventName.trim(),
          carryover_status: newStatus,
          f2p_cap_notes: newCapNotes.trim(),
          strategy_notes: newStratNotes.trim(),
        }),
      });
      setNewCurrName('');
      setNewEventName('');
      setNewCapNotes('');
      setNewStratNotes('');
      setShowAddRule(false);
      await onRefresh();
    } finally {
      setSaving(false);
    }
  };

  const acc = activeAccount.account;
  const serverChoices = Array.from(
    new Set([590, 591, ...serverClocks.map((s) => s.server_number), acc.server_number])
  ).sort((a, b) => a - b);

  return (
    <div className="mx-auto max-w-5xl space-y-5 pb-10">
      {/* Page Title */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-bold text-ink-900">
            Events, Server Clock & Currencies
          </h1>
          <p className="text-xs text-ink-500">
            Server-age event calendar (DD HH:MM:SS), verified guides & carryover registry
          </p>
        </div>

        <button
          onClick={() => setShowAddRule(true)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-bronze-600 px-3.5 py-2 text-xs font-semibold text-vellum-50 hover:bg-bronze-700"
        >
          <Plus className="h-3.5 w-3.5" /> Verify Currency from (i)
        </button>
      </div>

      {/* Permanent Account Wallet */}
      <section className="rounded-2xl border border-bronze-400/25 bg-vellum-100 p-4 shadow-parchment space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-display text-sm font-bold text-ink-900">
              {acc.name} Permanent Resource Wallet
            </h2>
            <p className="text-[11px] text-ink-500">
              Synced automatically across chat & manual updates
            </p>
          </div>
          <button
            onClick={openWalletEditor}
            className="inline-flex items-center gap-1.5 rounded-xl border border-bronze-400/30 bg-vellum-200/80 px-3 py-1.5 text-xs font-semibold text-ink-700 hover:bg-vellum-300"
          >
            <Edit3 className="h-3.5 w-3.5" /> Update Wallet
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
          {[
            { label: 'Gems', value: acc.gems, icon: '/images/icons/gem.png' },
            { label: 'Eternal Grails', value: acc.eternal_grails, icon: '/images/icons/eternal_grail.png' },
            { label: 'Tokens of Light', value: acc.tokens_of_light, icon: '/images/icons/redeem_icon.png' },
            { label: "Philosopher's Stones", value: acc.philosopher_stones, icon: '/images/icons/philosopher_s_stone.png' },
            { label: 'Soul Crystals', value: acc.soul_crystals, icon: '/images/icons/soul_crystal.png' },
          ].map((item) => (
            <div
              key={item.label}
              className="flex items-center gap-2.5 rounded-xl border border-bronze-400/20 bg-vellum-200/60 px-3 py-2.5"
            >
              <img src={item.icon} alt="" className="h-7 w-7 shrink-0 object-contain" />
              <div className="min-w-0">
                <div className="truncate text-[10px] font-medium text-ink-500">{item.label}</div>
                <div className="text-sm font-bold text-ink-900">
                  {item.value.toLocaleString()}
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Sub-Navigation Toggle: Server Calendar | Event Guide | Currencies */}
      <div className="flex rounded-2xl border border-bronze-400/25 bg-vellum-100 p-1.5 shadow-parchment gap-1">
        <button
          onClick={() => setViewMode('calendar')}
          className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-bold transition ${
            viewMode === 'calendar'
              ? 'bg-bronze-600 text-vellum-50 shadow-parchment'
              : 'text-ink-600 hover:bg-vellum-200'
          }`}
        >
          <CalendarDays className="h-3.5 w-3.5" />
          <span>Calendar</span>
        </button>
        <button
          onClick={() => setViewMode('guide')}
          className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-bold transition ${
            viewMode === 'guide'
              ? 'bg-bronze-600 text-vellum-50 shadow-parchment'
              : 'text-ink-600 hover:bg-vellum-200'
          }`}
        >
          <BookOpen className="h-3.5 w-3.5" />
          <span>Events ({eventsCatalog.length})</span>
        </button>
        <button
          onClick={() => setViewMode('currencies')}
          className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-bold transition ${
            viewMode === 'currencies'
              ? 'bg-bronze-600 text-vellum-50 shadow-parchment'
              : 'text-ink-600 hover:bg-vellum-200'
          }`}
        >
          <Coins className="h-3.5 w-3.5" />
          <span>Currencies ({currencies.length})</span>
        </button>
        <button
          onClick={() => setViewMode('decorations')}
          className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-bold transition ${
            viewMode === 'decorations'
              ? 'bg-bronze-600 text-vellum-50 shadow-parchment'
              : 'text-ink-600 hover:bg-vellum-200'
          }`}
        >
          <Sparkles className="h-3.5 w-3.5" />
          <span>Castles & Decor ({cosmeticsKb.length})</span>
        </button>
      </div>

      {viewMode === 'calendar' && (
        <div className="space-y-4">
          {/* Live Server Age Clock Strip (Editable per Server ID) */}
          <section className="rounded-2xl border border-bronze-400/30 bg-vellum-100 p-4 shadow-parchment space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-ink-500">
                  Server:
                </span>
                {serverChoices.map((srv) => (
                  <button
                    key={srv}
                    onClick={() => {
                      setSelectedServer(srv);
                      setSelectedSpan(null);
                    }}
                    className={`rounded-full border px-3 py-1 text-xs font-bold transition ${
                      selectedServer === srv
                        ? 'border-bronze-600 bg-bronze-600 text-vellum-50'
                        : 'border-bronze-400/25 bg-vellum-200 text-ink-700 hover:bg-vellum-300'
                    }`}
                  >
                    #{srv}
                  </button>
                ))}
                <button
                  onClick={() => openClockEditor(selectedServer + 1)}
                  className="inline-flex items-center gap-1 rounded-full border border-dashed border-bronze-500/40 px-2.5 py-1 text-[11px] font-semibold text-bronze-700 hover:bg-vellum-200"
                >
                  <Plus className="h-3 w-3" /> Add Server
                </button>
              </div>

              <button
                onClick={() => openClockEditor(selectedServer)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-bronze-400/35 bg-vellum-200 px-3 py-1.5 text-xs font-semibold text-bronze-700 hover:bg-vellum-300"
              >
                <Clock className="h-3.5 w-3.5" /> Edit #{selectedServer} Age
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-bronze-400/20 bg-vellum-200/70 px-3.5 py-2.5">
              <div className="flex flex-wrap items-center gap-3">
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-ink-500">
                    Server #{selectedServer} Live Age
                  </div>
                  <div className="font-mono text-base font-bold text-ink-900">
                    {liveAgeText}
                  </div>
                </div>
                <div className="hidden h-7 w-px bg-bronze-400/25 sm:block" />
                <div className="text-xs text-ink-600">
                  <div>
                    <strong className="text-ink-900">Server Day {weekView.liveServerDay}</strong> · Born{' '}
                    {serverBirthDate} UTC
                  </div>
                  <div className="text-[11px] text-ink-500">{activeClock.season_label}</div>
                </div>
              </div>

              <button
                onClick={() =>
                  onOpenChatWithPrompt(
                    `Check my Server #${selectedServer} live event schedule (Server Day ${weekView.liveServerDay}) and tell me which upcoming events on the calendar deserve saving chests/gems for.`
                  )
                }
                className="inline-flex items-center gap-1 rounded-xl border border-bronze-400/30 bg-vellum-100 px-3 py-1.5 text-[11px] font-semibold text-bronze-700 hover:bg-vellum-300/60"
              >
                <Sparkles className="h-3 w-3" /> Ask Strategist About This Week
              </button>
            </div>
          </section>

          {/* Horizontal 7-Day Week Calendar Grid (matches in-game calendar bars) */}
          <section className="rounded-2xl border border-bronze-400/30 bg-vellum-100 p-3.5 sm:p-4 shadow-parchment space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Calendar className="h-4 w-4 text-bronze-600" />
                <h2 className="font-display text-sm font-bold text-ink-900">
                  {weekDayHeaders[0].md} – {weekDayHeaders[6].md} UTC Schedule
                </h2>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => setWeekOffset((w) => Math.max(-2, w - 1))}
                  className="rounded-lg border border-bronze-400/25 bg-vellum-200 p-1.5 text-ink-700 hover:bg-vellum-300"
                  title="Previous week"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </button>
                <button
                  onClick={() => setWeekOffset(0)}
                  className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold ${
                    weekOffset === 0
                      ? 'border-bronze-600 bg-bronze-600 text-vellum-50'
                      : 'border-bronze-400/25 bg-vellum-200 text-ink-700'
                  }`}
                >
                  This Week
                </button>
                <button
                  onClick={() => setWeekOffset((w) => Math.min(8, w + 1))}
                  className="rounded-lg border border-bronze-400/25 bg-vellum-200 p-1.5 text-ink-700 hover:bg-vellum-300"
                  title="Next week"
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {/* 7-column calendar table (horizontal scrollable on tiny viewports for crisp legibility) */}
            <div className="overflow-x-auto pb-1">
              <div className="min-w-[600px] space-y-1.5">
                {/* Header Days Row */}
                <div className="grid grid-cols-7 gap-1 border-b border-bronze-400/20 pb-2 text-center">
                  {weekDayHeaders.map((h) => {
                    const isToday = h.iso === todayIso;
                    return (
                      <div
                        key={h.iso}
                        className={`rounded-lg py-1 text-[11px] ${
                          isToday
                            ? 'bg-bronze-600/15 font-bold text-bronze-700 ring-1 ring-bronze-500/40'
                            : 'font-semibold text-ink-700'
                        }`}
                      >
                        <div>{h.dow}</div>
                        <div className="text-[10px] text-ink-500">{h.md}</div>
                      </div>
                    );
                  })}
                </div>

                {/* Event Bars */}
                <div className="space-y-1.5 pt-1">
                  {weekView.spans.map((sp, i) => {
                    const style =
                      EVENT_CAT_BAR_STYLE[sp.rule.category] || EVENT_CAT_BAR_STYLE.Progression;
                    const isSelected =
                      selectedSpan?.rule.id === sp.rule.id &&
                      selectedSpan?.startDateIso === sp.startDateIso;
                    return (
                      <div key={`${sp.rule.id}-${sp.startDateIso}-${i}`} className="grid grid-cols-7 gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            shouldScrollDetailRef.current = true;
                            setSelectedSpan(sp);
                          }}
                          style={{
                            gridColumn: `${sp.startCol + 1} / span ${sp.spanCols}`,
                          }}
                          className={`flex items-center justify-between gap-1.5 rounded-lg border px-2.5 py-1.5 text-left text-[11px] font-bold transition ${style} ${
                            isSelected ? 'ring-2 ring-bronze-600' : 'hover:opacity-90'
                          } ${!sp.unlocked ? 'opacity-50' : ''}`}
                        >
                          <span className="truncate">
                            {sp.continuesLeft ? '<- ' : ''}
                            {sp.rule.name}
                            {sp.continuesRight ? ' ->' : ''}
                          </span>
                          <span className="shrink-0 rounded bg-white/60 px-1.5 py-0.2 text-[9px] font-semibold">
                            {sp.rule.f2pPriority === 'F2P Core' ? 'F2P' : sp.rule.f2pPriority.split(' ')[0]}
                          </span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-bronze-400/15 pt-2 text-[10px] text-ink-500">
              <span>Tap any event bar to jump directly to its rules, stages & Chat planner below.</span>
              <span>Synced via Server Age + Wiki/Forum Cycles (UTC 00:00 reset).</span>
            </div>
          </section>

          {/* Selected Event Detail Inspector */}
          {selectedSpan && (
            <section
              ref={detailCardRef}
              className="scroll-mt-3 rounded-2xl border border-bronze-500/35 bg-vellum-100 p-4 shadow-parchment space-y-3"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-md border px-2 py-0.5 text-[10px] font-bold ${
                        EVENT_CAT_BAR_STYLE[selectedSpan.rule.category]
                      }`}
                    >
                      {selectedSpan.rule.category}
                    </span>
                    <span className="text-xs font-semibold text-ink-500">
                      {selectedSpan.startDateIso} to {selectedSpan.endDateIso} ({selectedSpan.rule.durationDays}d)
                    </span>
                    {!selectedSpan.unlocked && (
                      <span className="rounded-full bg-[#FCE2E0] px-2 py-0.5 text-[10px] font-bold text-[#7F1D1D]">
                        Unlocks Server Day {selectedSpan.rule.unlockServerDay}+
                      </span>
                    )}
                  </div>
                  <h3 className="mt-1 font-display text-base font-bold text-ink-900">
                    {selectedSpan.rule.name}
                  </h3>
                </div>

                <button
                  onClick={() =>
                    onOpenChatWithPrompt(
                      `Help me build an optimal plan for ${selectedSpan.rule.name} (${selectedSpan.startDateIso} to ${selectedSpan.endDateIso}) on ${acc.name} (#${selectedServer}). Let me tell you what resources/chests I have so you can save an interactive Plan!`
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl bg-bronze-600 px-3.5 py-2 text-xs font-semibold text-vellum-50 hover:bg-bronze-700"
                >
                  <MessageSquarePlus className="h-3.5 w-3.5" /> Create Plan in Chat
                </button>
              </div>

              <p className="text-xs leading-relaxed text-ink-700">{selectedSpan.rule.summary}</p>
              <div className="rounded-xl border border-[#4D7A5E]/30 bg-[#EEF5F0] px-3 py-2 text-xs text-[#1E5C39]">
                <strong>F2P Strategy:</strong> {selectedSpan.rule.f2pTip}
              </div>

              {selectedSpan.rule.stages && selectedSpan.rule.stages.length > 0 && (
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {selectedSpan.rule.stages.map((st) => (
                    <div
                      key={st.stage}
                      className="rounded-xl border border-bronze-400/20 bg-vellum-200/70 p-2.5 text-[11px]"
                    >
                      <div className="font-bold text-ink-900">{st.stage}</div>
                      <div className="font-semibold text-bronze-700">{st.focus}</div>
                      <div className="mt-0.5 text-ink-600">{st.tip}</div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}
        </div>
      )}

      {viewMode === 'guide' && (
        <section className="space-y-4">
          {/* Norheim Chronicles Chapters (Collapsible) */}
          {chroniclesKb.length > 0 && (
            <div className="rounded-2xl border border-bronze-400/30 bg-vellum-100 p-4 shadow-parchment space-y-3">
              <button
                type="button"
                onClick={() => setChroniclesOpen((v) => !v)}
                className="flex w-full items-center justify-between text-left"
              >
                <span className="inline-flex items-center gap-2 font-display text-sm font-bold text-ink-900">
                  <BookOpen className="h-4 w-4 text-bronze-600" />
                  Norheim Chronicles Progression ({chroniclesKb.length} Chapters)
                </span>
                {chroniclesOpen ? (
                  <ChevronUp className="h-4 w-4 text-ink-600" />
                ) : (
                  <ChevronDown className="h-4 w-4 text-ink-600" />
                )}
              </button>
              {chroniclesOpen && (
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {chroniclesKb.map((ch) => (
                    <div
                      key={ch.chapter}
                      className="rounded-xl border border-bronze-400/20 bg-vellum-200/50 p-3 text-xs space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display font-bold text-ink-900">
                          Ch. {ch.chapter}: {ch.name}
                        </span>
                        <span className="rounded-full bg-vellum-100 px-2 py-0.5 text-[10px] font-semibold text-bronze-700">
                          {ch.unlock_scope}
                        </span>
                      </div>
                      <p className="text-[11px] text-ink-700">{ch.objectives}</p>
                      <div className="text-[11px] text-ink-600">
                        <strong className="text-ink-800">Unlocks:</strong> {ch.unlocks.join(' · ')}
                      </div>
                      <div className="text-[11px] text-bronze-700">
                        <strong>Rewards:</strong> {ch.rewards}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-sm font-bold text-ink-900">
              All In-Game Event Mechanics & Rewards ({filteredGuideEvents.length})
            </h2>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const allCollapsed =
                    filteredGuideEvents.length > 0 &&
                    filteredGuideEvents.every((e) => collapsedEvents[e.name]);
                  const next: Record<string, boolean> = {};
                  for (const e of filteredGuideEvents) next[e.name] = !allCollapsed;
                  setCollapsedEvents(next);
                }}
                className="inline-flex items-center gap-1 rounded-xl border border-bronze-400/30 bg-vellum-100 px-2.5 py-1.5 text-[11px] font-semibold text-ink-700 hover:bg-vellum-200"
              >
                {filteredGuideEvents.length > 0 &&
                filteredGuideEvents.every((e) => collapsedEvents[e.name]) ? (
                  <>
                    <ChevronDown className="h-3.5 w-3.5" /> Expand all
                  </>
                ) : (
                  <>
                    <ChevronUp className="h-3.5 w-3.5" /> Collapse all
                  </>
                )}
              </button>
              <div className="relative">
                <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-400" />
                <input
                  type="text"
                  value={eventGuideQuery}
                  onChange={(e) => setEventGuideQuery(e.target.value)}
                  placeholder="Search events..."
                  className="rounded-xl border border-bronze-400/25 bg-vellum-100 py-1.5 pl-8 pr-3 text-xs text-ink-900 focus:border-bronze-500 focus:outline-none"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {filteredGuideEvents.map((ev) => {
              const isCollapsed = Boolean(collapsedEvents[ev.name]);
              return (
                <div
                  key={ev.id}
                  className="flex flex-col justify-between rounded-2xl border border-bronze-400/25 bg-vellum-100 p-4 shadow-parchment space-y-2.5"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setCollapsedEvents((prev) => ({ ...prev, [ev.name]: !prev[ev.name] }))
                        }
                        className="flex flex-1 items-start justify-between gap-2 text-left"
                      >
                        <span className="font-display text-xs font-bold text-ink-900">{ev.name}</span>
                        <span className="inline-flex items-center gap-1 shrink-0 rounded-full bg-vellum-200 px-2 py-0.5 text-[10px] font-semibold text-bronze-700">
                          {ev.duration_days}d / {ev.rotation_cycle_days}d
                          {isCollapsed ? (
                            <ChevronDown className="h-3 w-3" />
                          ) : (
                            <ChevronUp className="h-3 w-3" />
                          )}
                        </span>
                      </button>
                    </div>
                    <div className="mt-1 flex items-center gap-2 text-[11px] text-ink-500">
                      <span>{ev.category}</span>
                      <span>·</span>
                      <span className="font-semibold text-ink-700">{ev.f2p_tier}</span>
                    </div>

                    {!isCollapsed && (
                      <div className="mt-2.5 space-y-2">
                        <ul className="space-y-1 text-[11px] text-ink-700">
                          {toBullets(ev.paid_vs_free).slice(0, 3).map((b, i) => (
                            <li key={i} className="flex items-start gap-1.5">
                              <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-bronze-500" />
                              <span>{b}</span>
                            </li>
                          ))}
                        </ul>

                        {(ev.solo_rewards || ev.alliance_rewards || ev.server_rewards || ev.shop_rewards) && (
                          <div className="space-y-1 rounded-xl border border-bronze-400/20 bg-vellum-200/50 p-2.5 text-[11px]">
                            {ev.solo_rewards && (
                              <div>
                                <strong className="text-ink-900">Solo:</strong>{' '}
                                <span className="text-ink-700">{ev.solo_rewards}</span>
                              </div>
                            )}
                            {ev.alliance_rewards && (
                              <div>
                                <strong className="text-ink-900">Alliance/Faction:</strong>{' '}
                                <span className="text-ink-700">{ev.alliance_rewards}</span>
                              </div>
                            )}
                            {ev.server_rewards && (
                              <div>
                                <strong className="text-ink-900">Server/Kingdom:</strong>{' '}
                                <span className="text-ink-700">{ev.server_rewards}</span>
                              </div>
                            )}
                            {ev.shop_rewards && (
                              <div>
                                <strong className="text-bronze-700">Shop:</strong>{' '}
                                <span className="text-ink-700">{ev.shop_rewards}</span>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {!isCollapsed && (
                    <button
                      onClick={() =>
                        onOpenChatWithPrompt(
                          `Build a step-by-step plan for ${ev.name} for ${acc.name} (#${selectedServer}). Here are my current resources:`
                        )
                      }
                      className="inline-flex w-full items-center justify-center gap-1 rounded-xl border border-bronze-400/25 bg-vellum-200 py-1.5 text-[11px] font-semibold text-bronze-700 hover:bg-vellum-300"
                    >
                      <MessageSquarePlus className="h-3 w-3" /> Plan in Chat
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {viewMode === 'currencies' && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Coins className="h-4 w-4 text-bronze-600" />
              <h2 className="font-display text-sm font-bold text-ink-900">
                Verified Currency Carryover Registry ({filteredCurrencies.length})
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const allCollapsed =
                    filteredCurrencies.length > 0 &&
                    filteredCurrencies.every((c) => collapsedCurrencies[c.currency_name]);
                  const next: Record<string, boolean> = {};
                  for (const c of filteredCurrencies) next[c.currency_name] = !allCollapsed;
                  setCollapsedCurrencies(next);
                }}
                className="inline-flex items-center gap-1 rounded-xl border border-bronze-400/30 bg-vellum-100 px-2.5 py-1.5 text-[11px] font-semibold text-ink-700 hover:bg-vellum-200"
              >
                {filteredCurrencies.length > 0 &&
                filteredCurrencies.every((c) => collapsedCurrencies[c.currency_name]) ? (
                  <>
                    <ChevronDown className="h-3.5 w-3.5" /> Expand all
                  </>
                ) : (
                  <>
                    <ChevronUp className="h-3.5 w-3.5" /> Collapse all
                  </>
                )}
              </button>
              <div className="relative">
                <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-400" />
                <input
                  type="text"
                  value={currencySearch}
                  onChange={(e) => setCurrencySearch(e.target.value)}
                  placeholder="Search currency..."
                  className="rounded-xl border border-bronze-400/25 bg-vellum-100 py-1.5 pl-8 pr-3 text-xs text-ink-900 focus:border-bronze-500 focus:outline-none"
                />
              </div>

              {(['all', 'carries_over', 'expires', 'unverified'] as const).map((st) => (
                <button
                  key={st}
                  onClick={() => setStatusFilter(st)}
                  className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${
                    statusFilter === st
                      ? 'border-bronze-600 bg-bronze-600 text-vellum-50'
                      : 'border-bronze-400/25 bg-vellum-100 text-ink-700'
                  }`}
                >
                  {st === 'all'
                    ? 'All'
                    : st === 'carries_over'
                    ? 'Carries Over'
                    : st === 'expires'
                    ? 'Expires'
                    : 'Unverified'}
                </button>
              ))}
            </div>
          </div>

          {/* Special Progression Items & Materials (Ability Stones, Crimson Moonlight, etc.) */}
          {itemsKb.length > 0 && (
            <div className="rounded-2xl border border-bronze-400/30 bg-vellum-100 p-4 shadow-parchment space-y-3">
              <button
                type="button"
                onClick={() => setItemsOpen((v) => !v)}
                className="flex w-full items-center justify-between text-left"
              >
                <span className="inline-flex items-center gap-2 font-display text-sm font-bold text-ink-900">
                  <Sparkles className="h-4 w-4 text-bronze-600" />
                  Special Progression Items & Stones ({itemsKb.length})
                </span>
                {itemsOpen ? (
                  <ChevronUp className="h-4 w-4 text-ink-600" />
                ) : (
                  <ChevronDown className="h-4 w-4 text-ink-600" />
                )}
              </button>
              {itemsOpen && (
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {itemsKb
                    .filter(
                      (it) =>
                        !currencySearch.trim() ||
                        it.name.toLowerCase().includes(currencySearch.toLowerCase()) ||
                        it.usage.toLowerCase().includes(currencySearch.toLowerCase())
                    )
                    .map((it) => (
                      <div
                        key={it.id}
                        className="rounded-xl border border-bronze-400/20 bg-vellum-200/50 p-3 text-xs space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-display font-bold text-ink-900">{it.name}</span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              it.carryover_status === 'carries_over'
                                ? 'bg-[#EEF5F0] text-[#1E5C39]'
                                : 'bg-[#FDF2F2] text-[#B83830]'
                            }`}
                          >
                            {it.carryover_status === 'carries_over' ? 'Carries Over' : 'Expires'}
                          </span>
                        </div>
                        <div className="text-[11px] font-semibold text-bronze-700">{it.category}</div>
                        <p className="text-[11px] text-ink-700">{it.usage}</p>
                        <p className="text-[10px] text-ink-500">
                          <strong>Sources:</strong> {it.source_events.join(' · ')}
                        </p>
                      </div>
                    ))}
                </div>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {filteredCurrencies.map((cur) => {
              const carries = cur.carryover_status === 'carries_over';
              const unverified = cur.carryover_status === 'unverified';
              return (
                <div
                  key={cur.id}
                  className={`rounded-2xl border p-4 shadow-parchment space-y-2.5 ${
                    carries
                      ? 'border-[#2E7D52]/25 bg-gradient-to-b from-[#2E7D52]/[0.05] to-vellum-100'
                      : unverified
                      ? 'border-[#D97706]/30 bg-gradient-to-b from-[#D97706]/[0.06] to-vellum-100'
                      : 'border-[#B83830]/25 bg-gradient-to-b from-[#B83830]/[0.05] to-vellum-100'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-bronze-400/25 bg-vellum-200 overflow-hidden">
                        {cur.icon_path ? (
                          <img src={cur.icon_path} alt="" className="h-8 w-8 rounded-lg object-cover" />
                        ) : (
                          <Coins className="h-5 w-5 text-bronze-600" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <h3 className="truncate font-display text-sm font-bold text-ink-900">
                          {cur.currency_name}
                        </h3>
                        <p className="truncate text-[11px] font-medium text-ink-500">
                          {cur.event_name}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${
                          carries
                            ? 'border-[#2E7D52]/30 bg-[#2E7D52]/12 text-[#1E5C39]'
                            : unverified
                            ? 'border-[#D97706]/35 bg-[#D97706]/12 text-[#9A4E04]'
                            : 'border-[#B83830]/30 bg-[#B83830]/12 text-[#8F261F]'
                        }`}
                      >
                        {carries ? (
                          <CheckCircle2 className="h-3 w-3" />
                        ) : (
                          <AlertCircle className="h-3 w-3" />
                        )}
                        {carries ? 'Carries Over' : unverified ? 'Unverified — Check (i)' : 'Expires'}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setCollapsedCurrencies((prev) => ({
                            ...prev,
                            [cur.currency_name]: !prev[cur.currency_name],
                          }))
                        }
                        aria-label="Toggle currency details"
                        className="rounded-lg border border-bronze-400/25 bg-vellum-50/90 p-1 text-ink-600 hover:bg-vellum-200"
                      >
                        {collapsedCurrencies[cur.currency_name] ? (
                          <ChevronDown className="h-3.5 w-3.5" />
                        ) : (
                          <ChevronUp className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>
                  </div>

                  {!collapsedCurrencies[cur.currency_name] && (
                    <>
                      {cur.f2p_cap_notes && (
                        <div className="rounded-xl bg-vellum-200/70 px-3 py-2 text-[11px] font-medium text-ink-900">
                          <ul className="space-y-1">
                            {toBullets(cur.f2p_cap_notes).map((line, i) => (
                              <li key={i} className="flex items-start gap-1.5">
                                <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-bronze-600" />
                                <span>{line}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {cur.strategy_notes && (
                        <ul className="space-y-1 text-xs leading-relaxed text-ink-700">
                          {toBullets(cur.strategy_notes).map((line, i) => (
                            <li key={i} className="flex items-start gap-2">
                              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-bronze-500" />
                              <span>{line}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {viewMode === 'decorations' && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-sm font-bold text-ink-900">
              Castle Skins, Insignias & Territory Decorations ({cosmeticsKb.length})
            </h2>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const allCollapsed =
                    cosmeticsKb.length > 0 && cosmeticsKb.every((c) => collapsedDecor[c.name]);
                  const next: Record<string, boolean> = {};
                  for (const c of cosmeticsKb) next[c.name] = !allCollapsed;
                  setCollapsedDecor(next);
                }}
                className="inline-flex items-center gap-1 rounded-xl border border-bronze-400/30 bg-vellum-100 px-2.5 py-1.5 text-[11px] font-semibold text-ink-700 hover:bg-vellum-200"
              >
                {cosmeticsKb.length > 0 && cosmeticsKb.every((c) => collapsedDecor[c.name]) ? (
                  <>
                    <ChevronDown className="h-3.5 w-3.5" /> Expand all
                  </>
                ) : (
                  <>
                    <ChevronUp className="h-3.5 w-3.5" /> Collapse all
                  </>
                )}
              </button>
              <div className="relative">
                <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-400" />
                <input
                  type="text"
                  value={decorQuery}
                  onChange={(e) => setDecorQuery(e.target.value)}
                  placeholder="Search skins & decor..."
                  className="rounded-xl border border-bronze-400/25 bg-vellum-100 py-1.5 pl-8 pr-3 text-xs text-ink-900 focus:border-bronze-500 focus:outline-none"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {cosmeticsKb
              .filter(
                (c) =>
                  !decorQuery.trim() ||
                  c.name.toLowerCase().includes(decorQuery.toLowerCase()) ||
                  c.stats_summary.toLowerCase().includes(decorQuery.toLowerCase()) ||
                  c.category.toLowerCase().includes(decorQuery.toLowerCase())
              )
              .map((skin) => {
                const isCollapsed = Boolean(collapsedDecor[skin.name]);
                return (
                  <div
                    key={skin.id}
                    className="flex flex-col justify-between rounded-2xl border border-bronze-400/25 bg-vellum-100 p-4 shadow-parchment space-y-2.5"
                  >
                    <div className="space-y-2">
                      <button
                        type="button"
                        onClick={() =>
                          setCollapsedDecor((prev) => ({ ...prev, [skin.name]: !prev[skin.name] }))
                        }
                        className="flex w-full items-start justify-between gap-2 text-left"
                      >
                        <div className="min-w-0">
                          <div className="font-display text-xs font-bold text-ink-900">{skin.name}</div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[10px]">
                            <span className="text-ink-500">{skin.category}</span>
                            <span
                              className={`rounded-full px-2 py-0.5 font-bold ${
                                skin.gives_combat_stats
                                  ? 'bg-[#EEF5F0] text-[#1E5C39]'
                                  : 'bg-vellum-200 text-ink-600'
                              }`}
                            >
                              {skin.gives_combat_stats ? 'Combat Stats' : 'Pure Cosmetic'}
                            </span>
                          </div>
                        </div>
                        {isCollapsed ? (
                          <ChevronDown className="h-3.5 w-3.5 shrink-0 text-ink-600" />
                        ) : (
                          <ChevronUp className="h-3.5 w-3.5 shrink-0 text-ink-600" />
                        )}
                      </button>

                      {!isCollapsed && (
                        <>
                          {skin.image_path && (
                            <img
                              src={skin.image_path}
                              alt={skin.name}
                              className="h-32 w-full rounded-xl border border-bronze-400/20 bg-vellum-200 object-cover"
                            />
                          )}
                          <p className="text-[11px] font-medium text-ink-800">{skin.stats_summary}</p>
                          <p className="text-[10px] text-ink-500">
                            <strong>Source:</strong> {skin.source}
                          </p>
                        </>
                      )}
                    </div>

                    {!isCollapsed && (
                      <button
                        type="button"
                        onClick={() =>
                          onOpenChatWithPrompt(
                            `Should ${acc.name} (#${selectedServer}) target "${skin.name}"? Explain its combat stats, insignia value, and cost vs F2P progression.`
                          )
                        }
                        className="inline-flex w-full items-center justify-center gap-1 rounded-xl border border-bronze-400/25 bg-vellum-200 py-1.5 text-[11px] font-semibold text-bronze-700 hover:bg-vellum-300"
                      >
                        <MessageSquarePlus className="h-3 w-3" /> Ask Strategist
                      </button>
                    )}
                  </div>
                );
              })}
          </div>

          {/* Progression Systems (Lord Talents, Dragon Talents, Mythic Gear, Academy) */}
          {systemsKb.length > 0 && (
            <div className="rounded-2xl border border-bronze-400/30 bg-vellum-100 p-4 shadow-parchment space-y-3">
              <button
                type="button"
                onClick={() => setSystemsOpen((v) => !v)}
                className="flex w-full items-center justify-between text-left"
              >
                <span className="font-display text-sm font-bold text-ink-900">
                  Core Progression Systems ({systemsKb.length})
                </span>
                {systemsOpen ? (
                  <ChevronUp className="h-4 w-4 text-ink-600" />
                ) : (
                  <ChevronDown className="h-4 w-4 text-ink-600" />
                )}
              </button>
              {systemsOpen && (
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {systemsKb.map((sys) => (
                    <div
                      key={sys.id}
                      className="rounded-xl border border-bronze-400/20 bg-vellum-200/50 p-3 text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display font-bold text-ink-900">{sys.name}</span>
                        <span className="rounded-full bg-vellum-100 px-2 py-0.5 text-[10px] font-semibold text-bronze-700">
                          {sys.unlock_requirement}
                        </span>
                      </div>
                      <p className="text-[11px] text-ink-700">{sys.mechanics}</p>
                      <p className="text-[11px] font-medium text-[#1E5C39]">
                        <strong>F2P Tip:</strong> {sys.f2p_tip}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* In-Game Shops Priority Guide */}
          {shopsKb.length > 0 && (
            <div className="rounded-2xl border border-bronze-400/30 bg-vellum-100 p-4 shadow-parchment space-y-3">
              <button
                type="button"
                onClick={() => setShopsOpen((v) => !v)}
                className="flex w-full items-center justify-between text-left"
              >
                <span className="font-display text-sm font-bold text-ink-900">
                  In-Game Shops & F2P Buy Priority ({shopsKb.length})
                </span>
                {shopsOpen ? (
                  <ChevronUp className="h-4 w-4 text-ink-600" />
                ) : (
                  <ChevronDown className="h-4 w-4 text-ink-600" />
                )}
              </button>
              {shopsOpen && (
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {shopsKb.map((sh) => (
                    <div
                      key={sh.id}
                      className="rounded-xl border border-bronze-400/20 bg-vellum-200/50 p-3 text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display font-bold text-ink-900">{sh.name}</span>
                        <span className="rounded-full bg-vellum-100 px-2 py-0.5 text-[10px] font-semibold text-bronze-700">
                          {sh.currency}
                        </span>
                      </div>
                      <div className="text-[11px] text-ink-700">
                        <strong className="text-[#1E5C39]">Buy:</strong> {sh.priority_buys.join(' · ')}
                      </div>
                      <div className="text-[11px] text-[#9A3412]">
                        <strong>Avoid:</strong> {sh.skip_or_trap}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* Edit / Add Server Age Clock Modal */}
      {editingClock && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F242D]/50 p-3 backdrop-blur-[2px]"
          onClick={() => setEditingClock(false)}
        >
          <form
            onSubmit={saveServerClock}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl border border-bronze-400/40 bg-vellum-100 p-5 shadow-card space-y-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-ink-900">
                Set Server Age (DD HH:MM:SS)
              </h3>
              <button
                type="button"
                onClick={() => setEditingClock(false)}
                className="rounded-lg p-1 text-ink-500"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-[11px] text-ink-500">
              Enter the exact age from in-game Chronicles / Settings (e.g. <code className="font-mono">48D 18:47:32</code>). The clock continues ticking forward live.
            </p>
            <div className="space-y-2.5 text-xs">
              <label className="block space-y-1">
                <span className="text-[10px] font-bold uppercase text-ink-500">Server ID</span>
                <input
                  type="number"
                  required
                  min={1}
                  value={editServerNum}
                  onChange={(e) => setEditServerNum(e.target.value)}
                  className="w-full rounded-xl border border-bronze-400/35 bg-vellum-200/70 px-3 py-2 text-ink-900"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-[10px] font-bold uppercase text-ink-500">
                  Server Age (DD HH:MM:SS)
                </span>
                <input
                  type="text"
                  required
                  value={editAgeText}
                  onChange={(e) => setEditAgeText(e.target.value)}
                  placeholder="48D 18:47:32"
                  className="w-full rounded-xl border border-bronze-400/35 bg-vellum-200/70 px-3 py-2 font-mono text-ink-900"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-[10px] font-bold uppercase text-ink-500">
                  Season / Status Note
                </span>
                <input
                  type="text"
                  value={editSeasonLabel}
                  onChange={(e) => setEditSeasonLabel(e.target.value)}
                  placeholder="Season 1 / Preparation"
                  className="w-full rounded-xl border border-bronze-400/35 bg-vellum-200/70 px-3 py-2 text-ink-900"
                />
              </label>
              {clockError && <p className="text-xs font-semibold text-[#9F1239]">{clockError}</p>}
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingClock(false)}
                className="rounded-xl border border-bronze-400/30 bg-vellum-200 px-4 py-2 text-xs font-semibold text-ink-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1 rounded-xl bg-bronze-600 px-4 py-2 text-xs font-semibold text-vellum-50"
              >
                <Check className="h-3.5 w-3.5" /> Save Clock
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Edit Wallet Modal */}
      {editingWallet && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F242D]/50 p-3 backdrop-blur-[2px]"
          onClick={() => setEditingWallet(false)}
        >
          <form
            onSubmit={saveWallet}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl border border-bronze-400/40 bg-vellum-100 p-5 shadow-card space-y-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-ink-900">
                Update {acc.name} Wallet
              </h3>
              <button
                type="button"
                onClick={() => setEditingWallet(false)}
                className="rounded-lg p-1 text-ink-500"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-2.5 text-xs">
              {[
                ['Gems', gems, setGems],
                ['Eternal Grails', grails, setGrails],
                ['Tokens of Light', tokensLight, setTokensLight],
                ["Philosopher's Stones", stones, setStones],
                ['Soul Crystals', soulCrystals, setSoulCrystals],
              ].map(([label, val, setter]) => (
                <label key={label as string} className="block space-y-1">
                  <span className="text-[10px] font-bold uppercase text-ink-500">
                    {label as string}
                  </span>
                  <input
                    type="number"
                    min={0}
                    value={val as string}
                    onChange={(e) => (setter as React.Dispatch<React.SetStateAction<string>>)(e.target.value)}
                    className="w-full rounded-xl border border-bronze-400/35 bg-vellum-200/70 px-3 py-2 text-ink-900"
                  />
                </label>
              ))}
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingWallet(false)}
                className="rounded-xl border border-bronze-400/30 bg-vellum-200 px-4 py-2 text-xs font-semibold text-ink-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-bronze-600 px-4 py-2 text-xs font-semibold text-vellum-50"
              >
                Save Balances
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Verify New Currency Rule Modal */}
      {showAddRule && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F242D]/50 p-3 backdrop-blur-[2px]"
          onClick={() => setShowAddRule(false)}
        >
          <form
            onSubmit={saveCurrencyRule}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-bronze-400/40 bg-vellum-100 p-5 shadow-card space-y-3"
          >
            <h3 className="font-display text-base font-bold text-ink-900">
              Verify Currency Carryover Rule
            </h3>
            <p className="text-xs text-ink-500">
              Record confirmed rules directly from an in-game (i) info tooltip.
            </p>
            <div className="space-y-2.5 text-xs">
              <label className="block space-y-1">
                <span className="text-[10px] font-bold uppercase text-ink-500">
                  Currency Name
                </span>
                <input
                  type="text"
                  required
                  value={newCurrName}
                  onChange={(e) => setNewCurrName(e.target.value)}
                  placeholder="e.g. Visions of Zuma"
                  className="w-full rounded-xl border border-bronze-400/35 bg-vellum-200/70 px-3 py-2 text-ink-900"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-[10px] font-bold uppercase text-ink-500">Event Name</span>
                <input
                  type="text"
                  required
                  value={newEventName}
                  onChange={(e) => setNewEventName(e.target.value)}
                  placeholder="e.g. Zuma Tower"
                  className="w-full rounded-xl border border-bronze-400/35 bg-vellum-200/70 px-3 py-2 text-ink-900"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-[10px] font-bold uppercase text-ink-500">
                  Carryover Status
                </span>
                <select
                  value={newStatus}
                  onChange={(e) => setNewStatus(e.target.value as 'carries_over' | 'expires')}
                  className="w-full rounded-xl border border-bronze-400/35 bg-vellum-200/70 px-3 py-2 text-ink-900"
                >
                  <option value="expires">Expires after event end</option>
                  <option value="carries_over">Carries over permanently</option>
                </select>
              </label>
              <label className="block space-y-1">
                <span className="text-[10px] font-bold uppercase text-ink-500">F2P Notes</span>
                <input
                  type="text"
                  value={newCapNotes}
                  onChange={(e) => setNewCapNotes(e.target.value)}
                  placeholder="e.g. Unused items convert to Speedups"
                  className="w-full rounded-xl border border-bronze-400/35 bg-vellum-200/70 px-3 py-2 text-ink-900"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-[10px] font-bold uppercase text-ink-500">
                  Strategy Advice
                </span>
                <input
                  type="text"
                  value={newStratNotes}
                  onChange={(e) => setNewStratNotes(e.target.value)}
                  placeholder="e.g. Spend all before shop closes"
                  className="w-full rounded-xl border border-bronze-400/35 bg-vellum-200/70 px-3 py-2 text-ink-900"
                />
              </label>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowAddRule(false)}
                className="rounded-xl border border-bronze-400/30 bg-vellum-200 px-4 py-2 text-xs font-semibold text-ink-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-bronze-600 px-4 py-2 text-xs font-semibold text-vellum-50"
              >
                Save Verified Rule
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
