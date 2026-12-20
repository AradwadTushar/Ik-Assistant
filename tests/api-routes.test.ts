import { beforeEach, describe, expect, it } from 'vitest';
import { NextRequest } from 'next/server';
import { resetDbForTests } from '@/lib/db';
import { ensureSeeded } from '@/lib/seed';
import { GET as getAccounts, PATCH as patchAccounts, POST as postAccounts } from '@/app/api/accounts/route';
import { POST as postMarches, DELETE as deleteMarches } from '@/app/api/accounts/[name]/marches/route';
import { GET as getCurrencies, POST as postCurrencies } from '@/app/api/currencies/route';
import { GET as getKb } from '@/app/api/kb/route';
import { PATCH as patchImmortal } from '@/app/api/accounts/[name]/immortals/route';
import {
  DELETE as deleteMemory,
  GET as getMemories,
  PATCH as patchMemory,
  POST as postMemory,
} from '@/app/api/memories/route';
import { DELETE as deleteSession, GET as getSessions, POST as postSession } from '@/app/api/sessions/route';
import { DELETE as deletePlan, GET as getPlans, PATCH as patchPlan, POST as postPlan } from '@/app/api/plans/route';
import { GET as getServers, POST as postServer } from '@/app/api/servers/route';

describe('API route handlers integration', () => {
  beforeEach(() => {
    const db = resetDbForTests(':memory:');
    ensureSeeded(db);
  });

  it('GET /api/accounts returns all 3 accounts and supports single-account lookup', async () => {
    const reqAll = new NextRequest('http://localhost/api/accounts');
    const resAll = await getAccounts(reqAll);
    expect(resAll.status).toBe(200);
    const dataAll = await resAll.json();
    expect(dataAll.accounts).toHaveLength(3);

    const reqOne = new NextRequest('http://localhost/api/accounts?account=Engine');
    const resOne = await getAccounts(reqOne);
    expect(resOne.status).toBe(200);
    const dataOne = await resOne.json();
    expect(dataOne.account.server_number).toBe(591);
    expect(dataOne.account.castle_level).toBe(8);
  });

  it('PATCH /api/accounts and /api/accounts/[name]/immortals persist updates', async () => {
    const patchReq = new NextRequest('http://localhost/api/accounts', {
      method: 'PATCH',
      body: JSON.stringify({
        account: 'Oshawa',
        updates: { gems: 55000, castle_level: 31, castle_confirmed: 'confirmed' },
      }),
    });
    const patchRes = await patchAccounts(patchReq);
    expect(patchRes.status).toBe(200);
    const patched = await patchRes.json();
    expect(patched.account.gems).toBe(55000);
    expect(patched.account.castle_level).toBe(31);

    const immReq = new NextRequest('http://localhost/api/accounts/Oshawa/immortals', {
      method: 'PATCH',
      body: JSON.stringify({
        immortal_name: 'Merlin',
        stars: 5,
        tok_skills: ['Concentration (Lv 7)', 'Fire Nova (Lv 5)'],
      }),
    });
    const immRes = await patchImmortal(immReq, { params: Promise.resolve({ name: 'Oshawa' }) });
    expect(immRes.status).toBe(200);
    const immJson = await immRes.json();
    const merlin = immJson.marches[0].immortals.find((i: { immortal_name: string }) => i.immortal_name === 'Merlin');
    expect(merlin.stars).toBe(5);
    expect(merlin.tok_skills).toEqual(['Concentration (Lv 7)', 'Fire Nova (Lv 5)']);
  });

  it('GET/POST /api/currencies manages the Verified Event Currency Registry', async () => {
    const r1 = await getCurrencies();
    const j1 = await r1.json();
    expect(j1.currencies.length).toBeGreaterThanOrEqual(10);

    const postReq = new NextRequest('http://localhost/api/currencies', {
      method: 'POST',
      body: JSON.stringify({
        currency_name: 'Winter Snowflake',
        event_name: 'Winter Festival',
        carryover_status: 'expires',
        strategy_notes: 'Verified via tooltip',
      }),
    });
    const r2 = await postCurrencies(postReq);
    expect(r2.status).toBe(200);
    const j2 = await r2.json();
    expect(j2.currency.currency_name).toBe('Winter Snowflake');
    expect(j2.currency.carryover_status).toBe('expires');
  });

  it('GET /api/kb serves scraped Immortals (incl. Chaos), ToK skills with icons, Artifacts, Dragons, and Events Catalog', async () => {
    const r = await getKb();
    expect(r.status).toBe(200);
    const j = await r.json();
    expect(j.immortals.length).toBeGreaterThanOrEqual(85);
    const chaosHeroes = j.immortals.filter((i: { rarity: string }) => i.rarity === 'Chaos');
    expect(chaosHeroes.length).toBeGreaterThanOrEqual(6);
    const tokWithIcons = j.tokSkills.filter((s: { icon_path?: string | null }) => Boolean(s.icon_path));
    expect(tokWithIcons.length).toBeGreaterThanOrEqual(35);
    expect(j.artifacts.length).toBeGreaterThanOrEqual(13);
    expect(j.dragons.length).toBe(7);
    expect(j.eventsCatalog.length).toBeGreaterThanOrEqual(8);
  });

  it('POST /api/accounts and POST/DELETE /api/accounts/[name]/marches create accounts & manage pins', async () => {
    const createReq = new NextRequest('http://localhost/api/accounts', {
      method: 'POST',
      body: JSON.stringify({
        name: 'Vanguard',
        server_number: 590,
        role: 'Gathering / Production',
        notes: 'Farm alt',
      }),
    });
    const createRes = await postAccounts(createReq);
    expect(createRes.status).toBe(201);
    const created = await createRes.json();
    expect(created.account.name).toBe('Vanguard');
    expect(created.account.server_number).toBe(590);

    const pinReq = new NextRequest('http://localhost/api/accounts/Oshawa/marches', {
      method: 'POST',
      body: JSON.stringify({
        action: 'pin_plan',
        march_slot: 1,
        title: 'Upgrade Glyndwr to Lv 30',
        detail: 'Save dragon crystals from Bosses',
      }),
    });
    const pinRes = await postMarches(pinReq, { params: Promise.resolve({ name: 'Oshawa' }) });
    expect(pinRes.status).toBe(200);
    const pinJson = await pinRes.json();
    expect(pinJson.plan.title).toBe('Upgrade Glyndwr to Lv 30');

    const delReq = new NextRequest(
      `http://localhost/api/accounts/Oshawa/marches?plan_id=${pinJson.plan.id}`,
      { method: 'DELETE' }
    );
    const delRes = await deleteMarches(delReq, { params: Promise.resolve({ name: 'Oshawa' }) });
    expect(delRes.status).toBe(200);
  });

  it('GET/POST/PATCH/DELETE /api/memories manages persistent account memory lifecycle', async () => {
    const postReq = new NextRequest('http://localhost/api/memories', {
      method: 'POST',
      body: JSON.stringify({
        account: 'Oshawa',
        category: 'goal',
        summary: 'Unlock Himiko with 100 Shadow coins',
        importance: 9,
      }),
    });
    const postRes = await postMemory(postReq);
    expect(postRes.status).toBe(200);
    const postJson = await postRes.json();
    expect(postJson.memory.summary).toContain('Himiko');

    const getRes = await getMemories(new NextRequest('http://localhost/api/memories?account=Oshawa&status=active'));
    expect(getRes.status).toBe(200);
    const getJson = await getRes.json();
    expect(getJson.memories.some((m: { id: number }) => m.id === postJson.memory.id)).toBe(true);

    const patchRes = await patchMemory(
      new NextRequest('http://localhost/api/memories', {
        method: 'PATCH',
        body: JSON.stringify({ account: 'Oshawa', id: postJson.memory.id, status: 'completed' }),
      })
    );
    expect(patchRes.status).toBe(200);
    expect((await patchRes.json()).memory.status).toBe('completed');

    const delRes = await deleteMemory(
      new NextRequest(`http://localhost/api/memories?id=${postJson.memory.id}`, { method: 'DELETE' })
    );
    expect(delRes.status).toBe(200);
    expect((await delRes.json()).deleted).toBe(true);
  });

  it('manages /api/sessions, /api/plans, and /api/servers endpoints', async () => {
    const sPost = await postSession(
      new NextRequest('http://localhost/api/sessions', {
        method: 'POST',
        body: JSON.stringify({ account: 'Oshawa', title: 'KotH Strategy' }),
      })
    );
    expect(sPost.status).toBe(201);
    const sJson = await sPost.json();
    expect(sJson.session.title).toBe('KotH Strategy');

    const sGet = await getSessions(new NextRequest('http://localhost/api/sessions?account=Oshawa'));
    expect((await sGet.json()).sessions.some((x: { id: number }) => x.id === sJson.session.id)).toBe(true);

    const sDel = await deleteSession(new NextRequest(`http://localhost/api/sessions?id=${sJson.session.id}`, { method: 'DELETE' }));
    expect((await sDel.json()).deleted).toBe(true);

    const pPost = await postPlan(
      new NextRequest('http://localhost/api/plans', {
        method: 'POST',
        body: JSON.stringify({
          account: 'Oshawa',
          plan_type: 'koth',
          title: 'KotH Plan',
          stages: [{ phase: 'Stage 1', actions: ['Pre-train'] }],
        }),
      })
    );
    expect(pPost.status).toBe(200);
    const pJson = await pPost.json();
    expect(pJson.plan.stages).toHaveLength(1);

    const pPatch = await patchPlan(
      new NextRequest('http://localhost/api/plans', {
        method: 'PATCH',
        body: JSON.stringify({ id: pJson.plan.id, stage_id: 'stage_1', completed: true }),
      })
    );
    expect((await pPatch.json()).plan.status).toBe('completed');

    const pGet = await getPlans(new NextRequest('http://localhost/api/plans?account=Oshawa'));
    expect((await pGet.json()).plans).toHaveLength(1);

    await deletePlan(new NextRequest(`http://localhost/api/plans?id=${pJson.plan.id}`, { method: 'DELETE' }));

    const srvPost = await postServer(
      new NextRequest('http://localhost/api/servers', {
        method: 'POST',
        body: JSON.stringify({ server_number: 591, server_age_text: '32D 12:00:00', season_label: 'Prep' }),
      })
    );
    expect(srvPost.status).toBe(200);
    const srvGet = await getServers(new NextRequest('http://localhost/api/servers?server=591'));
    expect((await srvGet.json()).server.server_age_seconds).toBe(32 * 86400 + 12 * 3600);
  });
});
