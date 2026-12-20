'use client';

import React, { useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Crown,
  Plus,
  Server,
  ShieldCheck,
  SlidersHorizontal,
  UserPlus,
  X,
} from 'lucide-react';
import type { AccountFullState } from '@/lib/types';
import { toBullets } from './theme';

interface AccountDrawerProps {
  open: boolean;
  onClose: () => void;
  accounts: AccountFullState[];
  activeAccountName: string;
  onSelectAccount: (name: string) => void;
  onAccountCreated: (newAccountName: string) => Promise<void>;
  onAccountUpdated: () => Promise<void>;
}

const PURPOSE_CHIPS = [
  'Main',
  'Event Partner',
  'Loot Farm',
  'Gathering / Production',
  'KvK / SvS Alt',
];

export function AccountDrawer({
  open,
  onClose,
  accounts,
  activeAccountName,
  onSelectAccount,
  onAccountCreated,
  onAccountUpdated,
}: AccountDrawerProps) {
  const [showAddForm, setShowAddForm] = useState(false);
  const [newName, setNewName] = useState('');
  const [newServer, setNewServer] = useState('590');
  const [selectedPurposes, setSelectedPurposes] = useState<string[]>(['Main']);
  const [newNote, setNewNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [editingStats, setEditingStats] = useState(false);
  const [castleInput, setCastleInput] = useState('');
  const [tokInput, setTokInput] = useState('');
  const [forgeInput, setForgeInput] = useState('');
  const [vipInput, setVipInput] = useState('');

  if (!open) return null;

  const activeState =
    accounts.find((a) => a.account.name.toLowerCase() === activeAccountName.toLowerCase()) ||
    accounts[0];

  const togglePurpose = (chip: string) => {
    setSelectedPurposes((prev) =>
      prev.includes(chip)
        ? prev.length > 1
          ? prev.filter((c) => c !== chip)
          : prev
        : [...prev, chip]
    );
  };

  const handleCreateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) {
      setErrorMsg('Please enter an account name.');
      return;
    }
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/accounts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newName.trim(),
          server_number: Number(newServer) || 590,
          role: selectedPurposes.join(' / '),
          notes: newNote.trim(),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json.error || 'Could not add account');
        return;
      }
      setNewName('');
      setNewNote('');
      setShowAddForm(false);
      await onAccountCreated(json.account?.name || newName.trim());
    } finally {
      setSubmitting(false);
    }
  };

  const startEditStats = () => {
    if (!activeState) return;
    setCastleInput(String(activeState.account.castle_level));
    setTokInput(String(activeState.account.tok_level));
    setForgeInput(String(activeState.account.forge_level));
    setVipInput(String(activeState.account.vip_level));
    setEditingStats(true);
  };

  const saveQuickStats = async () => {
    if (!activeState) return;
    setSubmitting(true);
    try {
      await fetch('/api/accounts', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          account: activeState.account.name,
          updates: {
            castle_level: Number(castleInput) || activeState.account.castle_level,
            castle_confirmed: 'confirmed',
            tok_level: Number(tokInput) || activeState.account.tok_level,
            forge_level: Number(forgeInput) || activeState.account.forge_level,
            vip_level: Number(vipInput) || activeState.account.vip_level,
          },
          reason: 'Updated building levels from Account Drawer',
        }),
      });
      setEditingStats(false);
      await onAccountUpdated();
    } finally {
      setSubmitting(false);
    }
  };

  const confirmAllHistory = async () => {
    if (!activeState) return;
    setSubmitting(true);
    try {
      await fetch('/api/accounts', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'confirm_all',
          account: activeState.account.name,
        }),
      });
      await onAccountUpdated();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#1F242D]/45 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <aside
        className="flex h-full w-full max-w-sm flex-col border-l border-bronze-400/30 bg-vellum-100 shadow-card"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drawer Header */}
        <div className="flex items-center justify-between border-b border-bronze-400/20 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-bronze-500/15 text-bronze-700">
              <Crown className="h-4 w-4" />
            </div>
            <div>
              <h2 className="font-display text-sm font-bold text-ink-900">
                Lord Accounts
              </h2>
              <p className="text-[11px] text-ink-500">
                Tap an account to inspect or switch
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close accounts menu"
            className="rounded-lg p-1.5 text-ink-500 hover:bg-vellum-300 hover:text-ink-900"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-5">
          {/* Account List */}
          <div className="space-y-2">
            {accounts.map(({ account, unconfirmed_count }) => {
              const isSelected = account.name.toLowerCase() === activeState?.account.name.toLowerCase();
              return (
                <button
                  key={account.id}
                  onClick={() => {
                    onSelectAccount(account.name);
                    setEditingStats(false);
                  }}
                  className={`flex w-full items-center justify-between rounded-xl border px-3.5 py-3 text-left transition ${
                    isSelected
                      ? 'border-bronze-500 bg-vellum-300/75 shadow-parchment'
                      : 'border-bronze-400/20 bg-vellum-200/60 hover:border-bronze-400/45 hover:bg-vellum-200'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-display text-sm font-bold text-ink-900">
                        {account.name}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-md bg-vellum-100 px-1.5 py-0.5 text-[10px] font-semibold text-ink-700 border border-bronze-400/20">
                        <Server className="h-2.5 w-2.5 text-bronze-600" />
                        #{account.server_number}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-[11px] font-medium text-ink-500">
                      {account.role}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {unconfirmed_count > 0 && (
                      <span
                        title={`${unconfirmed_count} items pending confirmation`}
                        className="rounded-full bg-[#A6701D]/15 px-2 py-0.5 text-[10px] font-semibold text-[#7D510D]"
                      >
                        {unconfirmed_count} unverified
                      </span>
                    )}
                    {isSelected && <Check className="h-4 w-4 text-bronze-700" />}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Selected Account Basic Snapshot (Only basic account info—Marches live in Marches tab) */}
          {activeState && (
            <div className="rounded-2xl border border-bronze-400/25 bg-vellum-200/75 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-bronze-700">
                    Selected Profile
                  </span>
                  <h3 className="font-display text-base font-bold text-ink-900">
                    {activeState.account.name} · #{activeState.account.server_number}
                  </h3>
                </div>
                {!editingStats ? (
                  <button
                    onClick={startEditStats}
                    className="inline-flex items-center gap-1 rounded-lg border border-bronze-400/30 bg-vellum-100 px-2.5 py-1 text-[11px] font-semibold text-ink-700 hover:bg-vellum-300"
                  >
                    <SlidersHorizontal className="h-3 w-3" /> Edit Lv
                  </button>
                ) : (
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={saveQuickStats}
                      disabled={submitting}
                      className="rounded-lg bg-bronze-600 px-2.5 py-1 text-[11px] font-semibold text-vellum-50 hover:bg-bronze-700"
                    >
                      Save
                    </button>
                    <button
                      onClick={() => setEditingStats(false)}
                      className="rounded-lg border border-bronze-400/30 bg-vellum-100 px-2 py-1 text-[11px] text-ink-700"
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap gap-1.5">
                {activeState.account.role.split('/').map((chip) => (
                  <span
                    key={chip}
                    className="rounded-full border border-bronze-400/25 bg-vellum-100 px-2.5 py-0.5 text-[11px] font-medium text-ink-700"
                  >
                    {chip.trim()}
                  </span>
                ))}
              </div>

              {editingStats ? (
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <label className="space-y-1">
                    <span className="text-[10px] font-semibold text-ink-500">Castle Lv</span>
                    <input
                      type="number"
                      value={castleInput}
                      onChange={(e) => setCastleInput(e.target.value)}
                      className="w-full rounded-lg border border-bronze-400/35 bg-vellum-100 px-2.5 py-1.5 text-ink-900 focus:border-bronze-600 focus:outline-none"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[10px] font-semibold text-ink-500">ToK Lv</span>
                    <input
                      type="number"
                      value={tokInput}
                      onChange={(e) => setTokInput(e.target.value)}
                      className="w-full rounded-lg border border-bronze-400/35 bg-vellum-100 px-2.5 py-1.5 text-ink-900 focus:border-bronze-600 focus:outline-none"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[10px] font-semibold text-ink-500">Forge Lv</span>
                    <input
                      type="number"
                      value={forgeInput}
                      onChange={(e) => setForgeInput(e.target.value)}
                      className="w-full rounded-lg border border-bronze-400/35 bg-vellum-100 px-2.5 py-1.5 text-ink-900 focus:border-bronze-600 focus:outline-none"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[10px] font-semibold text-ink-500">VIP Lv</span>
                    <input
                      type="number"
                      value={vipInput}
                      onChange={(e) => setVipInput(e.target.value)}
                      className="w-full rounded-lg border border-bronze-400/35 bg-vellum-100 px-2.5 py-1.5 text-ink-900 focus:border-bronze-600 focus:outline-none"
                    />
                  </label>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="rounded-xl bg-vellum-100 px-3 py-2 border border-bronze-400/15">
                    <div className="text-[10px] text-ink-500">Castle / ToK</div>
                    <div className="font-semibold text-ink-900">
                      Lv {activeState.account.castle_level} · ToK {activeState.account.tok_level}
                    </div>
                  </div>
                  <div className="rounded-xl bg-vellum-100 px-3 py-2 border border-bronze-400/15">
                    <div className="text-[10px] text-ink-500">Forge / VIP</div>
                    <div className="font-semibold text-ink-900">
                      Lv {activeState.account.forge_level} · VIP {activeState.account.vip_level}
                    </div>
                  </div>
                </div>
              )}

              {activeState.account.server_number === 591 &&
                activeState.account.name.toLowerCase() === 'engine' && (
                  <div className="flex items-start gap-2 rounded-xl border border-[#A6701D]/30 bg-[#A6701D]/10 px-3 py-2 text-[11px] text-[#6E490D]">
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span>
                      Keep Castle at <strong>Lv 8</strong> on #591 so the Novice Space Portal remains valid for free migration to #590.
                    </span>
                  </div>
                )}

              {activeState.account.notes && (
                <ul className="space-y-1 text-[11px] leading-relaxed text-ink-700">
                  {toBullets(activeState.account.notes).map((line, i) => (
                    <li key={i} className="flex items-start gap-1.5">
                      <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-bronze-600" />
                      <span>{line}</span>
                    </li>
                  ))}
                </ul>
              )}

              <div className="flex items-center justify-between pt-1">
                {activeState.unconfirmed_count > 0 ? (
                  <button
                    onClick={confirmAllHistory}
                    disabled={submitting}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#2E7D52]/15 px-3 py-1.5 text-[11px] font-semibold text-[#1F5A39] hover:bg-[#2E7D52]/25"
                  >
                    <ShieldCheck className="h-3.5 w-3.5" /> Confirm {activeState.unconfirmed_count} history stats
                  </button>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#2E7D52]">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Stats confirmed
                  </span>
                )}
              </div>
            </div>
          )}

          {/* Add New Account Basic Info Form */}
          <div className="border-t border-bronze-400/20 pt-4">
            {!showAddForm ? (
              <button
                onClick={() => setShowAddForm(true)}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-bronze-500/45 bg-vellum-200/50 py-2.5 text-xs font-semibold text-bronze-700 transition hover:bg-vellum-300/60"
              >
                <UserPlus className="h-4 w-4" /> Add New Account
              </button>
            ) : (
              <form
                onSubmit={handleCreateAccount}
                className="space-y-3 rounded-2xl border border-bronze-400/30 bg-vellum-200/80 p-4"
              >
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 font-display text-xs font-bold text-ink-900">
                    <Plus className="h-3.5 w-3.5 text-bronze-700" /> Add Account
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setShowAddForm(false);
                      setErrorMsg(null);
                    }}
                    className="text-[11px] text-ink-500 hover:text-ink-900"
                  >
                    Cancel
                  </button>
                </div>

                {errorMsg && (
                  <p className="rounded-lg bg-[#B84435]/10 px-2.5 py-1.5 text-[11px] text-[#8F3226]">
                    {errorMsg}
                  </p>
                )}

                <div className="grid grid-cols-3 gap-2">
                  <label className="col-span-2 space-y-1">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-ink-500">
                      Account Name
                    </span>
                    <input
                      type="text"
                      value={newName}
                      onChange={(e) => setNewName(e.target.value)}
                      placeholder="e.g. Vanguard"
                      className="w-full rounded-xl border border-bronze-400/30 bg-vellum-100 px-3 py-2 text-xs text-ink-900 focus:border-bronze-600 focus:outline-none"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-ink-500">
                      Server #
                    </span>
                    <input
                      type="number"
                      value={newServer}
                      onChange={(e) => setNewServer(e.target.value)}
                      className="w-full rounded-xl border border-bronze-400/30 bg-vellum-100 px-3 py-2 text-xs text-ink-900 focus:border-bronze-600 focus:outline-none"
                    />
                  </label>
                </div>

                <div className="space-y-1.5">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-ink-500">
                    Purpose Chips
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {PURPOSE_CHIPS.map((chip) => {
                      const active = selectedPurposes.includes(chip);
                      return (
                        <button
                          key={chip}
                          type="button"
                          onClick={() => togglePurpose(chip)}
                          className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
                            active
                              ? 'border-bronze-600 bg-bronze-600 text-vellum-50'
                              : 'border-bronze-400/30 bg-vellum-100 text-ink-700 hover:bg-vellum-300/60'
                          }`}
                        >
                          {chip}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <label className="block space-y-1">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-ink-500">
                    Short Note (Optional)
                  </span>
                  <input
                    type="text"
                    value={newNote}
                    onChange={(e) => setNewNote(e.target.value)}
                    placeholder="e.g. Gathering & RSS feeder on Server 590"
                    className="w-full rounded-xl border border-bronze-400/30 bg-vellum-100 px-3 py-2 text-xs text-ink-900 focus:border-bronze-600 focus:outline-none"
                  />
                </label>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full rounded-xl bg-bronze-600 py-2 text-xs font-semibold text-vellum-50 transition hover:bg-bronze-700 disabled:opacity-50"
                >
                  {submitting ? 'Creating...' : 'Create Account'}
                </button>
              </form>
            )}
          </div>
        </div>
      </aside>
    </div>
  );
}
