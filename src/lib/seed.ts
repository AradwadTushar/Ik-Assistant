import fs from 'fs';
import path from 'path';
import type Database from 'better-sqlite3';
import { getDb, rebuildGuidesFts, upsertAccountMemory, upsertServerClock } from './db';
import type { CarryoverStatus, DragonSkillInfo } from './types';

interface VerifiedKB {
  immortals: Array<{
    name: string;
    element: string;
    rarity: string;
    role: string;
    troop_type: string;
    acquisition_source: string;
    portrait_path: string | null;
    sprite_path?: string | null;
    title?: string;
    active_skill_name?: string;
    active_skill_desc?: string;
    attributes?: Record<string, number>;
    beats_element?: string;
    weak_against_element?: string;
    best_tok_skills?: string[];
    best_artifacts?: string[];
    best_runes?: string;
    best_talent?: string;
    desired_partners?: string[];
    aliases: string[];
    notes: string;
  }>;
  tokSkills: Array<{
    name: string;
    rarity: string;
    category: string;
    unlock_level: number;
    unlock_cost: number;
    max_cost_lv8: number;
    description: string;
    best_for: string[];
    icon_path?: string | null;
  }>;
  artifacts: Array<{
    name: string;
    immortal_name: string | null;
    class_role: string;
    is_exclusive: boolean;
    effect: string;
    materials_required: string;
    icon_path?: string | null;
  }>;
  dragons?: Array<{
    name: string;
    element: string;
    icon_path: string | null;
    unlock_requirement: string;
    crystal_source: string;
    skills: DragonSkillInfo[];
    notes: string;
  }>;
  eventsCatalog?: Array<{
    name: string;
    category: string;
    duration_days: number;
    rotation_cycle_days: number;
    f2p_tier: string;
    currencies: string[];
    paid_vs_free: string;
    last_known_start: string;
    solo_rewards?: string;
    alliance_rewards?: string;
    server_rewards?: string;
    shop_rewards?: string;
    cosmetic_rewards?: string;
  }>;
  items_kb?: Array<{
    name: string;
    category: string;
    carryover_status: CarryoverStatus;
    source_events: string[];
    usage: string;
    notes: string;
    icon_path?: string | null;
  }>;
  cosmetics_kb?: Array<{
    name: string;
    category: string;
    gives_combat_stats: boolean;
    stats_summary: string;
    source: string;
    notes: string;
    image_path?: string | null;
  }>;
  systems_kb?: Array<{
    name: string;
    unlock_requirement: string;
    category: string;
    mechanics: string;
    f2p_tip: string;
  }>;
  shops_kb?: Array<{
    name: string;
    currency: string;
    priority_buys: string[];
    skip_or_trap: string;
  }>;
  chronicles_kb?: Array<{
    chapter: number;
    name: string;
    unlock_scope: string;
    objectives: string;
    unlocks: string[];
    rewards: string;
  }>;
  eventCurrencies: Array<{
    currency_name: string;
    event_name: string;
    carryover_status: CarryoverStatus;
    f2p_cap_notes: string;
    strategy_notes: string;
    source_url: string;
    verified_by_user: boolean;
    icon_path?: string | null;
  }>;
  guides: Array<{
    slug: string;
    title: string;
    category: string;
    source_url: string;
    content: string;
  }>;
}

let cachedKb: VerifiedKB | null = null;

function loadVerifiedKb(): VerifiedKB {
  if (cachedKb) return cachedKb;
  const kbPath = path.resolve(process.cwd(), 'data', 'verified-ik-kb.json');
  cachedKb = JSON.parse(fs.readFileSync(kbPath, 'utf8')) as VerifiedKB;
  return cachedKb;
}

