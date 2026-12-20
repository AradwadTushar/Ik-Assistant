import { beforeEach, describe, expect, it } from 'vitest';
import {
  getAccountFullState,
  getAllImmortals,
  listAccountMemories,
  resetDbForTests,
  upsertAccountMemory,
} from '@/lib/db';
import { evaluateBuildFeasibility, extractUserBudgetProfile } from '@/lib/feasibility';
import { ensureSeeded } from '@/lib/seed';
import { executeIkTool } from '@/lib/tools';

describe('Deterministic Feasibility Engine & Memory Hygiene Evals', () => {
  beforeEach(() => {
    const db = resetDbForTests(':memory:');
    ensureSeeded(db);
  });

  it('Golden Case: Shadow-Chaos (Tutankhamun + Himiko + Athena + Fu Fei) flags Dragon bottleneck & 2-Chaos split penalty', () => {
    const oshawa = getAccountFullState('Oshawa')!;
    upsertAccountMemory('Oshawa', {
      memory_key: 'monthly_spend_cap',
      category: 'preference',
      summary: 'Low-spend budget around ₹1000/month',
      source: 'user',
      importance: 9,
    });

    const res = executeIkTool('evaluate_build_feasibility', {
      account_name: 'Oshawa',
      candidate_immortals: ['Tutankhamun', 'Himiko', 'Athena', 'Fu Fei'],
      target_element: 'Shadow',
      proposed_pass_tier: 'advanced_2250',
    });

    const report = res.result as ReturnType<typeof evaluateBuildFeasibility>;
    expect(report.dragon_impact.is_bottleneck).toBe(true);
    expect(report.dragon_impact.primary_dragon).toBe('Glyndwr');
    expect(report.dragon_impact.summary).toContain('Lv 5/15/25');
    expect(report.chaos_rule_triggered).toBe(true);
    expect(report.chaos_count).toBe(2);
    expect(report.global_blockers.some((b) => b.includes('1 Chaos hero'))).toBe(true);
    expect(report.global_blockers.some((b) => b.includes('Element pivot'))).toBe(true);
    expect(report.aspirational_set.map((h) => h.name)).toEqual(
      expect.arrayContaining(['Athena', 'Fu Fei'])
    );
    expect(report.budget_fit.fits_monthly_budget).toBe(false);
    expect(report.budget_fit.note).toContain('₹2250');
    expect(report.global_unknowns.length).toBeGreaterThan(0);
    expect(oshawa.account.server_number).toBe(590);
  });

  it('VIP Paywall Case: flags Elizabeth Báthory as vip_gated hard blocker for low-spend/F2P', () => {
    const res = executeIkTool('evaluate_build_feasibility', {
      account_name: 'Oshawa',
      candidate_immortals: ['Elizabeth Báthory', 'Himiko'],
      target_element: 'Shadow',
      proposed_pass_tier: 'normal_550',
    });

    const report = res.result as ReturnType<typeof evaluateBuildFeasibility>;
    const eliz = report.aspirational_set.find((h) => h.name.includes('Elizabeth'));
    expect(eliz).toBeDefined();
    expect(eliz?.spend_tier).toBe('vip_gated');
    expect(eliz?.feasible_for_profile).toBe(false);
    expect(eliz?.blockers[0]).toMatch(/VIP 10|paywall/i);
  });

  it('Memory Hygiene: model-inferred budget does NOT override user-stated ₹1000/mo budget', () => {
    upsertAccountMemory('Oshawa', {
      memory_key: 'user_budget_cap',
      category: 'constraint',
      summary: 'Monthly budget is ₹1000',
      source: 'user',
      importance: 9,
    });
    upsertAccountMemory('Oshawa', {
      memory_key: 'model_hallucinated_budget',
      category: 'preference',
      summary: 'Budget is ₹50000/month whale',
      source: 'model',
      importance: 10,
    });

    const mems = listAccountMemories('Oshawa', { status: 'active' });
    const profile = extractUserBudgetProfile(mems);
    expect(profile.monthly_budget_inr).toBe(1000);

    const oshawa = getAccountFullState('Oshawa')!;
    const normalPassCheck = evaluateBuildFeasibility({
      accountState: oshawa,
      immortalsKb: getAllImmortals(),
      memories: mems,
      serverAgeDays: 49,
      candidateNames: ['Himiko'],
      targetElement: 'Shadow',
      proposedPassTier: 'normal_550',
    });
    expect(normalPassCheck.budget_fit.fits_monthly_budget).toBe(true);
  });

  it('Plan Guardrail: save_strategy_plan appends Feasibility Check warning when 2+ Chaos heroes are in a plan', () => {
    const res = executeIkTool('save_strategy_plan', {
      account_name: 'Oshawa',
      plan_type: 'march_build',
      title: 'Shadow-Chaos Endgame',
      summary: 'Long-term goal',
      stages: [
        {
          phase: 'Chaos Unlock',
          actions: ['Unlock Athena and Fu Fei simultaneously'],
        },
      ],
    });

    const out = res.result as {
      ok: boolean;
      plan?: { summary: string };
      feasibility_warnings?: string[];
    };
    expect(out.ok).toBe(true);
    expect(out.feasibility_warnings?.length).toBeGreaterThan(0);
    expect(out.plan?.summary).toContain('Feasibility Check:');
  });
});
