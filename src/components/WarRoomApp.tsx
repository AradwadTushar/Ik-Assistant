'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  BookOpen,
  CalendarDays,
  ChevronDown,
  ClipboardList,
  Crown,
  Loader2,
  Menu,
  MessageSquareText,
  Swords,
} from 'lucide-react';
import type {
  AccountFullState,
  ArtifactKB,
  DragonKB,
  EventCatalogItem,
  EventCurrencyRule,
  ImmortalKB,
  TokSkillKB,
} from '@/lib/types';
import { AccountDrawer } from './AccountDrawer';
import { ChatTab } from './ChatTab';
import { CodexTab } from './CodexTab';
import { EventsTab } from './EventsTab';
import { ImmortalCodexModal } from './ImmortalCodexModal';
import { MarchesTab } from './MarchesTab';
import { PlansTab } from './PlansTab';

type NavTab = 'chat' | 'marches' | 'plans' | 'codex' | 'events';

export function WarRoomApp() {
  const [accounts, setAccounts] = useState<AccountFullState[]>([]);
  const [activeAccountName, setActiveAccountName] = useState<string>('Oshawa');
  const [activeTab, setActiveTab] = useState<NavTab>('chat');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [historyDrawerOpen, setHistoryDrawerOpen] = useState(false);
  const [prefillChatPrompt, setPrefillChatPrompt] = useState<string | null>(null);

  const [immortalsKb, setImmortalsKb] = useState<ImmortalKB[]>([]);
  const [tokSkillsKb, setTokSkillsKb] = useState<TokSkillKB[]>([]);
  const [artifactsKb, setArtifactsKb] = useState<ArtifactKB[]>([]);
  const [dragonsKb, setDragonsKb] = useState<DragonKB[]>([]);
  const [eventsCatalog, setEventsCatalog] = useState<EventCatalogItem[]>([]);
  const [currencies, setCurrencies] = useState<EventCurrencyRule[]>([]);

  const [selectedImmortal, setSelectedImmortal] = useState<ImmortalKB | null>(null);
  const [bootLoading, setBootLoading] = useState(true);
  const [viewportHeight, setViewportHeight] = useState<number | null>(null);
  const [keyboardOpen, setKeyboardOpen] = useState(false);

  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const syncViewport = () => {
      setViewportHeight(vv.height);
      setKeyboardOpen(window.innerHeight - vv.height > 140);
    };
    syncViewport();
    vv.addEventListener('resize', syncViewport);
    vv.addEventListener('scroll', syncViewport);
    return () => {
      vv.removeEventListener('resize', syncViewport);
      vv.removeEventListener('scroll', syncViewport);
    };
  }, []);

  const loadAllData = useCallback(async () => {
    const [accRes, kbRes, currRes] = await Promise.all([
      fetch('/api/accounts'),
      fetch('/api/kb'),
      fetch('/api/currencies'),
    ]);
    if (accRes.ok) {
      const accJson = await accRes.json();
      setAccounts(accJson.accounts || []);
    }
    if (kbRes.ok) {
      const kbJson = await kbRes.json();
      setImmortalsKb(kbJson.immortals || []);
      setTokSkillsKb(kbJson.tokSkills || []);
      setArtifactsKb(kbJson.artifacts || []);
      setDragonsKb(kbJson.dragons || []);
      setEventsCatalog(kbJson.eventsCatalog || []);
    }
    if (currRes.ok) {
      const currJson = await currRes.json();
      setCurrencies(currJson.currencies || []);
    }
    setBootLoading(false);
  }, []);

  useEffect(() => {
    loadAllData();
  }, [loadAllData]);

  const activeAccount =
    accounts.find(
      (a) => a.account.name.toLowerCase() === activeAccountName.toLowerCase()
    ) || accounts[0];

  const openChatWithPrompt = (prompt: string) => {
    setPrefillChatPrompt(prompt);
    setActiveTab('chat');
  };

  if (bootLoading || !activeAccount) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-vellum-200 text-ink-700">
        <div className="flex items-center gap-3 rounded-2xl border border-bronze-400/25 bg-vellum-100 px-6 py-4 shadow-parchment">
          <Loader2 className="h-5 w-5 animate-spin text-bronze-600" />
          <span className="font-display text-sm font-bold">
            Opening Norheim Chronicle...
          </span>
        </div>
      </div>
    );
  }

  const navItems: Array<{ id: NavTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'chat', label: 'Strategist', icon: MessageSquareText },
    { id: 'marches', label: 'Marches', icon: Swords },
    { id: 'plans', label: 'Plans', icon: ClipboardList },
    { id: 'codex', label: 'Codex', icon: BookOpen },
    { id: 'events', label: 'Events', icon: CalendarDays },
  ];

  return (
    <div
      style={viewportHeight ? { height: `${viewportHeight}px` } : undefined}
      className="flex h-[100dvh] flex-col overflow-hidden bg-vellum-200 text-ink-900"
    >
      {/* Minimal Clutter-Free Top Bar: Left History/Memory Drawer | Center Castle / Tabs | Right Lord Account */}
      <header className="shrink-0 z-30 border-b border-bronze-400/20 bg-vellum-200/95 backdrop-blur-sm">
        <div className="mx-auto grid max-w-5xl grid-cols-[1fr_auto_1fr] items-center gap-2 px-3 py-2 sm:flex sm:items-center sm:justify-between sm:px-5 sm:py-2.5">
          {/* Top-left Slide-Out Chat History & Memory Drawer Trigger */}
          <div className="flex items-center gap-2 justify-self-start">
            <button
              onClick={() => {
                if (activeTab !== 'chat') setActiveTab('chat');
                setHistoryDrawerOpen((v) => !v);
              }}
              aria-label="Open Chat History & Memory Sidebar"
              className="inline-flex items-center gap-1.5 rounded-full border border-bronze-400/25 bg-vellum-100 p-2 text-ink-700 shadow-sm transition hover:border-bronze-500 hover:bg-vellum-50 sm:px-3 sm:py-1.5"
            >
              <Menu className="h-4 w-4 text-ink-700" />
              <span className="hidden text-xs font-semibold sm:inline">History</span>
            </button>
            <span className="hidden font-display text-sm font-bold tracking-wide text-bronze-700 lg:inline">
              Norheim Chronicle
            </span>
          </div>

          {/* Center: Mobile Castle Level Pill | Desktop 5-Item Navigation Bar + Castle Level */}
          <div className="justify-self-center">
            <div className="inline-flex items-center rounded-full border border-bronze-400/25 bg-vellum-100 px-3 py-1 text-xs font-bold text-bronze-700 shadow-sm sm:hidden">
              Castle {activeAccount.account.castle_level}
            </div>

            <div className="hidden items-center gap-2 sm:flex">
              <nav className="flex items-center gap-1 rounded-full border border-bronze-400/20 bg-vellum-100 p-1">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => setActiveTab(item.id)}
                      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                        active
                          ? 'bg-bronze-600 text-vellum-50 shadow-parchment'
                          : 'text-ink-500 hover:bg-vellum-200 hover:text-ink-900'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </nav>
              <span className="rounded-full border border-bronze-400/25 bg-vellum-100 px-2.5 py-1 text-[11px] font-bold text-bronze-700">
                Castle {activeAccount.account.castle_level}
              </span>
            </div>
          </div>

          {/* Top-right Lord Account Management Button (Crown / Lord icon) */}
          <button
            onClick={() => setDrawerOpen(true)}
            aria-label="Open Lord Accounts Menu"
            className="inline-flex justify-self-end items-center gap-1.5 rounded-full border border-bronze-400/25 bg-vellum-100 py-1.5 pl-2.5 pr-2.5 text-left shadow-parchment transition hover:border-bronze-500 hover:bg-vellum-50"
          >
            <Crown className="h-3.5 w-3.5 shrink-0 text-bronze-700" />
            <span className="max-w-[88px] truncate font-display text-xs font-bold text-ink-900 sm:max-w-[140px]">
              {activeAccount.account.name}
            </span>
            <span className="text-[11px] font-medium text-ink-500">
              #{activeAccount.account.server_number}
            </span>
            <ChevronDown className="h-3 w-3 shrink-0 text-ink-400" />
          </button>
        </div>
      </header>

      {/* Main Content (flex-1 min-h-0 guarantees bottom nav never overlaps Chat composer on mobile) */}
      <main
        className={`mx-auto w-full max-w-5xl flex-1 min-h-0 px-3 sm:px-5 ${
          activeTab === 'chat'
            ? 'pt-1.5 pb-1.5 sm:pb-3 flex flex-col overflow-hidden'
            : 'overflow-y-auto pt-4 pb-6'
        }`}
      >
        {activeTab === 'chat' && (
          <ChatTab
            activeAccount={activeAccount}
            immortalsKb={immortalsKb}
            prefillPrompt={prefillChatPrompt}
            onClearPrefill={() => setPrefillChatPrompt(null)}
            onAccountMutated={loadAllData}
            onSelectImmortal={(imm) => setSelectedImmortal(imm)}
            onOpenPlansTab={() => setActiveTab('plans')}
            historyDrawerOpen={historyDrawerOpen}
            onOpenHistoryDrawer={() => setHistoryDrawerOpen(true)}
            onCloseHistoryDrawer={() => setHistoryDrawerOpen(false)}
          />
        )}

        {activeTab === 'marches' && (
          <MarchesTab
            activeAccount={activeAccount}
            immortalsKb={immortalsKb}
            tokSkillsKb={tokSkillsKb}
            artifactsKb={artifactsKb}
            dragonsKb={dragonsKb}
            onRefresh={loadAllData}
            onSelectImmortal={(imm) => setSelectedImmortal(imm)}
          />
        )}

        {activeTab === 'plans' && (
          <PlansTab
            activeAccount={activeAccount}
            onOpenChatWithPrompt={openChatWithPrompt}
          />
        )}

        {activeTab === 'codex' && (
          <CodexTab
            immortals={immortalsKb}
            tokSkills={tokSkillsKb}
            dragons={dragonsKb}
            accountTokLevel={activeAccount.account.tok_level}
            activeAccount={activeAccount}
            onSelectImmortal={(imm) => setSelectedImmortal(imm)}
          />
        )}

        {activeTab === 'events' && (
          <EventsTab
            activeAccount={activeAccount}
            currencies={currencies}
            eventsCatalog={eventsCatalog}
            onRefresh={loadAllData}
            onOpenChatWithPrompt={openChatWithPrompt}
          />
        )}
      </main>

      {/* Mobile 5-Item Bottom Navigation Bar (hidden when soft keyboard is open so composer stays visible) */}
      {!keyboardOpen && (
        <nav className="shrink-0 z-30 flex border-t border-bronze-400/25 bg-vellum-100/95 px-1.5 py-1.5 backdrop-blur-sm sm:hidden">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`flex flex-1 flex-col items-center gap-0.5 rounded-xl py-1.5 text-[10px] font-semibold transition ${
                  active ? 'text-bronze-700 bg-vellum-300/60' : 'text-ink-500'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      )}

      {/* Right Slide-Over Lord Accounts Drawer */}
      <AccountDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        accounts={accounts}
        activeAccountName={activeAccount.account.name}
        onSelectAccount={(name) => setActiveAccountName(name)}
        onAccountCreated={async (newName) => {
          await loadAllData();
          setActiveAccountName(newName);
        }}
        onAccountUpdated={loadAllData}
      />

      {/* Game-Authentic Immortal Codex Pop-up Card */}
      {selectedImmortal && (
        <ImmortalCodexModal
          immortal={selectedImmortal}
          allImmortals={immortalsKb}
          onSelectPartner={(partner) => setSelectedImmortal(partner)}
          onClose={() => setSelectedImmortal(null)}
        />
      )}
    </div>
  );
}
