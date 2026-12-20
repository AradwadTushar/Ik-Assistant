import { beforeEach, describe, expect, it } from 'vitest';
import {
  addMarch,
  deleteMarch,
  deleteMarchImmortal,
  getAccountFullState,
  getAllImmortals,
  getEventsCatalog,
  listChroniclesKB,
  listItemsKB,
  resetDbForTests,
} from '@/lib/db';
import { ensureSeeded } from '@/lib/seed';
import { executeIkTool } from '@/lib/tools';

describe('Enriched KB, March CRUD & What-If Simulator', () => {
  beforeEach(() => {
    const db = resetDbForTests(':memory:');
    ensureSeeded(db);
  });

  it('seeds all 12 Chaos immortals with portrait paths and 100% active skill descriptions', () => {
    const all = getAllImmortals();
    const chaos = all.filter((i) => i.element === 'Chaos');
    expect(chaos.length).toBeGreaterThanOrEqual(12);
    for (const c of ['Loki', 'Fu Fei', 'Nine Tails', 'Apollo', 'Medusa', 'Horus', 'Great Tengu', 'Ares']) {
      const hit = chaos.find((i) => i.name === c);
      expect(hit).toBeDefined();
      expect(hit?.portrait_path).toMatch(/^\/images\/immortals\/.+_icon\.png$/);
      expect(hit?.active_skill_desc.length).toBeGreaterThan(10);
    }
    const missingSkills = all.filter((i) => !i.active_skill_desc || !i.active_skill_name);
    expect(missingSkills).toHaveLength(0);
  });

  it('seeds items_kb (Ability Stones, Cold Coins), chronicles_kb, and Contention of Relics rewards', () => {
    const items = listItemsKB('Ability Stone');
    expect(items.length).toBeGreaterThanOrEqual(1);
    const chronicles = listChroniclesKB();
    expect(chronicles.length).toBeGreaterThanOrEqual(4);
    const events = getEventsCatalog();
    const cor = events.find((e) => e.name.includes('Contention of Relics'));
    expect(cor).toBeDefined();
    expect(cor?.solo_rewards).toBeTruthy();
    expect(cor?.alliance_rewards).toBeTruthy();
    const lof = events.find((e) => e.name.includes('Frostborne'));
    expect(lof?.server_rewards).toBeTruthy();
  });

  it('supports deleting an immortal from a march slot and deleting a march', () => {
    const newMarch = addMarch('Oshawa', { name: 'Temp Test March', element: 'Fire' });
    expect(newMarch).not.toBeNull();
    const delImm = deleteMarchImmortal('Oshawa', 1, 'front_left');
    expect(delImm.deleted).toBe(true);
    const afterImm = getAccountFullState('Oshawa');
    expect(afterImm?.marches[0].immortals.some((i) => i.position === 'front_left')).toBe(false);

    const delMarchOk = deleteMarch(newMarch!.id);
    expect(delMarchOk).toBe(true);
    const afterMarch = getAccountFullState('Oshawa');
    expect(afterMarch?.marches.some((m) => m.id === newMarch!.id)).toBe(false);
  });

  it('simulates what-if march swaps and looks up items/chronicles via tools', () => {
    const sim = executeIkTool('simulate_march_swap', {
      account_name: 'Oshawa',
      march_slot: 1,
      remove_immortals: ['Yoshitsune'],
      add_immortals: ['Loki'],
    });
    const res = sim.result as {
      after: { count: number; auraIntact: boolean; chaosCount: number };
      added_feasibility: { aspirational_set: unknown[]; feasible_set: unknown[] };
    };
    expect(res.after.chaosCount).toBe(1);
    expect(res.after.auraIntact).toBe(true);
    expect(res.added_feasibility).toBeDefined();

    const kbTool = executeIkTool('lookup_items_and_chronicles', { query: 'Frostborne' });
    const kbRes = kbTool.result as {
      items: unknown[];
      cosmetics: unknown[];
      systems: unknown[];
      shops: unknown[];
      chronicles: unknown[];
      events: unknown[];
    };
    expect(kbRes.events.length).toBeGreaterThanOrEqual(1);

    const skinTool = executeIkTool('lookup_items_and_chronicles', { query: 'Abyssal Temple' });
    const skinRes = skinTool.result as { cosmetics: Array<{ name: string; image_path: string | null }> };
    expect(skinRes.cosmetics.length).toBeGreaterThanOrEqual(1);
    expect(skinRes.cosmetics[0].image_path).toMatch(/^\/images\/skins\/.+\.png$/);

    const shopTool = executeIkTool('lookup_items_and_chronicles', { query: 'Cold Coin' });
    const shopRes = shopTool.result as { items: Array<{ icon_path: string | null }>; shops: unknown[] };
    expect(shopRes.items.length).toBeGreaterThanOrEqual(1);
    expect(shopRes.shops.length).toBeGreaterThanOrEqual(1);
  });
});
