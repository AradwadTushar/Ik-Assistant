import { beforeEach, describe, expect, it } from 'vitest';
import {
  addChatMessage,
  clearChatHistory,
  confirmAllHistoryForAccount,
  createChatSession,
  getAccountFullState,
  getAllAccounts,
  getChatHistory,
  getRelevantMemoriesForPrompt,
  getServerClock,
  getTokSkills,
  listAccountMemories,
  listChatSessions,
  listStrategyPlans,
  resetDbForTests,
} from '@/lib/db';
import { formatServerAge, parseServerAgeInput, projectServerWeekEvents } from '@/lib/events-schedule';
import { ensureSeeded } from '@/lib/seed';
import { executeIkTool } from '@/lib/tools';

describe('SQLite State Engine, KB & Tool Guardrails', () => {
  beforeEach(() => {
    const db = resetDbForTests(':memory:');
    ensureSeeded(db);
  });

  it('seeds all 3 accounts with accurate servers, roles, and unconfirmed_from_history tags', () => {
    const accounts = getAllAccounts();
    expect(accounts.map((a) => a.name)).toEqual(['Oshawa', 'Antibody', 'Engine']);

    const oshawa = getAccountFullState('Oshawa')!;
    expect(oshawa.account.role).toBe('Main');
    expect(oshawa.account.server_number).toBe(590);
    expect(oshawa.unconfirmed_count).toBeGreaterThan(0);

    const antibody = getAccountFullState('Antibody')!;
    expect(antibody.account.role).toBe('Event Partner');
    expect(antibody.account.server_number).toBe(590);

    const engine = getAccountFullState('Engine')!;
    expect(engine.account.role).toBe('Loot Farm');
    expect(engine.account.server_number).toBe(591);
    expect(engine.account.castle_level).toBe(8);
    expect(engine.account.castle_confirmed).toBe('confirmed');
  });

  it('enforces exact ToK unlock levels (Oaken Guard at 35, Fighting Master at 28, Assist at 39)', () => {
    const at30 = getTokSkills({ maxLevel: 30 }).map((s) => s.name);
    expect(at30).toContain('Fighting Master');
    expect(at30).toContain('Adrenaline Rush');
    expect(at30).toContain('Concentration');
    expect(at30).not.toContain('Oaken Guard');
    expect(at30).not.toContain('Assist');
    expect(at30).not.toContain('Cleave');
  });

  it('triggers zero-hallucination unverified guard for unknown event currencies', () => {
    const unknown = executeIkTool('check_currency_carryover', {
      currency_name: 'Astral Sun Crests',
    });
    const res = unknown.result as { found: boolean; carryover_status: string };
    expect(res.found).toBe(false);
    expect(res.carryover_status).toBe('unverified');

    const grails = executeIkTool('check_currency_carryover', {
      currency_name: 'Eternal Grails',
    });
    const gRes = grails.result as { found: boolean; rule: { carryover_status: string } };
    expect(gRes.found).toBe(true);
    expect(gRes.rule.carryover_status).toBe('carries_over');
  });

  it('mutates account & Immortal state via tool calls and confirms history items', () => {
    const res1 = executeIkTool('update_account_state', {
      account_name: 'Oshawa',
      gems: 41200,
      reason: 'User reported new gem count',
    });
    expect(res1.record.mutated).toBe(true);

    const res2 = executeIkTool('update_march_immortal', {
      account_name: 'Oshawa',
      immortal_name: 'Merlin',
      stars: 4,
      affinity_level: 12,
      radiance_level: 2,
      immortal_class: 'Magic',
      equipment_summary: 'Lv 30 Gold 4/4',
      equipment_resonance: 'Water 4/4',
      reason: 'Merlin hit 4 stars & Affinity 12',
    });
    expect(res2.record.mutated).toBe(true);

    const res3 = executeIkTool('pin_march_plan', {
      account_name: 'Oshawa',
      march_slot: 1,
      title: 'Swap Yoshitsune -> Himiko in Season 2',
      detail: 'Keep grails stocked for Himiko chests',
    });
    expect(res3.record.mutated).toBe(true);

    const oshawa = getAccountFullState('Oshawa')!;
    expect(oshawa.account.gems).toBe(41200);
    const merlin = oshawa.marches[0].immortals.find((i) => i.immortal_name === 'Merlin')!;
    expect(merlin.stars).toBe(4);
    expect(merlin.affinity_level).toBe(12);
    expect(merlin.radiance_level).toBe(2);
    expect(merlin.equipment_resonance).toBe('Water 4/4');
    expect(merlin.confirmed_state).toBe('confirmed');
    expect(oshawa.marches[0].pinned_plans.some((p) => p.title.includes('Himiko'))).toBe(true);

    const confirmedCount = confirmAllHistoryForAccount('Oshawa');
    expect(confirmedCount).toBeGreaterThan(0);
    expect(getAccountFullState('Oshawa')!.unconfirmed_count).toBe(0);
  });

  it('enforces strict elemental filtering in query_immortal_roster & analyze_march_composition', () => {
    const shadowRes = executeIkTool('query_immortal_roster', { element: 'Shadow' });
    const shadowPayload = shadowRes.result as {
      count: number;
      immortals: Array<{ name: string; element: string }>;
    };
    expect(shadowPayload.count).toBeGreaterThanOrEqual(7);
    expect(shadowPayload.immortals.every((i) => i.element === 'Shadow')).toBe(true);
    const names = shadowPayload.immortals.map((i) => i.name);
    expect(names).toContain('Himiko');
    expect(names).toContain('Siegfried');
    expect(names).not.toContain('Cyrus the Great');
    expect(names).not.toContain('Peter the Great');
    expect(names).not.toContain('Empress Wu');

    const badMarch = executeIkTool('analyze_march_composition', {
      account_name: 'Oshawa',
      target_element: 'Shadow',
      immortals: ['Himiko', 'Siegfried', 'Cyrus the Great', 'Peter the Great'],
    }).result as { aura_intact: boolean; element_mismatch_errors: string[] };
    expect(badMarch.aura_intact).toBe(false);
    expect(badMarch.element_mismatch_errors.some((e) => e.includes('Cyrus the Great'))).toBe(true);
    expect(badMarch.element_mismatch_errors.some((e) => e.includes('Peter the Great'))).toBe(true);

    const goodMarch = executeIkTool('analyze_march_composition', {
      account_name: 'Oshawa',
      target_element: 'Shadow',
      immortals: ['Himiko', 'Elizabeth Báthory', 'Siegfried', 'Bjorn'],
    }).result as { aura_intact: boolean; element_mismatch_errors: string[]; has_frontline: boolean };
    expect(goodMarch.aura_intact).toBe(true);
    expect(goodMarch.element_mismatch_errors).toHaveLength(0);
    expect(goodMarch.has_frontline).toBe(true);
  });

  it('persists, deduplicates, and retrieves FTS5 memories across New Chat resets', () => {
    const first = executeIkTool('upsert_memory', {
      account_name: 'Oshawa',
      memory_key: 'shadow_march_goal',
      category: 'goal',
      summary: 'Save Shadow event chests to unlock Himiko first (100 coins -> 2 chests)',
      importance: 9,
    });
    expect(first.record.mutated).toBe(true);

    const second = executeIkTool('upsert_memory', {
      account_name: 'Oshawa',
      memory_key: 'shadow_march_goal',
      category: 'goal',
      summary: 'Target endgame 4-Shadow march starting with Himiko then Siegfried',
      importance: 9,
    });
    expect(second.record.mutated).toBe(true);

    const oshawa = getAccountFullState('Oshawa')!;
    clearChatHistory(oshawa.account.id);

    const activeMems = listAccountMemories(oshawa.account.id, { status: 'active' });
    const goalMatches = activeMems.filter((m) => m.memory_key === 'shadow_march_goal');
    expect(goalMatches).toHaveLength(1);
    expect(goalMatches[0].reinforcement_count).toBe(2);

    const retrieved = getRelevantMemoriesForPrompt(oshawa.account.id, 'Himiko Shadow march chest');
    expect(retrieved.some((m) => m.memory_key === 'shadow_march_goal')).toBe(true);
  });

  it('manages multi-session chat threads, structured Strategy Plans, and DD HH:MM:SS server calendar math', () => {
    const oshawa = getAccountFullState('Oshawa')!;
    const sess1 = createChatSession(oshawa.account.id, 'Dec 6 KotH Planning');
    const sess2 = createChatSession(oshawa.account.id, 'Shadow Pivot');
    addChatMessage(oshawa.account.id, 'user', 'First thread prompt', null, null, sess1.id);
    addChatMessage(oshawa.account.id, 'user', 'Second thread prompt', null, null, sess2.id);

    expect(listChatSessions(oshawa.account.id).length).toBeGreaterThanOrEqual(2);
    expect(getChatHistory(oshawa.account.id, 10, sess1.id).map((m) => m.content)).toEqual(['First thread prompt']);
    expect(getChatHistory(oshawa.account.id, 10, sess2.id).map((m) => m.content)).toEqual(['Second thread prompt']);

    const planRes = executeIkTool('save_strategy_plan', {
      account_name: 'Oshawa',
      plan_type: 'koth',
      title: 'Dec 6 KotH Speedup Dump',
      event_name: 'King of the Hill (KotH)',
      target_date: '2026-12-06',
      resources: [{ label: 'Speedups', have: '1,169 chests', target: 'Burn 80% on Stage 4' }],
      stages: [
        { phase: 'Stage 1: Troops', day_window: 'Sun 12/6', actions: ['Pre-train barracks'], chest_budget: '100 chests' },
        { phase: 'Stage 4: Power', day_window: 'Wed 12/9', actions: ['Academy + Building rush'], chest_budget: '850 chests' },
      ],
    });
    expect(planRes.record.mutated).toBe(true);

    const plans = listStrategyPlans('Oshawa');
    expect(plans).toHaveLength(1);
    expect(plans[0].stages).toHaveLength(2);

    executeIkTool('update_plan_stage', {
      account_name: 'Oshawa',
      plan_title_or_id: 'Dec 6 KotH Speedup Dump',
      stage_id_or_phase: 'stage_1',
      completed: true,
    });
    const afterStage = listStrategyPlans('Oshawa')[0];
    expect(afterStage.stages[0].completed).toBe(true);
    expect(afterStage.stages[1].completed).toBe(false);

    // Server #590 age clock verification: 48D 18:47:32 anchored at 2026-11-29T18:54:00Z
    const parsedSec = parseServerAgeInput('48D 18:47:32');
    expect(parsedSec).toBe(48 * 86400 + 18 * 3600 + 47 * 60 + 32);
    expect(formatServerAge(parsedSec!)).toBe('48D 18:47:32');

    const clock590 = getServerClock(590)!;
    const wk2 = projectServerWeekEvents(clock590, 1, Date.parse('2026-11-30T00:00:00Z'));
    expect(wk2.spans.some((s) => s.rule.id === 'koth' && s.startDateIso === '2026-12-06')).toBe(true);
  });
});