export function ensureSeeded(db: Database.Database = getDb()): void {
  const existingImmortals = (db.prepare('SELECT COUNT(*) as c FROM immortals_kb').get() as { c: number }).c;
  const existingDragons = (db.prepare('SELECT COUNT(*) as c FROM dragons_kb').get() as { c: number }).c;
  const existingTok = (db.prepare('SELECT COUNT(*) as c FROM tok_skills_kb').get() as { c: number }).c;
  const existingItems = (db.prepare('SELECT COUNT(*) as c FROM items_kb').get() as { c: number }).c;
  const existingChronicles = (db.prepare('SELECT COUNT(*) as c FROM chronicles_kb').get() as { c: number }).c;
  const existingCosmetics = (db.prepare('SELECT COUNT(*) as c FROM cosmetics_kb').get() as { c: number }).c;
  const existingSystems = (db.prepare('SELECT COUNT(*) as c FROM systems_kb').get() as { c: number }).c;
  const existingShops = (db.prepare('SELECT COUNT(*) as c FROM shops_kb').get() as { c: number }).c;
  const chaosWithSprites = (
    db.prepare("SELECT COUNT(*) as c FROM immortals_kb WHERE element = 'Chaos' AND sprite_path IS NOT NULL").get() as {
      c: number;
    }
  ).c;
  const kb = loadVerifiedKb();

  if (
    existingImmortals < kb.immortals.length ||
    existingDragons === 0 ||
    existingTok < kb.tokSkills.length ||
    existingItems < (kb.items_kb?.length || 0) ||
    existingChronicles === 0 ||
    existingCosmetics < (kb.cosmetics_kb?.length || 0) ||
    existingSystems === 0 ||
    existingShops === 0 ||
    chaosWithSprites < 12
  ) {
    const insertImm = db.prepare(
      `INSERT OR REPLACE INTO immortals_kb (
        name, element, rarity, role, troop_type, acquisition_source, portrait_path,
        sprite_path, title, active_skill_name, active_skill_desc, attributes_json,
        beats_element, weak_against_element, best_tok_skills_json, best_artifacts_json,
        best_runes, best_talent, desired_partners_json, aliases_json, notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    const insertSkill = db.prepare(
      `INSERT OR REPLACE INTO tok_skills_kb (name, rarity, category, unlock_level, unlock_cost, max_cost_lv8, description, best_for_json, icon_path)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    const insertArt = db.prepare(
      `INSERT OR REPLACE INTO artifacts_kb (name, immortal_name, class_role, is_exclusive, effect, materials_required, icon_path)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    );
    const insertDragon = db.prepare(
      `INSERT OR REPLACE INTO dragons_kb (name, element, icon_path, unlock_requirement, crystal_source, skills_json, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    );
    const insertEvent = db.prepare(
      `INSERT OR REPLACE INTO events_catalog_kb (name, category, duration_days, rotation_cycle_days, f2p_tier, currencies_json, paid_vs_free, last_known_start, solo_rewards, alliance_rewards, server_rewards, shop_rewards, cosmetic_rewards)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    const insertItem = db.prepare(
      `INSERT OR REPLACE INTO items_kb (name, category, carryover_status, source_events_json, usage, notes, icon_path)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    );
    const insertCosmetic = db.prepare(
      `INSERT OR REPLACE INTO cosmetics_kb (name, category, gives_combat_stats, stats_summary, source, notes, image_path)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    );
    const insertSystem = db.prepare(
      `INSERT OR REPLACE INTO systems_kb (name, unlock_requirement, category, mechanics, f2p_tip)
       VALUES (?, ?, ?, ?, ?)`
    );
    const insertShop = db.prepare(
      `INSERT OR REPLACE INTO shops_kb (name, currency, priority_buys_json, skip_or_trap)
       VALUES (?, ?, ?, ?)`
    );
    const insertChronicle = db.prepare(
      `INSERT OR REPLACE INTO chronicles_kb (chapter, name, unlock_scope, objectives, unlocks_json, rewards)
       VALUES (?, ?, ?, ?, ?, ?)`
    );
    const insertCurr = db.prepare(
      `INSERT OR IGNORE INTO event_currencies (currency_name, event_name, carryover_status, f2p_cap_notes, strategy_notes, source_url, verified_by_user, icon_path)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    );
    const insertGuide = db.prepare(
      `INSERT OR REPLACE INTO guides_kb (slug, title, category, source_url, content)
       VALUES (?, ?, ?, ?, ?)`
    );

    const txKb = db.transaction(() => {
      for (const im of kb.immortals) {
        insertImm.run(
          im.name,
          im.element,
          im.rarity,
          im.role,
          im.troop_type,
          im.acquisition_source,
          im.portrait_path,
          im.sprite_path || null,
          im.title || '',
          im.active_skill_name || '',
          im.active_skill_desc || '',
          JSON.stringify(im.attributes || {}),
          im.beats_element || '',
          im.weak_against_element || '',
          JSON.stringify(im.best_tok_skills || []),
          JSON.stringify(im.best_artifacts || []),
          im.best_runes || '',
          im.best_talent || '',
          JSON.stringify(im.desired_partners || []),
          JSON.stringify(im.aliases || []),
          im.notes || ''
        );
      }
      for (const sk of kb.tokSkills) {
        insertSkill.run(
          sk.name,
          sk.rarity,
          sk.category,
          sk.unlock_level,
          sk.unlock_cost,
          sk.max_cost_lv8,
          sk.description,
          JSON.stringify(sk.best_for || []),
          sk.icon_path || null
        );
      }
      for (const ar of kb.artifacts) {
        insertArt.run(
          ar.name,
          ar.immortal_name,
          ar.class_role,
          ar.is_exclusive ? 1 : 0,
          ar.effect,
          ar.materials_required,
          ar.icon_path || null
        );
      }
      for (const dr of kb.dragons || []) {
        insertDragon.run(
          dr.name,
          dr.element,
          dr.icon_path || null,
          dr.unlock_requirement || '',
          dr.crystal_source || '',
          JSON.stringify(dr.skills || []),
          dr.notes || ''
        );
      }
      for (const ev of kb.eventsCatalog || []) {
        insertEvent.run(
          ev.name,
          ev.category,
          ev.duration_days,
          ev.rotation_cycle_days,
          ev.f2p_tier,
          JSON.stringify(ev.currencies || []),
          ev.paid_vs_free,
          ev.last_known_start || '',
          ev.solo_rewards || '',
          ev.alliance_rewards || '',
          ev.server_rewards || '',
          ev.shop_rewards || '',
          ev.cosmetic_rewards || ''
        );
      }
      for (const it of kb.items_kb || []) {
        insertItem.run(
          it.name,
          it.category,
          it.carryover_status || 'carries_over',
          JSON.stringify(it.source_events || []),
          it.usage || '',
          it.notes || '',
          it.icon_path || null
        );
      }
      for (const cos of kb.cosmetics_kb || []) {
        insertCosmetic.run(
          cos.name,
          cos.category,
          cos.gives_combat_stats ? 1 : 0,
          cos.stats_summary || '',
          cos.source || '',
          cos.notes || '',
          cos.image_path || null
        );
      }
      for (const sys of kb.systems_kb || []) {
        insertSystem.run(
          sys.name,
          sys.unlock_requirement || '',
          sys.category,
          sys.mechanics || '',
          sys.f2p_tip || ''
        );
      }
      for (const sh of kb.shops_kb || []) {
        insertShop.run(
          sh.name,
          sh.currency || '',
          JSON.stringify(sh.priority_buys || []),
          sh.skip_or_trap || ''
        );
      }
      for (const ch of kb.chronicles_kb || []) {
        insertChronicle.run(
          ch.chapter,
          ch.name,
          ch.unlock_scope || '',
          ch.objectives || '',
          JSON.stringify(ch.unlocks || []),
          ch.rewards || ''
        );
      }
      for (const cur of kb.eventCurrencies) {
        insertCurr.run(
          cur.currency_name,
          cur.event_name,
          cur.carryover_status,
          cur.f2p_cap_notes,
          cur.strategy_notes,
          cur.source_url,
          cur.verified_by_user ? 1 : 0,
          cur.icon_path || null
        );
      }
      for (const g of kb.guides) {
        insertGuide.run(g.slug, g.title, g.category, g.source_url, g.content);
      }
      rebuildGuidesFts(db);
    });
    txKb();
  }

  const ftsCount = (db.prepare('SELECT COUNT(*) as c FROM guides_fts').get() as { c: number }).c;
  if (ftsCount === 0) {
    rebuildGuidesFts(db);
  }

  const existingAccounts = (db.prepare('SELECT COUNT(*) as c FROM accounts').get() as { c: number }).c;
  if (existingAccounts > 0) {
    const existingMems = (db.prepare('SELECT COUNT(*) as c FROM account_memories').get() as { c: number }).c;
    if (existingMems === 0) {
      seedBaselineMemories(db);
    }
    const existingClocks = (db.prepare('SELECT COUNT(*) as c FROM server_clocks').get() as { c: number }).c;
    if (existingClocks === 0) {
      seedDefaultServerClocks(db);
    }
    return;
  }

  const insertAccount = db.prepare(
    `INSERT INTO accounts (
      name, role, server_number, linked_to, alliance_name,
      castle_level, castle_confirmed, tok_level, forge_level, vip_level,
      march_power, gems, soul_crystals, philosopher_stones, eternal_grails,
      tokens_of_light, speedups_summary, notes
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );

  const insertMarch = db.prepare(
    `INSERT INTO marches (
      account_id, slot_number, name, element, power, troop_capacity,
      dragon_name, dragon_level, dragon_skills_json, purpose, confirmed_state
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );

  const insertMarchImmortal = db.prepare(
    `INSERT INTO march_immortals (
      march_id, position, immortal_name, stars, level, boost_tier,
      specialization, affinity_level, radiance_level, immortal_class,
      equipment_summary, equipment_resonance, artifact_name, artifact_tier,
      tok_skills_json, confirmed_state
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );

  const insertPlan = db.prepare(
    `INSERT INTO march_plans (account_id, march_id, title, detail, source)
     VALUES (?, ?, ?, ?, ?)`
  );

  const txAccounts = db.transaction(() => {
    // 1. Oshawa (Main - Server 590)
    const oshawaId = Number(
      insertAccount.run(
        'Oshawa',
        'Main',
        590,
        null,
        'Stronger Alliance (left Dragon Roost)',
        30,
        'unconfirmed_from_history',
        30,
        30,
        6,
        86000,
        35864,
        171700,
        207,
        984,
        5,
        '~1,169 Superior Speedup Chests & ~1,500 Superior Resource Chests saved for KotH',
        "F2P/micro-budget Water main on Server 590. Has T4 Bowmen/Shieldmen/Spearmen. Holds Dragon's Prophecy + Attila + Harald schematics ready. Saving Grails/Shadow-Light chests for Himiko/long-term."
      ).lastInsertRowid
    );

    const oshawaWaterMarchId = Number(
      insertMarch.run(
        oshawaId,
        1,
        'Main Water March',
        'Water',
        86000,
        30200,
        'Glyndwr',
        27,
        JSON.stringify(['Frost Breath Lv 3+', 'Source of Life Lv 4+', 'Tidal Wave Lv 4+']),
        'Primary PvP, rallies, and Level 9+ Gnome Boss killing blow',
        'unconfirmed_from_history'
      ).lastInsertRowid
    );

    insertMarchImmortal.run(
      oshawaWaterMarchId,
      'front_left',
      'Harald III',
      7,
      30,
      'Purple',
      "Knight's Spirit",
      0,
      0,
      'Defense',
      'Lv 30 Purple (Water Set)',
      'Water 4/4',
      'Figurehead of War Dragon',
      'Bronze',
      JSON.stringify(['Defense Blessing (Lv 5)', 'Physical Shield (Lv 5)', 'Fighting Master (Lv 6)']),
      'unconfirmed_from_history'
    );
    insertMarchImmortal.run(
      oshawaWaterMarchId,
      'front_right',
      'Attila the Hun',
      3,
      30,
      'Purple',
      "Knight's Spirit",
      0,
      0,
      'Attack',
      'Lv 25-30 Purple',
      'Water 4/4',
      'Attila Exclusive (Schematic Saved)',
      'Unforged',
      JSON.stringify(['Adrenaline Rush (Lv 7)']),
      'unconfirmed_from_history'
    );
    insertMarchImmortal.run(
      oshawaWaterMarchId,
      'back_left',
      'Merlin',
      3,
      30,
      'Purple',
      'Stormeye Spell',
      0,
      0,
      'Magic',
      'Lv 30 Purple (Water Set)',
      'Water 4/4',
      "Dragon's Prophecy (Schematic Saved)",
      'Unforged',
      JSON.stringify(['Concentration (Lv 8)']),
      'unconfirmed_from_history'
    );
    insertMarchImmortal.run(
      oshawaWaterMarchId,
      'back_right',
      'Yoshitsune',
      7,
      30,
      'Purple',
      'Deadly Aim',
      0,
      0,
      'Range',
      'Lv 25-30 Purple',
      'Water 4/4',
      'Wood of the Altar (Planned Standard)',
      'Standard',
      JSON.stringify(['Anger (Lv 6)', 'Chaotic Blade (Lv 5)', 'Garrote (Lv 5)']),
      'unconfirmed_from_history'
    );

    insertPlan.run(
      oshawaId,
      oshawaWaterMarchId,
      'Swap Yoshitsune -> Dido when Dido reaches 3-4 stars',
      'Farm KotH overall milestones & Trionfi of Fate for Dido shards; transfer ToK offensive passives cleanly without resetting Castle upgrades.',
      'assistant'
    );
    insertPlan.run(
      oshawaId,
      oshawaWaterMarchId,
      "Unlock Oaken Guard at ToK Lv 35 for Harald III + Forge Dragon's Prophecy",
      "Replace Defense Blessing or equip in slot 3 when ToK Lv 35 unlocks; craft saved Dragon's Prophecy schematic for Merlin first.",
      'assistant'
    );

    const oshawaEarthMarchId = Number(
      insertMarch.run(
        oshawaId,
        2,
        'Secondary Earth Counter',
        'Earth',
        20000,
        20000,
        'Demeter',
        15,
        JSON.stringify(['Shielding', 'Earthquake']),
        'Secondary Lightning-counter march (spare leftovers only)',
        'unconfirmed_from_history'
      ).lastInsertRowid
    );
    insertMarchImmortal.run(oshawaEarthMarchId, 'front_left', 'Charles the Great', 1, 20, 'Blue', "Knight's Spirit", 0, 0, 'Defense', 'Lv 15 Blue', 'None', '', '', JSON.stringify([]), 'unconfirmed_from_history');
    insertMarchImmortal.run(oshawaEarthMarchId, 'front_right', 'Alexander the Great', 1, 20, 'Blue', "Knight's Spirit", 0, 0, 'Attack', 'Lv 15 Blue', 'None', '', '', JSON.stringify([]), 'unconfirmed_from_history');
    insertMarchImmortal.run(oshawaEarthMarchId, 'back_left', 'Cleopatra', 1, 20, 'Blue', 'Stormeye Spell', 0, 0, 'Magic', 'Lv 15 Blue', 'None', '', '', JSON.stringify([]), 'unconfirmed_from_history');
    insertMarchImmortal.run(oshawaEarthMarchId, 'back_right', 'Arash', 1, 20, 'Blue', 'Deadly Aim', 0, 0, 'Range', 'Lv 15 Blue', 'None', '', '', JSON.stringify([]), 'unconfirmed_from_history');

    const oshawaFireMarchId = Number(
      insertMarch.run(
        oshawaId,
        3,
        'Tertiary Fire / Utility',
        'Fire',
        23000,
        20000,
        'Ignatius',
        10,
        JSON.stringify([]),
        'PvE / Gathering / Utility',
        'unconfirmed_from_history'
      ).lastInsertRowid
    );
    insertMarchImmortal.run(oshawaFireMarchId, 'front_left', 'Hippolyta', 1, 20, 'Blue', "Knight's Spirit", 0, 0, 'Attack', 'Lv 15 Blue', 'None', '', '', JSON.stringify([]), 'unconfirmed_from_history');
    insertMarchImmortal.run(oshawaFireMarchId, 'front_right', 'Frederick I', 1, 20, 'Blue', "Knight's Spirit", 0, 0, 'Attack', 'Lv 15 Blue', 'None', '', '', JSON.stringify([]), 'unconfirmed_from_history');
    insertMarchImmortal.run(oshawaFireMarchId, 'back_left', 'Empress Wu', 1, 20, 'Blue', 'Stormeye Spell', 0, 0, 'Magic', 'Lv 15 Blue', 'None', '', '', JSON.stringify([]), 'unconfirmed_from_history');
    insertMarchImmortal.run(oshawaFireMarchId, 'back_right', 'Arjun', 1, 20, 'Blue', 'Deadly Aim', 0, 0, 'Range', 'Lv 15 Blue', 'None', '', '', JSON.stringify([]), 'unconfirmed_from_history');

    const oshawaBenchId = Number(
      insertMarch.run(
        oshawaId,
        4,
        'Bench / Gather & Upcoming Swaps',
        'Water',
        0,
        0,
        'None',
        1,
        JSON.stringify([]),
        'Dido (0-star unlocked, swap over Yoshitsune at 3-4 stars) + gathering slot',
        'unconfirmed_from_history'
      ).lastInsertRowid
    );
    insertMarchImmortal.run(oshawaBenchId, 'back_right', 'Dido', 0, 1, 'Green', 'Battle Excitation', 0, 0, 'Support', '', 'None', '', '', JSON.stringify([]), 'unconfirmed_from_history');

    // 2. Antibody (Event Partner - Server 590 linked character)
    const antibodyId = Number(
      insertAccount.run(
        'Antibody',
        'Event Partner',
        590,
        'Oshawa (same login sub-character on Server 590)',
        'Server 590 Partner / Farm Tag',
        20,
        'unconfirmed_from_history',
        20,
        20,
        3,
        29000,
        5000,
        10000,
        0,
        100,
        0,
        '~449 Superior Speedup Chests & ~833 Superior Resource Chests (from Enchanted Forest)',
        'Linked character to Oshawa on Server 590. Role: Co-op event partner (Castle 20+ unlocked Enchanted Forest/Touch of Surprise), Lightning Water-Gnome-Boss softener (before Oshawa lands killing blow), and open-warehouse resource feeder.'
      ).lastInsertRowid
    );

    const antibodyMarchId = Number(
      insertMarch.run(
        antibodyId,
        1,
        'Lightning Boss-Softener',
        'Lightning',
        29000,
        18000,
        'Taranis',
        15,
        JSON.stringify(['Lightning Breath', 'Thunder Roar']),
        'Soften Level 9+ Water Gnome Bosses for Oshawa killing blow & co-op events',
        'unconfirmed_from_history'
      ).lastInsertRowid
    );
    insertMarchImmortal.run(antibodyMarchId, 'front_left', 'Tokugawa Ieyasu', 1, 20, 'Blue', '', 0, 0, 'Defense', 'Lv 15 Blue', 'None', '', '', JSON.stringify(['Adrenaline Rush', 'Physical Shield']), 'unconfirmed_from_history');
    insertMarchImmortal.run(antibodyMarchId, 'front_right', 'Richard I', 2, 20, 'Blue', '', 0, 0, 'Defense', 'Lv 15 Blue', 'None', '', '', JSON.stringify(['Defense Blessing']), 'unconfirmed_from_history');
    insertMarchImmortal.run(antibodyMarchId, 'back_left', 'Genghis Khan', 2, 20, 'Blue', '', 0, 0, 'Range', 'Lv 15 Blue', 'None', '', '', JSON.stringify(['Anger', 'Chaotic Blade']), 'unconfirmed_from_history');
    insertMarchImmortal.run(antibodyMarchId, 'back_right', 'Yi Seong-gye', 2, 20, 'Blue', '', 0, 0, 'Range', 'Lv 15 Blue', 'None', '', '', JSON.stringify(['Assist']), 'unconfirmed_from_history');

    // 3. Engine (Loot Farm - Server 591, Castle strictly <= 8)
    const engineId = Number(
      insertAccount.run(
        'Engine',
        'Loot Farm',
        591,
        null,
        'Server 591 Alliance (chest farming)',
        8,
        'confirmed',
        1,
        1,
        4,
        5000,
        20000,
        0,
        0,
        0,
        0,
        'Farming Alliance Chests & Gathering/Production Tech only',
        'CRITICAL LOCK: Keep Castle strictly at Level 8 (below 9) on Server 591 so the free Novice Space Portal remains valid (no expiration timer!). Migrate to Server 590 once both 590 and 591 enter Season 1.'
      ).lastInsertRowid
    );

    insertMarch.run(
      engineId,
      1,
      'Gathering & Production Farm',
      'Earth',
      5000,
      10000,
      'None',
      1,
      JSON.stringify([]),
      'Pure gathering & production research; zero combat push until migrated to Server 590',
      'confirmed'
    );
  });

  txAccounts();
  seedBaselineMemories(db);
  seedDefaultServerClocks(db);
}

function seedDefaultServerClocks(db: Database.Database): void {
  // #590 verified at 48D 18:47:32 on 2026-11-30 00:24 IST (2026-11-29T18:54:00Z)
  upsertServerClock(
    {
      server_number: 590,
      server_age_seconds: 48 * 86400 + 18 * 3600 + 47 * 60 + 32,
      anchor_utc: '2026-11-29T18:54:00Z',
      season_label: 'Preparation -> Season 1 (~Day 50)',
      notes: 'Synced from in-game server age 48D 18:47:32 & live event calendar (KotH opens Sun Dec 6 / Day 56).',
    },
    db
  );
  // #591 editable baseline for Engine
  upsertServerClock(
    {
      server_number: 591,
      server_age_seconds: 35 * 86400,
      anchor_utc: '2026-11-29T18:54:00Z',
      season_label: 'Preparation (Edit #591 age in Events)',
      notes: 'Placeholder estimate — update with exact #591 DD HH:MM:SS for migration & calendar forecast.',
    },
    db
  );
}

function seedBaselineMemories(db: Database.Database): void {
  upsertAccountMemory(
    'Oshawa',
    {
      memory_key: 'f2p_playstyle_and_budget',
      category: 'constraint',
      summary: 'Strict F2P / ultra-low spender on Server #590',
      detail: 'Do not recommend paid packs or VIP paywall rushing unless free routes exist; respect F2P event coin caps (e.g., 100 Merit Coins max per Golden Path round).',
      importance: 9,
    },
    db
  );
  upsertAccountMemory(
    'Oshawa',
    {
      memory_key: 'main_march_water_retention',
      category: 'decision',
      summary: 'Keep Main Water march (Harald/Attila/Merlin/Yoshitsune or Dido) as primary rally/Gnome Boss killer',
      detail: 'Never bench the Water main march prematurely; wait until future pivot marches reach 3-4+ stars.',
      importance: 8,
    },
    db
  );
  upsertAccountMemory(
    'Engine',
    {
      memory_key: 'castle_8_migration_lock',
      category: 'constraint',
      summary: 'Keep Engine strictly at Castle Level 8 (never upgrade to 9) on Server #591',
      detail: 'Novice Space Portal has no timer but becomes invalid at Castle 9+. Wait until #590 and #591 enter Season 1 to migrate.',
      importance: 10,
    },
    db
  );
}
