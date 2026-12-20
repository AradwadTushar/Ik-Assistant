'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  Archive,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Circle,
  ClipboardList,
  Loader2,
  MessageSquarePlus,
  Package,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type { AccountFullState, PlanStatus, PlanType, StrategyPlan } from '@/lib/types';

interface PlansTabProps {
  activeAccount: AccountFullState;
  onOpenChatWithPrompt: (prompt: string) => void;
}

const PLAN_TYPE_BADGE: Record<string, { label: string; style: string }> = {
  march_build: { label: 'March Build', style: 'border-[#7C3AED]/30 bg-[#F5F3FF] text-[#5B21B6]' },
  event: { label: 'Event', style: 'border-[#2563EB]/30 bg-[#EFF6FF] text-[#1D4ED8]' },
  migration: { label: 'Migration', style: 'border-[#0D9488]/30 bg-[#F0FDFA] text-[#0F766E]' },
  koth: { label: 'KotH', style: 'border-[#B45309]/35 bg-[#FDF2E6] text-[#9A3412]' },
  custom: { label: 'Growth / Custom', style: 'border-bronze-500/35 bg-vellum-300 text-bronze-700' },
};

export function PlansTab({ activeAccount, onOpenChatWithPrompt }: PlansTabProps) {
  const [plans, setPlans] = useState<StrategyPlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'active' | 'completed' | 'all'>('active');
  const [collapsedPlans, setCollapsedPlans] = useState<Record<number, boolean>>({});
  const [creating, setCreating] = useState(false);
  const [newType, setNewType] = useState<PlanType>('march_build');
  const [newTitle, setNewTitle] = useState('');
  const [newEvent, setNewEvent] = useState('');
  const [newTargetDate, setNewTargetDate] = useState('');

  const loadPlans = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(
        `/api/plans?account=${encodeURIComponent(activeAccount.account.name)}&status=all`
      );
      if (res.ok) {
        const json = await res.json();
        setPlans(json.plans || []);
      }
    } finally {
      setLoading(false);
    }
  }, [activeAccount.account.name]);

  useEffect(() => {
    loadPlans();
  }, [loadPlans]);

  const toggleStage = async (planId: number, stageId: string, completed: boolean) => {
    setPlans((prev) =>
      prev.map((p) => {
        if (p.id !== planId) return p;
        const nextStages = p.stages.map((s) => (s.id === stageId ? { ...s, completed } : s));
        return { ...p, stages: nextStages };
      })
    );
    const res = await fetch('/api/plans', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: planId, stage_id: stageId, completed }),
    });
    if (res.ok) {
      const json = await res.json();
      if (json.plan) {
        setPlans((prev) => prev.map((p) => (p.id === planId ? json.plan : p)));
      }
    }
  };

  const setStatus = async (planId: number, status: PlanStatus) => {
    const res = await fetch('/api/plans', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: planId, status }),
    });
    if (res.ok) {
      const json = await res.json();
      if (json.plan) {
        setPlans((prev) => prev.map((p) => (p.id === planId ? json.plan : p)));
      }
    }
  };

  const deletePlan = async (planId: number) => {
    const res = await fetch(`/api/plans?id=${planId}`, { method: 'DELETE' });
    if (res.ok) {
      setPlans((prev) => prev.filter((p) => p.id !== planId));
    }
  };

  const createQuickPlan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    const res = await fetch('/api/plans', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        account: activeAccount.account.name,
        plan_type: newType,
        title: newTitle.trim(),
        event_name: newEvent.trim(),
        target_date: newTargetDate.trim(),
        summary: 'Drafted checklist — tap Refine in Chat to optimize milestones & resources.',
        stages: [
          { phase: 'Phase 1: Core Requirements & Resource Check', actions: ['Verify current heroes, shards, chests, and bottlenecks'], completed: false },
          { phase: 'Phase 2: Execution & Milestones', actions: ['Complete prioritized upgrades and checkpoints on schedule'], completed: false },
        ],
      }),
    });
    if (res.ok) {
      setNewTitle('');
      setNewEvent('');
      setNewTargetDate('');
      setCreating(false);
      await loadPlans();
    }
  };

  const visiblePlans = plans.filter((p) => (filter === 'all' ? true : p.status === filter));

  return (
    <div className="mx-auto max-w-5xl space-y-5 pb-10">
      {/* Header + Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-bold text-ink-900">
            Strategy Plans
          </h1>
          <p className="text-xs text-ink-500">
            Long-term march builds, progression roadmaps & event plans co-created with Strategist for {activeAccount.account.name}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() =>
              onOpenChatWithPrompt(
                `Help me create a personalized strategy plan for ${activeAccount.account.name}. Ask what goal I want to plan (long-term March Build, Castle/ToK progression, Migration prep, or an upcoming Event), factor in my inventory & timeline, and save structured checklist stages.`
              )
            }
            className="inline-flex items-center gap-1.5 rounded-xl bg-bronze-600 px-3.5 py-2 text-xs font-semibold text-vellum-50 shadow-parchment transition hover:bg-bronze-700"
          >
            <Sparkles className="h-3.5 w-3.5" /> Co-Plan in Chat
          </button>
          <button
            onClick={() => setCreating((v) => !v)}
            className="inline-flex items-center gap-1 rounded-xl border border-bronze-400/35 bg-vellum-100 px-3 py-2 text-xs font-semibold text-ink-700 hover:bg-vellum-300"
          >
            <Plus className="h-3.5 w-3.5" /> Quick Plan
          </button>
        </div>
      </div>

      {/* Filter Pills + Collapse/Expand All */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          {(['active', 'completed', 'all'] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setFilter(tab)}
              className={`rounded-full border px-3 py-1 text-xs font-semibold capitalize transition ${
                filter === tab
                  ? 'border-bronze-600 bg-bronze-600 text-vellum-50'
                  : 'border-bronze-400/25 bg-vellum-100 text-ink-600 hover:bg-vellum-300'
              }`}
            >
              {tab} ({tab === 'all' ? plans.length : plans.filter((p) => p.status === tab).length})
            </button>
          ))}
        </div>

        {visiblePlans.length > 1 && (
          <button
            type="button"
            onClick={() => {
              const allCollapsed = visiblePlans.every((p) => collapsedPlans[p.id]);
              const next: Record<number, boolean> = {};
              for (const p of visiblePlans) next[p.id] = !allCollapsed;
              setCollapsedPlans(next);
            }}
            className="inline-flex items-center gap-1 rounded-full border border-bronze-400/25 bg-vellum-100 px-3 py-1 text-[11px] font-semibold text-ink-700 hover:bg-vellum-300"
          >
            {visiblePlans.every((p) => collapsedPlans[p.id]) ? (
              <>
                <ChevronDown className="h-3.5 w-3.5" /> Expand all
              </>
            ) : (
              <>
                <ChevronUp className="h-3.5 w-3.5" /> Collapse all
              </>
            )}
          </button>
        )}
      </div>

      {/* Quick Create Form */}
      {creating && (
        <form
          onSubmit={createQuickPlan}
          className="rounded-2xl border border-bronze-400/35 bg-vellum-100 p-4 shadow-parchment space-y-3"
        >
          <div className="text-xs font-bold text-ink-900">Create Quick Strategy Plan</div>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-4">
            <select
              value={newType}
              onChange={(e) => setNewType(e.target.value as PlanType)}
              className="rounded-xl border border-bronze-400/25 bg-vellum-200 px-3 py-2 text-xs font-semibold text-ink-900 focus:border-bronze-500 focus:outline-none"
            >
              <option value="march_build">March Build</option>
              <option value="event">Event Prep</option>
              <option value="koth">King of the Hill</option>
              <option value="migration">Migration</option>
              <option value="custom">Castle / Custom</option>
            </select>
            <input
              type="text"
              required
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Title (e.g. Shadow March Roadmap)"
              className="rounded-xl border border-bronze-400/25 bg-vellum-200 px-3 py-2 text-xs text-ink-900 focus:border-bronze-500 focus:outline-none"
            />
            <input
              type="text"
              value={newEvent}
              onChange={(e) => setNewEvent(e.target.value)}
              placeholder="Focus / Event (optional)"
              className="rounded-xl border border-bronze-400/25 bg-vellum-200 px-3 py-2 text-xs text-ink-900 focus:border-bronze-500 focus:outline-none"
            />
            <input
              type="date"
              value={newTargetDate}
              onChange={(e) => setNewTargetDate(e.target.value)}
              className="rounded-xl border border-bronze-400/25 bg-vellum-200 px-3 py-2 text-xs text-ink-900 focus:border-bronze-500 focus:outline-none"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setCreating(false)}
              className="rounded-lg px-3 py-1.5 text-xs font-medium text-ink-500 hover:bg-vellum-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-bronze-600 px-3.5 py-1.5 text-xs font-semibold text-vellum-50 hover:bg-bronze-700"
            >
              Save Plan
            </button>
          </div>
        </form>
      )}

      {/* Plans List */}
      {loading ? (
        <div className="flex h-40 items-center justify-center text-ink-500">
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          <span className="text-xs">Loading plans...</span>
        </div>
      ) : visiblePlans.length === 0 ? (
        <div className="rounded-2xl border border-bronze-400/25 bg-vellum-100 p-8 text-center shadow-parchment space-y-3.5">
          <ClipboardList className="mx-auto h-8 w-8 text-bronze-600" />
          <div className="font-display text-base font-bold text-ink-900">
            No {filter === 'all' ? '' : filter} plans for {activeAccount.account.name}
          </div>
          <p className="mx-auto max-w-md text-xs text-ink-500">
            Build any kind of structured plan with the Strategist — long-term elemental march transitions, Castle &amp; ToK milestones, migration prep, or upcoming event resource plans.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            <button
              onClick={() =>
                onOpenChatWithPrompt(
                  `Help me build a long-term March Build roadmap on ${activeAccount.account.name} (#${activeAccount.account.server_number}). Verify eligible Immortals in KB, factor in my F2P constraints & current march, and save milestone stages as an interactive Plan.`
                )
              }
              className="inline-flex items-center gap-1.5 rounded-xl bg-bronze-600 px-3.5 py-2 text-xs font-semibold text-vellum-50 hover:bg-bronze-700"
            >
              <MessageSquarePlus className="h-3.5 w-3.5" /> Plan Long-Term March
            </button>
            <button
              onClick={() =>
                onOpenChatWithPrompt(
                  `Help me plan an upcoming event on ${activeAccount.account.name} (#${activeAccount.account.server_number}). Check my live event schedule, factor in the currencies & chests I tell you, and save a structured Plan.`
                )
              }
              className="inline-flex items-center gap-1.5 rounded-xl border border-bronze-400/35 bg-vellum-200 px-3.5 py-2 text-xs font-semibold text-ink-800 hover:bg-vellum-300"
            >
              <Calendar className="h-3.5 w-3.5 text-bronze-700" /> Plan Upcoming Event
            </button>
            <button
              onClick={() =>
                onOpenChatWithPrompt(
                  `Help me build a Castle / ToK or Migration growth plan for ${activeAccount.account.name} (#${activeAccount.account.server_number}). Save actionable milestone stages as an interactive Plan.`
                )
              }
              className="inline-flex items-center gap-1.5 rounded-xl border border-bronze-400/35 bg-vellum-200 px-3.5 py-2 text-xs font-semibold text-ink-800 hover:bg-vellum-300"
            >
              <Sparkles className="h-3.5 w-3.5 text-bronze-700" /> Growth / Migration Plan
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {visiblePlans.map((plan) => {
            const doneCount = plan.stages.filter((s) => s.completed).length;
            const totalCount = plan.stages.length || 1;
            const pct = Math.round((doneCount / totalCount) * 100);
            const badge = PLAN_TYPE_BADGE[plan.plan_type] || PLAN_TYPE_BADGE.custom;

            const isCollapsed = Boolean(collapsedPlans[plan.id]);

            return (
              <div
                key={plan.id}
                className="rounded-2xl border border-bronze-400/30 bg-vellum-100 p-4 shadow-parchment space-y-3"
              >
                {/* Plan Header */}
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div
                    onClick={() =>
                      setCollapsedPlans((prev) => ({ ...prev, [plan.id]: !prev[plan.id] }))
                    }
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setCollapsedPlans((prev) => ({ ...prev, [plan.id]: !prev[plan.id] }));
                      }
                    }}
                    className="min-w-0 flex-1 cursor-pointer space-y-1"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`rounded-md border px-2 py-0.5 text-[10px] font-bold uppercase ${badge.style}`}>
                        {badge.label}
                      </span>
                      {plan.target_date && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-ink-500">
                          <Calendar className="h-3 w-3 text-bronze-600" />
                          {plan.target_date}
                        </span>
                      )}
                      {plan.status === 'completed' && (
                        <span className="rounded-full bg-[#EEF5F0] px-2 py-0.5 text-[10px] font-bold text-[#265B3E]">
                          Completed
                        </span>
                      )}
                    </div>
                    <h2 className="font-display text-lg font-bold text-ink-900">
                      {plan.title}
                    </h2>
                    {!isCollapsed && plan.summary && (
                      <p className="text-xs text-ink-600">{plan.summary}</p>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() =>
                        onOpenChatWithPrompt(
                          `Let's review and refine my active plan "${plan.title}" (${doneCount}/${plan.stages.length} stages done). Here are any updated resources I have:`
                        )
                      }
                      className="inline-flex items-center gap-1 rounded-xl border border-bronze-400/30 bg-vellum-200 px-2.5 py-1.5 text-[11px] font-semibold text-bronze-700 hover:bg-vellum-300"
                    >
                      <MessageSquarePlus className="h-3 w-3" /> Refine
                    </button>
                    {plan.status === 'active' && (
                      <button
                        onClick={() => setStatus(plan.id, 'archived')}
                        title="Archive plan"
                        className="rounded-lg p-1.5 text-ink-400 hover:bg-vellum-300 hover:text-ink-800"
                      >
                        <Archive className="h-3.5 w-3.5" />
                      </button>
                    )}
                    <button
                      onClick={() => deletePlan(plan.id)}
                      title="Delete plan"
                      className="rounded-lg p-1.5 text-ink-400 hover:bg-[#FFF1F2] hover:text-[#9F1239]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setCollapsedPlans((prev) => ({ ...prev, [plan.id]: !prev[plan.id] }))
                      }
                      aria-label={isCollapsed ? 'Expand plan' : 'Collapse plan'}
                      title={isCollapsed ? 'Expand plan' : 'Collapse plan'}
                      className="rounded-lg border border-bronze-400/25 bg-vellum-200 p-1.5 text-ink-700 hover:bg-vellum-300"
                    >
                      {isCollapsed ? (
                        <ChevronDown className="h-3.5 w-3.5" />
                      ) : (
                        <ChevronUp className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                </div>

                {/* Progress Bar (always visible so collapsed cards show completion) */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px] font-semibold text-ink-600">
                    <span>Execution Progress</span>
                    <span>
                      {doneCount}/{plan.stages.length} stages ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-vellum-300">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-bronze-600 to-[#2E7D52] transition-all duration-300"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>

                {!isCollapsed && (
                  <>
                    {/* Resource Budget Strip */}
                {plan.resources.length > 0 && (
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {plan.resources.map((r, idx) => (
                      <div
                        key={idx}
                        className="rounded-xl border border-bronze-400/20 bg-vellum-200/75 px-3 py-2"
                      >
                        <div className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-ink-500">
                          <Package className="h-3 w-3 text-bronze-600" />
                          <span className="truncate">{r.label}</span>
                        </div>
                        <div className="mt-0.5 text-xs font-bold text-ink-900">{r.have}</div>
                        {r.target && (
                          <div className="text-[10px] font-medium text-bronze-700">{r.target}</div>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {/* Stage-by-Stage Interactive Checklists */}
                <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                  {plan.stages.map((st) => (
                    <div
                      key={st.id}
                      onClick={() => toggleStage(plan.id, st.id, !st.completed)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          toggleStage(plan.id, st.id, !st.completed);
                        }
                      }}
                      className={`cursor-pointer rounded-xl border p-3 transition ${
                        st.completed
                          ? 'border-[#4D7A5E]/35 bg-[#EEF5F0]/70 opacity-85'
                          : 'border-bronze-400/25 bg-vellum-200/60 hover:border-bronze-500/45 hover:bg-vellum-50'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2">
                          {st.completed ? (
                            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#2E7D52]" />
                          ) : (
                            <Circle className="h-4 w-4 shrink-0 text-bronze-600" />
                          )}
                          <div>
                            <div
                              className={`text-xs font-bold ${
                                st.completed ? 'line-through text-ink-500' : 'text-ink-900'
                              }`}
                            >
                              {st.phase}
                            </div>
                            {st.day_window && (
                              <div className="text-[10px] font-medium text-bronze-700">
                                {st.day_window}
                              </div>
                            )}
                          </div>
                        </div>
                        {st.chest_budget && (
                          <span className="shrink-0 rounded-md border border-bronze-400/25 bg-vellum-100 px-1.5 py-0.5 text-[10px] font-semibold text-ink-700">
                            {st.chest_budget}
                          </span>
                        )}
                      </div>

                      {st.actions.length > 0 && (
                        <ul className="mt-2 space-y-1 pl-6 text-[11px] text-ink-700 list-disc">
                          {st.actions.map((act, aIdx) => (
                            <li key={aIdx}>{act}</li>
                          ))}
                        </ul>
                      )}
                      {st.tip && (
                        <div className="mt-1.5 pl-6 text-[10px] italic text-ink-500">
                          Tip: {st.tip}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
                  </>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
