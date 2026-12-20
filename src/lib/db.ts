import Database from 'better-sqlite3';
import fs from 'fs';
import path from 'path';
import type {
  Account,
  AccountFullState,
  AccountMemory,
  ArtifactKB,
  CarryoverStatus,
  ChatMessage,
  ChatSession,
  ChronicleChapterKB,
  ConfirmState,
  ConversationSummary,
  CosmeticKB,
  DragonKB,
  DragonSkillInfo,
  EventCatalogItem,
  EventCurrencyRule,
  GuideChunk,
  ImmortalKB,
  ItemKB,
  March,
  MarchImmortal,
  MarchPlan,
  MemoryCategory,
  MemoryStatus,
  PlanResourceItem,
  PlanStageItem,
  PlanStatus,
  PlanType,
  ServerClock,
  ShopKB,
  StateAuditEntry,
  StrategyPlan,
  SystemKB,
  TokSkillKB,
} from './types';

let dbInstance: Database.Database | null = null;

function resolveDbPath(): string {
  if (process.env.IK_DB_PATH) return process.env.IK_DB_PATH;
  return path.resolve(process.cwd(), 'data', 'ik-assistant.db');
}

export function getDb(): Database.Database {
  if (dbInstance) return dbInstance;
  const dbPath = resolveDbPath();
  if (dbPath !== ':memory:') {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }
  const db = new Database(dbPath);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  initSchema(db);
  dbInstance = db;
  return db;
}

export function resetDbForTests(customPath = ':memory:'): Database.Database {
  if (dbInstance) {
    try {
      dbInstance.close();
    } catch {}
    dbInstance = null;
  }
  process.env.IK_DB_PATH = customPath;
  return getDb();
}

function ensureColumn(
  db: Database.Database,
  table: string,
  column: string,
  definition: string
): void {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>;
  if (!cols.some((c) => c.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

export function initSchema(db: Database.Database): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS accounts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      role TEXT NOT NULL,
      server_number INTEGER NOT NULL,
      linked_to TEXT,
      alliance_name TEXT,
      castle_level INTEGER NOT NULL DEFAULT 1,
      castle_confirmed TEXT NOT NULL DEFAULT 'unconfirmed_from_history',
      tok_level INTEGER NOT NULL DEFAULT 1,
      forge_level INTEGER NOT NULL DEFAULT 1,
      vip_level INTEGER NOT NULL DEFAULT 0,
      march_power INTEGER NOT NULL DEFAULT 0,
      gems INTEGER NOT NULL DEFAULT 0,
      soul_crystals INTEGER NOT NULL DEFAULT 0,
      philosopher_stones INTEGER NOT NULL DEFAULT 0,
      eternal_grails INTEGER NOT NULL DEFAULT 0,
      tokens_of_light INTEGER NOT NULL DEFAULT 0,
      speedups_summary TEXT NOT NULL DEFAULT '',
      notes TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS marches (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
      slot_number INTEGER NOT NULL,
      name TEXT NOT NULL,
      element TEXT NOT NULL,
      power INTEGER NOT NULL DEFAULT 0,
      troop_capacity INTEGER NOT NULL DEFAULT 0,
      dragon_name TEXT NOT NULL DEFAULT '',
      dragon_level INTEGER NOT NULL DEFAULT 1,
      dragon_skills_json TEXT NOT NULL DEFAULT '[]',
      purpose TEXT NOT NULL DEFAULT '',
      confirmed_state TEXT NOT NULL DEFAULT 'unconfirmed_from_history',
      UNIQUE(account_id, slot_number)
    );

    CREATE TABLE IF NOT EXISTS march_immortals (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      march_id INTEGER NOT NULL REFERENCES marches(id) ON DELETE CASCADE,
      position TEXT NOT NULL,
      immortal_name TEXT NOT NULL,
      stars INTEGER NOT NULL DEFAULT 0,
      level INTEGER NOT NULL DEFAULT 1,
      boost_tier TEXT NOT NULL DEFAULT 'Blue',
      specialization TEXT NOT NULL DEFAULT '',
      affinity_level INTEGER NOT NULL DEFAULT 0,
      radiance_level INTEGER NOT NULL DEFAULT 0,
      immortal_class TEXT NOT NULL DEFAULT '',
      equipment_summary TEXT NOT NULL DEFAULT '',
      equipment_resonance TEXT NOT NULL DEFAULT '',
      artifact_name TEXT NOT NULL DEFAULT '',
      artifact_tier TEXT NOT NULL DEFAULT '',
      tok_skills_json TEXT NOT NULL DEFAULT '[]',
      confirmed_state TEXT NOT NULL DEFAULT 'unconfirmed_from_history',
      UNIQUE(march_id, position)
    );

    CREATE TABLE IF NOT EXISTS march_plans (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
      march_id INTEGER NOT NULL REFERENCES marches(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      detail TEXT NOT NULL DEFAULT '',
      source TEXT NOT NULL DEFAULT 'assistant',
      completed INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS immortals_kb (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      element TEXT NOT NULL,
      rarity TEXT NOT NULL,
      role TEXT NOT NULL,
      troop_type TEXT NOT NULL,
      acquisition_source TEXT NOT NULL,
      portrait_path TEXT,
      sprite_path TEXT,
      title TEXT NOT NULL DEFAULT '',
      active_skill_name TEXT NOT NULL DEFAULT '',
      active_skill_desc TEXT NOT NULL DEFAULT '',
      attributes_json TEXT NOT NULL DEFAULT '{}',
      beats_element TEXT NOT NULL DEFAULT '',
      weak_against_element TEXT NOT NULL DEFAULT '',
      best_tok_skills_json TEXT NOT NULL DEFAULT '[]',
      best_artifacts_json TEXT NOT NULL DEFAULT '[]',
      best_runes TEXT NOT NULL DEFAULT '',
      best_talent TEXT NOT NULL DEFAULT '',
      desired_partners_json TEXT NOT NULL DEFAULT '[]',
      aliases_json TEXT NOT NULL DEFAULT '[]',
      notes TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS tok_skills_kb (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      rarity TEXT NOT NULL,
      category TEXT NOT NULL,
      unlock_level INTEGER NOT NULL,
      unlock_cost INTEGER NOT NULL DEFAULT 0,
      max_cost_lv8 INTEGER NOT NULL DEFAULT 0,
      description TEXT NOT NULL DEFAULT '',
      best_for_json TEXT NOT NULL DEFAULT '[]',
      icon_path TEXT
    );

    CREATE TABLE IF NOT EXISTS artifacts_kb (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      immortal_name TEXT,
      class_role TEXT NOT NULL,
      is_exclusive INTEGER NOT NULL DEFAULT 0,
      effect TEXT NOT NULL DEFAULT '',
      materials_required TEXT NOT NULL DEFAULT '',
      icon_path TEXT
    );

    CREATE TABLE IF NOT EXISTS dragons_kb (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      element TEXT NOT NULL,
      icon_path TEXT,
      unlock_requirement TEXT NOT NULL DEFAULT '',
      crystal_source TEXT NOT NULL DEFAULT '',
      skills_json TEXT NOT NULL DEFAULT '[]',
      notes TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS events_catalog_kb (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      category TEXT NOT NULL,
      duration_days INTEGER NOT NULL DEFAULT 3,
      rotation_cycle_days INTEGER NOT NULL DEFAULT 28,
      f2p_tier TEXT NOT NULL DEFAULT '',
      currencies_json TEXT NOT NULL DEFAULT '[]',
      paid_vs_free TEXT NOT NULL DEFAULT '',
      last_known_start TEXT NOT NULL DEFAULT '',
      solo_rewards TEXT NOT NULL DEFAULT '',
      alliance_rewards TEXT NOT NULL DEFAULT '',
      server_rewards TEXT NOT NULL DEFAULT '',
      shop_rewards TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS items_kb (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      category TEXT NOT NULL,
      carryover_status TEXT NOT NULL DEFAULT 'carries_over',
      source_events_json TEXT NOT NULL DEFAULT '[]',
      usage TEXT NOT NULL DEFAULT '',
      notes TEXT NOT NULL DEFAULT '',
      icon_path TEXT
    );

    CREATE TABLE IF NOT EXISTS cosmetics_kb (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      category TEXT NOT NULL,
      gives_combat_stats INTEGER NOT NULL DEFAULT 0,
      stats_summary TEXT NOT NULL DEFAULT '',
      source TEXT NOT NULL DEFAULT '',
      notes TEXT NOT NULL DEFAULT '',
      image_path TEXT
    );

    CREATE TABLE IF NOT EXISTS systems_kb (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      unlock_requirement TEXT NOT NULL DEFAULT '',
      category TEXT NOT NULL,
      mechanics TEXT NOT NULL DEFAULT '',
      f2p_tip TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS shops_kb (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      currency TEXT NOT NULL DEFAULT '',
      priority_buys_json TEXT NOT NULL DEFAULT '[]',
      skip_or_trap TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS chronicles_kb (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      chapter INTEGER NOT NULL UNIQUE,
      name TEXT NOT NULL,
      unlock_scope TEXT NOT NULL DEFAULT '',
      objectives TEXT NOT NULL DEFAULT '',
      unlocks_json TEXT NOT NULL DEFAULT '[]',
      rewards TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS event_currencies (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      currency_name TEXT NOT NULL UNIQUE,
      event_name TEXT NOT NULL,
      carryover_status TEXT NOT NULL DEFAULT 'unverified',
      f2p_cap_notes TEXT NOT NULL DEFAULT '',
      strategy_notes TEXT NOT NULL DEFAULT '',
      source_url TEXT NOT NULL DEFAULT '',
      verified_by_user INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      icon_path TEXT
    );

    CREATE TABLE IF NOT EXISTS guides_kb (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      source_url TEXT NOT NULL,
      content TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS chat_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
      role TEXT NOT NULL,
      content TEXT NOT NULL,
      image_data_url TEXT,
      tool_actions_json TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS state_audit_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
      action_type TEXT NOT NULL,
      summary TEXT NOT NULL,
      payload_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS account_memories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
      memory_key TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'goal',
      summary TEXT NOT NULL,
      detail TEXT NOT NULL DEFAULT '',
      importance INTEGER NOT NULL DEFAULT 6,
      status TEXT NOT NULL DEFAULT 'active',
      source TEXT NOT NULL DEFAULT 'user',
      reinforcement_count INTEGER NOT NULL DEFAULT 1,
      embedding_json TEXT,
      last_referenced_at TEXT NOT NULL DEFAULT (datetime('now')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(account_id, memory_key)
    );

    CREATE TABLE IF NOT EXISTS conversation_summaries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
      start_msg_id INTEGER NOT NULL,
      end_msg_id INTEGER NOT NULL,
      summary_text TEXT NOT NULL,
      key_decisions_json TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS chat_sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
      title TEXT NOT NULL DEFAULT 'Strategy Session',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS strategy_plans (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
      plan_type TEXT NOT NULL DEFAULT 'event',
      title TEXT NOT NULL,
      event_name TEXT NOT NULL DEFAULT '',
      target_date TEXT NOT NULL DEFAULT '',
      summary TEXT NOT NULL DEFAULT '',
      resources_json TEXT NOT NULL DEFAULT '[]',
      stages_json TEXT NOT NULL DEFAULT '[]',
      status TEXT NOT NULL DEFAULT 'active',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS server_clocks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      server_number INTEGER NOT NULL UNIQUE,
      server_age_seconds INTEGER NOT NULL DEFAULT 0,
      anchor_utc TEXT NOT NULL DEFAULT (datetime('now')),
      season_label TEXT NOT NULL DEFAULT 'Season 1',
      notes TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_memories_acc_status ON account_memories(account_id, status, importance DESC, updated_at DESC);
    CREATE INDEX IF NOT EXISTS idx_conv_sum_acc ON conversation_summaries(account_id, end_msg_id DESC);
    CREATE INDEX IF NOT EXISTS idx_chat_acc_id ON chat_messages(account_id, id DESC);
    CREATE INDEX IF NOT EXISTS idx_plans_acc_status ON strategy_plans(account_id, status, updated_at DESC);

    CREATE VIRTUAL TABLE IF NOT EXISTS guides_fts USING fts5(slug UNINDEXED, title, category, content);
    CREATE VIRTUAL TABLE IF NOT EXISTS memories_fts USING fts5(memory_id UNINDEXED, account_id UNINDEXED, memory_key, category, summary, detail);
  `);

  // Safe migrations for any existing SQLite DB
  ensureColumn(db, 'chat_messages', 'compacted', 'INTEGER NOT NULL DEFAULT 0');
  ensureColumn(db, 'chat_messages', 'session_id', 'INTEGER');
  db.exec('CREATE INDEX IF NOT EXISTS idx_chat_sess_id ON chat_messages(account_id, session_id, id DESC)');
  ensureColumn(db, 'march_immortals', 'affinity_level', 'INTEGER NOT NULL DEFAULT 0');
  ensureColumn(db, 'march_immortals', 'radiance_level', 'INTEGER NOT NULL DEFAULT 0');
  ensureColumn(db, 'march_immortals', 'immortal_class', "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, 'march_immortals', 'equipment_summary', "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, 'march_immortals', 'equipment_resonance', "TEXT NOT NULL DEFAULT ''");

  ensureColumn(db, 'immortals_kb', 'sprite_path', 'TEXT');
  ensureColumn(db, 'immortals_kb', 'title', "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, 'immortals_kb', 'active_skill_name', "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, 'immortals_kb', 'active_skill_desc', "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, 'immortals_kb', 'attributes_json', "TEXT NOT NULL DEFAULT '{}'");
  ensureColumn(db, 'immortals_kb', 'beats_element', "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, 'immortals_kb', 'weak_against_element', "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, 'immortals_kb', 'best_tok_skills_json', "TEXT NOT NULL DEFAULT '[]'");
  ensureColumn(db, 'immortals_kb', 'best_artifacts_json', "TEXT NOT NULL DEFAULT '[]'");
  ensureColumn(db, 'immortals_kb', 'best_runes', "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, 'immortals_kb', 'best_talent', "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, 'immortals_kb', 'desired_partners_json', "TEXT NOT NULL DEFAULT '[]'");
  ensureColumn(db, 'tok_skills_kb', 'icon_path', 'TEXT');
  ensureColumn(db, 'artifacts_kb', 'icon_path', 'TEXT');
  ensureColumn(db, 'event_currencies', 'icon_path', 'TEXT');
  ensureColumn(db, 'account_memories', 'source', "TEXT NOT NULL DEFAULT 'user'");
  ensureColumn(db, 'events_catalog_kb', 'solo_rewards', "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, 'events_catalog_kb', 'alliance_rewards', "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, 'events_catalog_kb', 'server_rewards', "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, 'events_catalog_kb', 'shop_rewards', "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, 'events_catalog_kb', 'cosmetic_rewards', "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, 'items_kb', 'icon_path', 'TEXT');
}

function safeJson<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function getAllAccounts(db = getDb()): Account[] {
  return db.prepare('SELECT * FROM accounts ORDER BY id ASC').all() as Account[];
}

export function getAccountByNameOrId(idOrName: string | number, db = getDb()): Account | null {
  if (typeof idOrName === 'number' || /^\d+$/.test(String(idOrName))) {
    const row = db.prepare('SELECT * FROM accounts WHERE id = ?').get(Number(idOrName)) as Account | undefined;
    return row || null;
  }
  const row = db
    .prepare('SELECT * FROM accounts WHERE LOWER(name) = LOWER(?)')
    .get(String(idOrName).trim()) as Account | undefined;
  return row || null;
}

export function createAccount(
  input: {
    name: string;
    server_number: number;
    role: string;
    linked_to?: string | null;
    alliance_name?: string | null;
    notes?: string;
    castle_level?: number;
  },
  db = getDb()
): Account {
  const cleanName = input.name.trim();
  if (!cleanName) throw new Error('Account name is required');
  const existing = getAccountByNameOrId(cleanName, db);
  if (existing) throw new Error(`Account "${cleanName}" already exists`);

  const castle = typeof input.castle_level === 'number' && input.castle_level >= 1 ? input.castle_level : 1;
  const res = db
    .prepare(
      `INSERT INTO accounts (
        name, role, server_number, linked_to, alliance_name,
        castle_level, castle_confirmed, tok_level, forge_level, vip_level,
        march_power, gems, soul_crystals, philosopher_stones, eternal_grails,
        tokens_of_light, speedups_summary, notes
      ) VALUES (?, ?, ?, ?, ?, ?, 'confirmed', 1, 1, 0, 0, 0, 0, 0, 0, 0, '', ?)`
    )
    .run(
      cleanName,
      input.role.trim() || 'Alt Account',
      Number(input.server_number) || 590,
      input.linked_to || null,
      input.alliance_name || null,
      castle,
      (input.notes || '').trim()
    );

  const created = getAccountByNameOrId(Number(res.lastInsertRowid), db)!;
  logAudit(created.id, 'account_create', `Created account ${created.name} (#${created.server_number})`, input, db);
  return created;
}

export function deleteAccount(idOrName: string | number, db = getDb()): boolean {
  const all = getAllAccounts(db);
  if (all.length <= 1) return false;
  const target = getAccountByNameOrId(idOrName, db);
  if (!target) return false;
  const res = db.prepare('DELETE FROM accounts WHERE id = ?').run(target.id);
  return res.changes > 0;
}

export function getAccountFullState(idOrName: string | number, db = getDb()): AccountFullState | null {
  const account = getAccountByNameOrId(idOrName, db);
  if (!account) return null;

  const marchRows = db
    .prepare('SELECT * FROM marches WHERE account_id = ? ORDER BY slot_number ASC')
    .all(account.id) as Array<{
    id: number;
    account_id: number;
    slot_number: number;
    name: string;
    element: string;
    power: number;
    troop_capacity: number;
    dragon_name: string;
    dragon_level: number;
    dragon_skills_json: string;
    purpose: string;
    confirmed_state: ConfirmState;
  }>;

  let unconfirmedCount = account.castle_confirmed === 'unconfirmed_from_history' ? 1 : 0;

  const marches: March[] = marchRows.map((m) => {
    if (m.confirmed_state === 'unconfirmed_from_history') unconfirmedCount++;
    const immRows = db
      .prepare(
        `SELECT mi.*, ik.portrait_path, ik.sprite_path, ik.element, ik.role, ik.troop_type
         FROM march_immortals mi
         LEFT JOIN immortals_kb ik ON LOWER(ik.name) = LOWER(mi.immortal_name)
         WHERE mi.march_id = ?
         ORDER BY CASE mi.position
           WHEN 'front_left' THEN 1
           WHEN 'front_right' THEN 2
           WHEN 'back_left' THEN 3
           WHEN 'back_right' THEN 4
           ELSE 5 END`
      )
      .all(m.id) as Array<{
      id: number;
      march_id: number;
      position: string;
      immortal_name: string;
      stars: number;
      level: number;
      boost_tier: string;
      specialization: string;
      affinity_level: number;
      radiance_level: number;
      immortal_class: string;
      equipment_summary: string;
      equipment_resonance: string;
      artifact_name: string;
      artifact_tier: string;
      tok_skills_json: string;
      confirmed_state: ConfirmState;
      portrait_path: string | null;
      sprite_path: string | null;
      element: string | null;
      role: string | null;
      troop_type: string | null;
    }>;

    const immortals: MarchImmortal[] = immRows.map((im) => {
      if (im.confirmed_state === 'unconfirmed_from_history') unconfirmedCount++;
      return {
        id: im.id,
        march_id: im.march_id,
        position: im.position,
        immortal_name: im.immortal_name,
        stars: im.stars,
        level: im.level,
        boost_tier: im.boost_tier,
        specialization: im.specialization,
        affinity_level: im.affinity_level ?? 0,
        radiance_level: im.radiance_level ?? 0,
        immortal_class: im.immortal_class || im.role || '',
        equipment_summary: im.equipment_summary || '',
        equipment_resonance: im.equipment_resonance || '',
        artifact_name: im.artifact_name,
        artifact_tier: im.artifact_tier,
        tok_skills: safeJson<string[]>(im.tok_skills_json, []),
        confirmed_state: im.confirmed_state,
        portrait_path: im.portrait_path,
        sprite_path: im.sprite_path,
        element: im.element,
        role: im.role,
        troop_type: im.troop_type,
      };
    });

    const planRows = db
      .prepare('SELECT * FROM march_plans WHERE march_id = ? ORDER BY completed ASC, id DESC')
      .all(m.id) as Array<{
      id: number;
      account_id: number;
      march_id: number;
      title: string;
      detail: string;
      source: 'user' | 'assistant';
      completed: number;
      created_at: string;
    }>;

    const pinned_plans: MarchPlan[] = planRows.map((p) => ({
      ...p,
      completed: Boolean(p.completed),
    }));

    return {
      id: m.id,
      account_id: m.account_id,
      slot_number: m.slot_number,
      name: m.name,
      element: m.element,
      power: m.power,
      troop_capacity: m.troop_capacity,
      dragon_name: m.dragon_name,
      dragon_level: m.dragon_level,
      dragon_skills: safeJson<string[]>(m.dragon_skills_json, []),
      purpose: m.purpose,
      confirmed_state: m.confirmed_state,
      immortals,
      pinned_plans,
    };
  });

  return { account, marches, unconfirmed_count: unconfirmedCount };
}

interface ImmortalDbRow {
  id: number;
  name: string;
  element: string;
  rarity: string;
  role: string;
  troop_type: string;
  acquisition_source: string;
  portrait_path: string | null;
  sprite_path: string | null;
  title: string;
  active_skill_name: string;
  active_skill_desc: string;
  attributes_json: string;
  beats_element: string;
  weak_against_element: string;
  best_tok_skills_json: string;
  best_artifacts_json: string;
  best_runes: string;
  best_talent: string;
  desired_partners_json: string;
  aliases_json: string;
  notes: string;
}

function mapImmortalRow(r: ImmortalDbRow): ImmortalKB {
  return {
    id: r.id,
    name: r.name,
    element: r.element,
    rarity: r.rarity,
    role: r.role,
    troop_type: r.troop_type,
    acquisition_source: r.acquisition_source,
    portrait_path: r.portrait_path,
    sprite_path: r.sprite_path || null,
    title: r.title || '',
    active_skill_name: r.active_skill_name || '',
    active_skill_desc: r.active_skill_desc || '',
    attributes: safeJson<Record<string, number>>(r.attributes_json, {}),
    beats_element: r.beats_element || '',
    weak_against_element: r.weak_against_element || '',
    best_tok_skills: safeJson<string[]>(r.best_tok_skills_json, []),
    best_artifacts: safeJson<string[]>(r.best_artifacts_json, []),
    best_runes: r.best_runes || '',
    best_talent: r.best_talent || '',
    desired_partners: safeJson<string[]>(r.desired_partners_json, []),
    aliases: safeJson<string[]>(r.aliases_json, []),
    notes: r.notes || '',
  };
}

export function normalizeElementName(raw?: string): string {
  const s = (raw || '').trim().toLowerCase();
  if (!s) return '';
  if (s === 'electric' || s === 'thunder') return 'Lightning';
  if (s === 'light') return 'Holy';
  if (s === 'dark') return 'Shadow';
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function filterImmortals(
  opts: {
    query?: string;
    element?: string;
    rarity?: string;
    role?: string;
    troop_type?: string;
    limit?: number;
  } = {},
  db = getDb()
): ImmortalKB[] {
  const conds: string[] = [];
  const params: unknown[] = [];

  const elem = normalizeElementName(opts.element);
  if (elem && elem.toLowerCase() !== 'all') {
    conds.push('LOWER(element) = LOWER(?)');
    params.push(elem);
  }
  if (opts.rarity && opts.rarity.trim().toLowerCase() !== 'all') {
    conds.push('LOWER(rarity) = LOWER(?)');
    params.push(opts.rarity.trim());
  }
  if (opts.role && opts.role.trim().toLowerCase() !== 'all') {
    conds.push('LOWER(role) = LOWER(?)');
    params.push(opts.role.trim());
  }
  if (opts.troop_type && opts.troop_type.trim().toLowerCase() !== 'all') {
    conds.push('LOWER(troop_type) = LOWER(?)');
    params.push(opts.troop_type.trim());
  }
  if (opts.query && opts.query.trim()) {
    const q = `%${opts.query.trim().toLowerCase()}%`;
    const elemAlias = normalizeElementName(opts.query);
    if (elemAlias && elemAlias !== opts.query.trim()) {
      conds.push(
        '(LOWER(name) LIKE ? OR LOWER(element) LIKE ? OR LOWER(element) = LOWER(?) OR LOWER(aliases_json) LIKE ? OR LOWER(role) LIKE ?)'
      );
      params.push(q, q, elemAlias, q, q);
    } else {
      conds.push(
        '(LOWER(name) LIKE ? OR LOWER(element) LIKE ? OR LOWER(aliases_json) LIKE ? OR LOWER(role) LIKE ?)'
      );
      params.push(q, q, q, q);
    }
  }

  const where = conds.length ? `WHERE ${conds.join(' AND ')}` : '';
  const limit = opts.limit ?? 50;
  params.push(limit);

  const rows = db
    .prepare(
      `SELECT * FROM immortals_kb ${where}
       ORDER BY CASE rarity WHEN 'Chaos' THEN 1 WHEN 'Epic' THEN 2 WHEN 'Elite' THEN 3 WHEN 'Rare' THEN 4 ELSE 5 END, name ASC
       LIMIT ?`
    )
    .all(...params) as ImmortalDbRow[];

  return rows.map(mapImmortalRow);
}

export function searchImmortals(query: string, db = getDb()): ImmortalKB[] {
  return filterImmortals({ query, limit: 30 }, db);
}

export function getAllImmortals(db = getDb()): ImmortalKB[] {
  const rows = db
    .prepare(
      `SELECT * FROM immortals_kb
       ORDER BY CASE rarity WHEN 'Chaos' THEN 1 WHEN 'Epic' THEN 2 WHEN 'Elite' THEN 3 WHEN 'Rare' THEN 4 ELSE 5 END, element ASC, name ASC`
    )
    .all() as ImmortalDbRow[];

  return rows.map(mapImmortalRow);
}

export function getTokSkills(opts: { maxLevel?: number; nameQuery?: string; category?: string } = {}, db = getDb()): TokSkillKB[] {
  const conds: string[] = [];
  const params: unknown[] = [];

  if (typeof opts.maxLevel === 'number') {
    conds.push('unlock_level <= ?');
    params.push(opts.maxLevel);
  }
  if (opts.nameQuery) {
    conds.push('LOWER(name) LIKE ?');
    params.push(`%${opts.nameQuery.trim().toLowerCase()}%`);
  }
  if (opts.category) {
    conds.push('LOWER(category) LIKE ?');
    params.push(`%${opts.category.trim().toLowerCase()}%`);
  }

  const where = conds.length ? `WHERE ${conds.join(' AND ')}` : '';
  const rows = db
    .prepare(`SELECT * FROM tok_skills_kb ${where} ORDER BY unlock_level ASC, name ASC`)
    .all(...params) as Array<{
    id: number;
    name: string;
    rarity: string;
    category: string;
    unlock_level: number;
    unlock_cost: number;
    max_cost_lv8: number;
    description: string;
    best_for_json: string;
    icon_path: string | null;
  }>;

  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    rarity: r.rarity,
    category: r.category,
    unlock_level: r.unlock_level,
    unlock_cost: r.unlock_cost,
    max_cost_lv8: r.max_cost_lv8,
    description: r.description,
    best_for: safeJson<string[]>(r.best_for_json, []),
    icon_path: r.icon_path || null,
  }));
}

export function getDragonsKB(db = getDb()): DragonKB[] {
  const rows = db.prepare('SELECT * FROM dragons_kb ORDER BY id ASC').all() as Array<{
    id: number;
    name: string;
    element: string;
    icon_path: string | null;
    unlock_requirement: string;
    crystal_source: string;
    skills_json: string;
    notes: string;
  }>;
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    element: r.element,
    icon_path: r.icon_path,
    unlock_requirement: r.unlock_requirement,
    crystal_source: r.crystal_source,
    skills: safeJson<DragonSkillInfo[]>(r.skills_json, []),
    notes: r.notes,
  }));
}

export function getEventsCatalog(db = getDb()): EventCatalogItem[] {
  const rows = db.prepare('SELECT * FROM events_catalog_kb ORDER BY id ASC').all() as Array<{
    id: number;
    name: string;
    category: string;
    duration_days: number;
    rotation_cycle_days: number;
    f2p_tier: string;
    currencies_json: string;
    paid_vs_free: string;
    last_known_start: string;
    solo_rewards?: string;
    alliance_rewards?: string;
    server_rewards?: string;
    shop_rewards?: string;
    cosmetic_rewards?: string;
  }>;
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    category: r.category,
    duration_days: r.duration_days,
    rotation_cycle_days: r.rotation_cycle_days,
    f2p_tier: r.f2p_tier,
    currencies: safeJson<string[]>(r.currencies_json, []),
    paid_vs_free: r.paid_vs_free,
    last_known_start: r.last_known_start,
    solo_rewards: r.solo_rewards || '',
    alliance_rewards: r.alliance_rewards || '',
    server_rewards: r.server_rewards || '',
    shop_rewards: r.shop_rewards || '',
    cosmetic_rewards: r.cosmetic_rewards || '',
  }));
}

export function listItemsKB(query = '', db = getDb()): ItemKB[] {
  const rows = db.prepare('SELECT * FROM items_kb ORDER BY id ASC').all() as Array<{
    id: number;
    name: string;
    category: string;
    carryover_status: CarryoverStatus;
    source_events_json: string;
    usage: string;
    notes: string;
    icon_path?: string | null;
  }>;
  const q = query.trim().toLowerCase();
  const mapped = rows.map((r) => ({
    id: r.id,
    name: r.name,
    category: r.category,
    carryover_status: r.carryover_status,
    source_events: safeJson<string[]>(r.source_events_json, []),
    usage: r.usage,
    notes: r.notes,
    icon_path: r.icon_path || null,
  }));
  if (!q) return mapped;
  return mapped.filter(
    (it) =>
      it.name.toLowerCase().includes(q) ||
      it.category.toLowerCase().includes(q) ||
      it.usage.toLowerCase().includes(q) ||
      it.source_events.some((e) => e.toLowerCase().includes(q))
  );
}

export function listCosmeticsKB(query = '', db = getDb()): CosmeticKB[] {
  const rows = db.prepare('SELECT * FROM cosmetics_kb ORDER BY id ASC').all() as Array<{
    id: number;
    name: string;
    category: string;
    gives_combat_stats: number;
    stats_summary: string;
    source: string;
    notes: string;
    image_path?: string | null;
  }>;
  const q = query.trim().toLowerCase();
  const mapped = rows.map((r) => ({
    id: r.id,
    name: r.name,
    category: r.category,
    gives_combat_stats: Boolean(r.gives_combat_stats),
    stats_summary: r.stats_summary,
    source: r.source,
    notes: r.notes,
    image_path: r.image_path || null,
  }));
  if (!q) return mapped;
  return mapped.filter(
    (c) =>
      c.name.toLowerCase().includes(q) ||
      c.category.toLowerCase().includes(q) ||
      c.stats_summary.toLowerCase().includes(q) ||
      c.source.toLowerCase().includes(q)
  );
}

export function listSystemsKB(db = getDb()): SystemKB[] {
  return db.prepare('SELECT * FROM systems_kb ORDER BY id ASC').all() as SystemKB[];
}

export function listShopsKB(db = getDb()): ShopKB[] {
  const rows = db.prepare('SELECT * FROM shops_kb ORDER BY id ASC').all() as Array<{
    id: number;
    name: string;
    currency: string;
    priority_buys_json: string;
    skip_or_trap: string;
  }>;
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    currency: r.currency,
    priority_buys: safeJson<string[]>(r.priority_buys_json, []),
    skip_or_trap: r.skip_or_trap,
  }));
}

export function listChroniclesKB(db = getDb()): ChronicleChapterKB[] {
  const rows = db.prepare('SELECT * FROM chronicles_kb ORDER BY chapter ASC').all() as Array<{
    id: number;
    chapter: number;
    name: string;
    unlock_scope: string;
    objectives: string;
    unlocks_json: string;
    rewards: string;
  }>;
  return rows.map((r) => ({
    id: r.id,
    chapter: r.chapter,
    name: r.name,
    unlock_scope: r.unlock_scope,
    objectives: r.objectives,
    unlocks: safeJson<string[]>(r.unlocks_json, []),
    rewards: r.rewards,
  }));
}

export function listCurrencies(db = getDb()): EventCurrencyRule[] {
  const rows = db
    .prepare('SELECT * FROM event_currencies ORDER BY carryover_status ASC, currency_name ASC')
    .all() as Array<Omit<EventCurrencyRule, 'verified_by_user'> & { verified_by_user: number }>;
  return rows.map((r) => ({ ...r, verified_by_user: Boolean(r.verified_by_user) }));
}

export function findCurrencyRule(query: string, db = getDb()): EventCurrencyRule | null {
  const clean = query.trim().toLowerCase();
  const all = listCurrencies(db);
  const exact = all.find((c) => c.currency_name.toLowerCase() === clean);
  if (exact) return exact;

  const partial = all.find(
    (c) =>
      c.currency_name.toLowerCase().includes(clean) ||
      clean.includes(c.currency_name.toLowerCase()) ||
      c.event_name.toLowerCase().includes(clean)
  );
  if (partial) return partial;

  const generic = new Set([
    'token',
    'tokens',
    'coin',
    'coins',
    'point',
    'points',
    'ticket',
    'tickets',
    'crystal',
    'crystals',
    'stone',
    'stones',
    'pearl',
    'pearls',
    'crest',
    'crests',
    'seal',
    'seals',
    'gem',
    'gems',
    'shard',
    'shards',
    'chest',
    'chests',
    'event',
    'festival',
    'days',
    'wish',
    'light',
  ]);
  const qWords = clean
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 4 && !generic.has(w));
  if (qWords.length === 0) return null;

  for (const c of all) {
    const aliases = c.currency_name
      .replace(/\([^)]*\)/g, '')
      .split(/[/,&]/)
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
    if (aliases.some((a) => a === clean || a.includes(clean) || clean.includes(a))) {
      return c;
    }
    const haystack = `${c.currency_name} ${c.event_name}`.toLowerCase();
    if (qWords.some((w) => haystack.includes(w))) {
      return c;
    }
  }
  return null;
}

export function upsertCurrencyRule(
  input: {
    currency_name: string;
    event_name: string;
    carryover_status: CarryoverStatus;
    f2p_cap_notes?: string;
    strategy_notes?: string;
    source_url?: string;
    verified_by_user?: boolean;
  },
  db = getDb()
): EventCurrencyRule {
  db.prepare(
    `INSERT INTO event_currencies (currency_name, event_name, carryover_status, f2p_cap_notes, strategy_notes, source_url, verified_by_user, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, datetime('now'))
     ON CONFLICT(currency_name) DO UPDATE SET
       event_name = excluded.event_name,
       carryover_status = excluded.carryover_status,
       f2p_cap_notes = COALESCE(NULLIF(excluded.f2p_cap_notes, ''), event_currencies.f2p_cap_notes),
       strategy_notes = COALESCE(NULLIF(excluded.strategy_notes, ''), event_currencies.strategy_notes),
       source_url = COALESCE(NULLIF(excluded.source_url, ''), event_currencies.source_url),
       verified_by_user = excluded.verified_by_user,
       updated_at = datetime('now')`
  ).run(
    input.currency_name.trim(),
    input.event_name.trim(),
    input.carryover_status,
    input.f2p_cap_notes || '',
    input.strategy_notes || '',
    input.source_url || '',
    input.verified_by_user ? 1 : 0
  );
  return findCurrencyRule(input.currency_name, db)!;
}

export function searchArtifacts(query: string, db = getDb()): ArtifactKB[] {
  const q = `%${query.trim().toLowerCase()}%`;
  const rows = db
    .prepare(
      `SELECT * FROM artifacts_kb
       WHERE LOWER(name) LIKE ? OR LOWER(COALESCE(immortal_name, '')) LIKE ? OR LOWER(class_role) LIKE ?
       ORDER BY is_exclusive DESC, name ASC LIMIT 30`
    )
    .all(q, q, q) as Array<Omit<ArtifactKB, 'is_exclusive'> & { is_exclusive: number }>;
  return rows.map((r) => ({ ...r, is_exclusive: Boolean(r.is_exclusive) }));
}

function buildSafeFtsMatch(query: string): string | null {
  const tokens = query
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 2 && t !== 'and' && t !== 'or' && t !== 'not');
  if (tokens.length === 0) return null;
  return Array.from(new Set(tokens))
    .slice(0, 8)
    .map((t) => `"${t}"*`)
    .join(' OR ');
}

export function rebuildGuidesFts(db = getDb()): void {
  db.exec('DELETE FROM guides_fts');
  db.exec(
    `INSERT INTO guides_fts (slug, title, category, content)
     SELECT slug, title, category, content FROM guides_kb`
  );
}

export function searchGuides(query: string, limit = 5, db = getDb()): GuideChunk[] {
  const ftsQuery = buildSafeFtsMatch(query);
  if (ftsQuery) {
    try {
      const ftsRows = db
        .prepare(
          `SELECT g.* FROM guides_fts f
           JOIN guides_kb g ON g.slug = f.slug
           WHERE guides_fts MATCH ?
           ORDER BY bm25(guides_fts, 4.0, 2.0, 1.0) ASC
           LIMIT ?`
        )
        .all(ftsQuery, limit) as GuideChunk[];
      if (ftsRows.length > 0) return ftsRows;
    } catch {
      // Fall back safely to scored LIKE below if FTS match encounters an unexpected token
    }
  }

  const terms = query
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 3);
  const all = db.prepare('SELECT * FROM guides_kb').all() as GuideChunk[];
  if (terms.length === 0) return all.slice(0, limit);

  const scored = all
    .map((g) => {
      const hay = `${g.title} ${g.category} ${g.content}`.toLowerCase();
      let score = 0;
      for (const t of terms) {
        if (g.title.toLowerCase().includes(t)) score += 5;
        if (g.category.toLowerCase().includes(t)) score += 2;
        if (hay.includes(t)) score += 1;
      }
      return { g, score };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);

  return scored.map((x) => x.g);
}

export function updateAccountFields(
  accountIdOrName: string | number,
  updates: Partial<{
    role: string;
    server_number: number;
    castle_level: number;
    castle_confirmed: ConfirmState;
    tok_level: number;
    forge_level: number;
    vip_level: number;
    march_power: number;
    gems: number;
    soul_crystals: number;
    philosopher_stones: number;
    eternal_grails: number;
    tokens_of_light: number;
    alliance_name: string;
    speedups_summary: string;
    notes: string;
  }>,
  auditSummary = 'Account updated',
  db = getDb()
): Account | null {
  const acc = getAccountByNameOrId(accountIdOrName, db);
  if (!acc) return null;

  const allowedKeys = [
    'role',
    'server_number',
    'castle_level',
    'castle_confirmed',
    'tok_level',
    'forge_level',
    'vip_level',
    'march_power',
    'gems',
    'soul_crystals',
    'philosopher_stones',
    'eternal_grails',
    'tokens_of_light',
    'alliance_name',
    'speedups_summary',
    'notes',
  ] as const;

  const sets: string[] = [];
  const vals: unknown[] = [];
  for (const key of allowedKeys) {
    if (updates[key] !== undefined) {
      sets.push(`${key} = ?`);
      vals.push(updates[key]);
    }
  }
  if (sets.length === 0) return acc;

  sets.push(`updated_at = datetime('now')`);
  vals.push(acc.id);

  db.prepare(`UPDATE accounts SET ${sets.join(', ')} WHERE id = ?`).run(...vals);
  logAudit(acc.id, 'account_update', auditSummary, updates, db);
  return getAccountByNameOrId(acc.id, db);
}

export function addMarch(
  accountIdOrName: string | number,
  input: {
    name: string;
    element: string;
    dragon_name?: string;
    dragon_level?: number;
    power?: number;
    troop_capacity?: number;
    purpose?: string;
  },
  db = getDb()
): March | null {
  const acc = getAccountByNameOrId(accountIdOrName, db);
  if (!acc) return null;

  const row = db
    .prepare('SELECT COALESCE(MAX(slot_number), 0) as maxSlot FROM marches WHERE account_id = ?')
    .get(acc.id) as { maxSlot: number };
  const nextSlot = row.maxSlot + 1;

  db.prepare(
    `INSERT INTO marches (
      account_id, slot_number, name, element, power, troop_capacity,
      dragon_name, dragon_level, dragon_skills_json, purpose, confirmed_state
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, '[]', ?, 'confirmed')`
  ).run(
    acc.id,
    nextSlot,
    input.name.trim() || `March ${nextSlot}`,
    input.element.trim() || 'Water',
    input.power ?? 0,
    input.troop_capacity ?? 0,
    input.dragon_name || '',
    input.dragon_level ?? 1,
    input.purpose || ''
  );

  logAudit(acc.id, 'march_add', `Added March #${nextSlot}: ${input.name}`, input, db);
  const full = getAccountFullState(acc.id, db);
  return full?.marches.find((m) => m.slot_number === nextSlot) || null;
}

export function updateMarchDetails(
  marchId: number,
  updates: Partial<{
    name: string;
    element: string;
    power: number;
    troop_capacity: number;
    dragon_name: string;
    dragon_level: number;
    dragon_skills: string[];
    purpose: string;
    confirmed_state: ConfirmState;
  }>,
  db = getDb()
): boolean {
  const row = db.prepare('SELECT account_id FROM marches WHERE id = ?').get(marchId) as { account_id: number } | undefined;
  if (!row) return false;

  const sets: string[] = [];
  const vals: unknown[] = [];
  if (updates.name !== undefined) {
    sets.push('name = ?');
    vals.push(updates.name);
  }
  if (updates.element !== undefined) {
    sets.push('element = ?');
    vals.push(updates.element);
  }
  if (updates.power !== undefined) {
    sets.push('power = ?');
    vals.push(updates.power);
  }
  if (updates.troop_capacity !== undefined) {
    sets.push('troop_capacity = ?');
    vals.push(updates.troop_capacity);
  }
  if (updates.dragon_name !== undefined) {
    sets.push('dragon_name = ?');
    vals.push(updates.dragon_name);
  }
  if (updates.dragon_level !== undefined) {
    sets.push('dragon_level = ?');
    vals.push(updates.dragon_level);
  }
  if (updates.dragon_skills !== undefined) {
    sets.push('dragon_skills_json = ?');
    vals.push(JSON.stringify(updates.dragon_skills));
  }
  if (updates.purpose !== undefined) {
    sets.push('purpose = ?');
    vals.push(updates.purpose);
  }
  sets.push('confirmed_state = ?');
  vals.push(updates.confirmed_state || 'confirmed');
  vals.push(marchId);

  db.prepare(`UPDATE marches SET ${sets.join(', ')} WHERE id = ?`).run(...vals);
  logAudit(row.account_id, 'march_update', `Updated march #${marchId}`, updates, db);
  return true;
}

export function deleteMarch(marchId: number, db = getDb()): boolean {
  const row = db
    .prepare('SELECT id, account_id, slot_number, name FROM marches WHERE id = ?')
    .get(marchId) as { id: number; account_id: number; slot_number: number; name: string } | undefined;
  if (!row) return false;
  db.prepare('DELETE FROM marches WHERE id = ?').run(marchId);
  logAudit(row.account_id, 'march_delete', `Deleted March #${row.slot_number}: ${row.name}`, { marchId }, db);
  return true;
}

export function deleteMarchImmortal(
  accountIdOrName: string | number,
  marchSlot: number,
  position: string,
  db = getDb()
): { deleted: boolean; reason: string } {
  const acc = getAccountByNameOrId(accountIdOrName, db);
  if (!acc) return { deleted: false, reason: 'Account not found' };
  const march = db
    .prepare('SELECT id FROM marches WHERE account_id = ? AND slot_number = ?')
    .get(acc.id, marchSlot) as { id: number } | undefined;
  if (!march) return { deleted: false, reason: `March #${marchSlot} not found` };
  const existing = db
    .prepare('SELECT id, immortal_name FROM march_immortals WHERE march_id = ? AND position = ?')
    .get(march.id, position) as { id: number; immortal_name: string } | undefined;
  if (!existing) return { deleted: false, reason: `No immortal in slot ${position}` };

  db.prepare('DELETE FROM march_immortals WHERE id = ?').run(existing.id);
  logAudit(
    acc.id,
    'immortal_delete',
    `Removed ${existing.immortal_name} from March #${marchSlot} (${position})`,
    { march_slot: marchSlot, position, immortal_name: existing.immortal_name },
    db
  );
  return { deleted: true, reason: `Removed ${existing.immortal_name} from ${position}` };
}

export function upsertMarchImmortal(
  accountIdOrName: string | number,
  input: {
    march_slot: number;
    position: string;
    immortal_name: string;
    stars?: number;
    level?: number;
    boost_tier?: string;
    specialization?: string;
    affinity_level?: number;
    radiance_level?: number;
    immortal_class?: string;
    equipment_summary?: string;
    equipment_resonance?: string;
    artifact_name?: string;
    artifact_tier?: string;
    tok_skills?: string[];
  },
  db = getDb()
): { ok: boolean; detail: string } {
  const acc = getAccountByNameOrId(accountIdOrName, db);
  if (!acc) return { ok: false, detail: `Account ${accountIdOrName} not found` };

  const march = db
    .prepare('SELECT id FROM marches WHERE account_id = ? AND slot_number = ?')
    .get(acc.id, input.march_slot) as { id: number } | undefined;
  if (!march) return { ok: false, detail: `March slot ${input.march_slot} not found on ${acc.name}` };

  db.prepare(
    `INSERT INTO march_immortals (
      march_id, position, immortal_name, stars, level, boost_tier,
      specialization, affinity_level, radiance_level, immortal_class,
      equipment_summary, equipment_resonance, artifact_name, artifact_tier,
      tok_skills_json, confirmed_state
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'confirmed')
    ON CONFLICT(march_id, position) DO UPDATE SET
      immortal_name = excluded.immortal_name,
      stars = excluded.stars,
      level = excluded.level,
      boost_tier = excluded.boost_tier,
      specialization = excluded.specialization,
      affinity_level = excluded.affinity_level,
      radiance_level = excluded.radiance_level,
      immortal_class = excluded.immortal_class,
      equipment_summary = excluded.equipment_summary,
      equipment_resonance = excluded.equipment_resonance,
      artifact_name = excluded.artifact_name,
      artifact_tier = excluded.artifact_tier,
      tok_skills_json = excluded.tok_skills_json,
      confirmed_state = 'confirmed'`
  ).run(
    march.id,
    input.position,
    input.immortal_name.trim(),
    input.stars ?? 0,
    input.level ?? 1,
    input.boost_tier || 'Blue',
    input.specialization || '',
    input.affinity_level ?? 0,
    input.radiance_level ?? 0,
    input.immortal_class || '',
    input.equipment_summary || '',
    input.equipment_resonance || '',
    input.artifact_name || '',
    input.artifact_tier || '',
    JSON.stringify(input.tok_skills || [])
  );

  logAudit(acc.id, 'immortal_upsert', `Assigned ${input.immortal_name} to March ${input.march_slot} (${input.position})`, input, db);
  return { ok: true, detail: `Saved ${input.immortal_name} in March ${input.march_slot} (${input.position})` };
}

export function updateMarchImmortalState(
  accountIdOrName: string | number,
  immortalName: string,
  updates: Partial<{
    stars: number;
    level: number;
    boost_tier: string;
    specialization: string;
    affinity_level: number;
    radiance_level: number;
    immortal_class: string;
    equipment_summary: string;
    equipment_resonance: string;
    artifact_name: string;
    artifact_tier: string;
    tok_skills: string[];
    confirmed_state: ConfirmState;
    march_slot: number;
  }>,
  auditSummary?: string,
  db = getDb()
): { updated: boolean; detail: string } {
  const acc = getAccountByNameOrId(accountIdOrName, db);
  if (!acc) return { updated: false, detail: `Account ${accountIdOrName} not found` };

  const targetRow = db
    .prepare(
      `SELECT mi.id, mi.march_id, m.slot_number
       FROM march_immortals mi
       JOIN marches m ON m.id = mi.march_id
       WHERE m.account_id = ? AND LOWER(mi.immortal_name) LIKE LOWER(?)
       ${updates.march_slot ? 'AND m.slot_number = ?' : ''}
       LIMIT 1`
    )
    .get(
      ...(updates.march_slot
        ? [acc.id, `%${immortalName.trim()}%`, updates.march_slot]
        : [acc.id, `%${immortalName.trim()}%`])
    ) as { id: number; march_id: number; slot_number: number } | undefined;

  if (!targetRow) {
    return { updated: false, detail: `${immortalName} not found on ${acc.name}'s marches` };
  }

  const sets: string[] = [];
  const vals: unknown[] = [];
  const simpleCols = [
    'stars',
    'level',
    'boost_tier',
    'specialization',
    'affinity_level',
    'radiance_level',
    'immortal_class',
    'equipment_summary',
    'equipment_resonance',
    'artifact_name',
    'artifact_tier',
  ] as const;

  for (const col of simpleCols) {
    if (updates[col] !== undefined) {
      sets.push(`${col} = ?`);
      vals.push(updates[col]);
    }
  }
  if (updates.tok_skills !== undefined) {
    sets.push('tok_skills_json = ?');
    vals.push(JSON.stringify(updates.tok_skills));
  }
  sets.push('confirmed_state = ?');
  vals.push(updates.confirmed_state || 'confirmed');
  vals.push(targetRow.id);

  db.prepare(`UPDATE march_immortals SET ${sets.join(', ')} WHERE id = ?`).run(...vals);
  logAudit(
    acc.id,
    'immortal_update',
    auditSummary || `Updated ${immortalName} on ${acc.name}`,
    { immortalName, ...updates },
    db
  );
  return { updated: true, detail: `Updated ${immortalName} on ${acc.name} (March ${targetRow.slot_number})` };
}

export function pinMarchPlan(
  accountIdOrName: string | number,
  input: {
    march_slot?: number;
    title: string;
    detail?: string;
    source?: 'user' | 'assistant';
  },
  db = getDb()
): MarchPlan | null {
  const acc = getAccountByNameOrId(accountIdOrName, db);
  if (!acc) return null;

  const slot = input.march_slot ?? 1;
  let march = db
    .prepare('SELECT id FROM marches WHERE account_id = ? AND slot_number = ?')
    .get(acc.id, slot) as { id: number } | undefined;

  if (!march) {
    march = db.prepare('SELECT id FROM marches WHERE account_id = ? ORDER BY slot_number ASC LIMIT 1').get(acc.id) as
      | { id: number }
      | undefined;
  }
  if (!march) return null;

  // Prevent exact duplicate active plan titles on the same march
  const existing = db
    .prepare('SELECT * FROM march_plans WHERE march_id = ? AND LOWER(title) = LOWER(?) AND completed = 0')
    .get(march.id, input.title.trim()) as
    | {
        id: number;
        account_id: number;
        march_id: number;
        title: string;
        detail: string;
        source: 'user' | 'assistant';
        completed: number;
        created_at: string;
      }
    | undefined;

  if (existing) {
    return { ...existing, completed: Boolean(existing.completed) };
  }

  const res = db
    .prepare(
      `INSERT INTO march_plans (account_id, march_id, title, detail, source)
       VALUES (?, ?, ?, ?, ?)`
    )
    .run(acc.id, march.id, input.title.trim(), (input.detail || '').trim(), input.source || 'assistant');

  const created = db.prepare('SELECT * FROM march_plans WHERE id = ?').get(res.lastInsertRowid) as {
    id: number;
    account_id: number;
    march_id: number;
    title: string;
    detail: string;
    source: 'user' | 'assistant';
    completed: number;
    created_at: string;
  };
  logAudit(acc.id, 'pin_plan', `Pinned plan on March ${slot}: ${input.title}`, input, db);
  return { ...created, completed: Boolean(created.completed) };
}

export function toggleMarchPlan(planId: number, completed: boolean, db = getDb()): boolean {
  const res = db.prepare('UPDATE march_plans SET completed = ? WHERE id = ?').run(completed ? 1 : 0, planId);
  return res.changes > 0;
}

export function deleteMarchPlan(planId: number, db = getDb()): boolean {
  const res = db.prepare('DELETE FROM march_plans WHERE id = ?').run(planId);
  return res.changes > 0;
}

export function confirmAllHistoryForAccount(accountIdOrName: string | number, db = getDb()): number {
  const acc = getAccountByNameOrId(accountIdOrName, db);
  if (!acc) return 0;

  let count = 0;
  const r1 = db
    .prepare(`UPDATE accounts SET castle_confirmed = 'confirmed', updated_at = datetime('now') WHERE id = ? AND castle_confirmed = 'unconfirmed_from_history'`)
    .run(acc.id);
  count += r1.changes;

  const r2 = db
    .prepare(`UPDATE marches SET confirmed_state = 'confirmed' WHERE account_id = ? AND confirmed_state = 'unconfirmed_from_history'`)
    .run(acc.id);
  count += r2.changes;

  const r3 = db
    .prepare(
      `UPDATE march_immortals SET confirmed_state = 'confirmed'
       WHERE march_id IN (SELECT id FROM marches WHERE account_id = ?) AND confirmed_state = 'unconfirmed_from_history'`
    )
    .run(acc.id);
  count += r3.changes;

  logAudit(acc.id, 'confirm_history', `Confirmed ${count} historical state entries`, { count }, db);
  return count;
}

export function confirmSingleItem(
  type: 'account' | 'march' | 'immortal',
  id: number,
  db = getDb()
): boolean {
  if (type === 'account') {
    const res = db
      .prepare(`UPDATE accounts SET castle_confirmed = 'confirmed', updated_at = datetime('now') WHERE id = ?`)
      .run(id);
    if (res.changes > 0) logAudit(id, 'confirm_item', 'Confirmed account castle level', { id }, db);
    return res.changes > 0;
  }
  if (type === 'march') {
    const row = db.prepare('SELECT account_id FROM marches WHERE id = ?').get(id) as { account_id: number } | undefined;
    const res = db.prepare(`UPDATE marches SET confirmed_state = 'confirmed' WHERE id = ?`).run(id);
    if (res.changes > 0 && row) logAudit(row.account_id, 'confirm_item', `Confirmed march #${id}`, { id }, db);
    return res.changes > 0;
  }
  const row = db
    .prepare('SELECT m.account_id, mi.immortal_name FROM march_immortals mi JOIN marches m ON m.id = mi.march_id WHERE mi.id = ?')
    .get(id) as { account_id: number; immortal_name: string } | undefined;
  const res = db.prepare(`UPDATE march_immortals SET confirmed_state = 'confirmed' WHERE id = ?`).run(id);
  if (res.changes > 0 && row) {
    logAudit(row.account_id, 'confirm_item', `Confirmed ${row.immortal_name}`, { id }, db);
  }
  return res.changes > 0;
}

export function createChatSession(
  accountId: number,
  title = 'New Strategy Chat',
  db = getDb()
): ChatSession {
  const res = db
    .prepare(
      `INSERT INTO chat_sessions (account_id, title, created_at, updated_at)
       VALUES (?, ?, datetime('now'), datetime('now'))`
    )
    .run(accountId, title.trim() || 'New Strategy Chat');
  return db.prepare('SELECT * FROM chat_sessions WHERE id = ?').get(res.lastInsertRowid) as ChatSession;
}

export function listChatSessions(accountId: number, limit = 40, db = getDb()): ChatSession[] {
  return db
    .prepare(
      `SELECT cs.*, COUNT(cm.id) as message_count
       FROM chat_sessions cs
       LEFT JOIN chat_messages cm ON cm.session_id = cs.id
       WHERE cs.account_id = ?
       GROUP BY cs.id
       ORDER BY cs.updated_at DESC, cs.id DESC
       LIMIT ?`
    )
    .all(accountId, limit) as ChatSession[];
}

export function getOrCreateLatestSession(accountId: number, db = getDb()): ChatSession {
  const latest = db
    .prepare('SELECT * FROM chat_sessions WHERE account_id = ? ORDER BY updated_at DESC, id DESC LIMIT 1')
    .get(accountId) as ChatSession | undefined;
  if (latest) return latest;

  const created = createChatSession(accountId, 'Strategy Session', db);
  // Migrate any legacy un-sessioned messages cleanly into the initial session
  db.prepare('UPDATE chat_messages SET session_id = ? WHERE account_id = ? AND session_id IS NULL').run(
    created.id,
    accountId
  );
  return created;
}

export function renameChatSession(sessionId: number, title: string, db = getDb()): boolean {
  const res = db
    .prepare(`UPDATE chat_sessions SET title = ?, updated_at = datetime('now') WHERE id = ?`)
    .run(title.trim() || 'Strategy Session', sessionId);
  return res.changes > 0;
}

export function deleteChatSession(sessionId: number, db = getDb()): boolean {
  db.prepare('DELETE FROM chat_messages WHERE session_id = ?').run(sessionId);
  const res = db.prepare('DELETE FROM chat_sessions WHERE id = ?').run(sessionId);
  return res.changes > 0;
}

export function addChatMessage(
  accountId: number,
  role: 'user' | 'assistant',
  content: string,
  imageDataUrl: string | null = null,
  toolActions: unknown[] | null = null,
  sessionId: number | null = null,
  db = getDb()
): ChatMessage {
  const sid = sessionId ?? getOrCreateLatestSession(accountId, db).id;
  const res = db
    .prepare(
      `INSERT INTO chat_messages (account_id, session_id, role, content, image_data_url, tool_actions_json)
       VALUES (?, ?, ?, ?, ?, ?)`
    )
    .run(accountId, sid, role, content, imageDataUrl, toolActions ? JSON.stringify(toolActions) : null);

  db.prepare(`UPDATE chat_sessions SET updated_at = datetime('now') WHERE id = ?`).run(sid);
  return db.prepare('SELECT * FROM chat_messages WHERE id = ?').get(res.lastInsertRowid) as ChatMessage;
}

export function getChatHistory(
  accountId: number,
  limit = 40,
  sessionId?: number | null,
  db = getDb()
): ChatMessage[] {
  const rows =
    typeof sessionId === 'number'
      ? (db
          .prepare('SELECT * FROM chat_messages WHERE account_id = ? AND session_id = ? ORDER BY id DESC LIMIT ?')
          .all(accountId, sessionId, limit) as ChatMessage[])
      : (db
          .prepare('SELECT * FROM chat_messages WHERE account_id = ? ORDER BY id DESC LIMIT ?')
          .all(accountId, limit) as ChatMessage[]);
  return rows.reverse();
}

export function clearChatHistory(accountId: number, db = getDb()): void {
  db.prepare('DELETE FROM chat_messages WHERE account_id = ?').run(accountId);
}

export function logAudit(
  accountId: number,
  actionType: string,
  summary: string,
  payload: unknown = {},
  db = getDb()
): void {
  db.prepare(
    `INSERT INTO state_audit_log (account_id, action_type, summary, payload_json) VALUES (?, ?, ?, ?)`
  ).run(accountId, actionType, summary, JSON.stringify(payload));
}

export function getRecentAudits(accountId: number, limit = 15, db = getDb()): StateAuditEntry[] {
  return db
    .prepare('SELECT * FROM state_audit_log WHERE account_id = ? ORDER BY id DESC LIMIT ?')
    .all(accountId, limit) as StateAuditEntry[];
}

interface MemoryDbRow {
  id: number;
  account_id: number;
  memory_key: string;
  category: MemoryCategory;
  summary: string;
  detail: string;
  importance: number;
  status: MemoryStatus;
  source?: 'user' | 'model';
  reinforcement_count: number;
  embedding_json: string | null;
  last_referenced_at: string;
  created_at: string;
  updated_at: string;
}

function mapMemoryRow(r: MemoryDbRow): AccountMemory {
  return {
    id: r.id,
    account_id: r.account_id,
    memory_key: r.memory_key,
    category: r.category,
    summary: r.summary,
    detail: r.detail,
    importance: r.importance,
    status: r.status,
    source: r.source === 'model' ? 'model' : 'user',
    reinforcement_count: r.reinforcement_count,
    has_embedding: Boolean(r.embedding_json),
    last_referenced_at: r.last_referenced_at,
    created_at: r.created_at,
    updated_at: r.updated_at,
  };
}

function syncMemoryFtsRow(mem: MemoryDbRow, db: Database.Database): void {
  db.prepare('DELETE FROM memories_fts WHERE memory_id = ?').run(mem.id);
  db.prepare(
    `INSERT INTO memories_fts (memory_id, account_id, memory_key, category, summary, detail)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(mem.id, mem.account_id, mem.memory_key, mem.category, mem.summary, mem.detail);
}

export function normalizeMemoryKey(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 64) || 'general_note';
}

export function upsertAccountMemory(
  accountIdOrName: string | number,
  input: {
    memory_key: string;
    category: MemoryCategory;
    summary: string;
    detail?: string;
    importance?: number;
    status?: MemoryStatus;
    source?: 'user' | 'model';
    embedding?: number[] | null;
  },
  db = getDb()
): AccountMemory | null {
  const acc = getAccountByNameOrId(accountIdOrName, db);
  if (!acc) return null;

  const key = normalizeMemoryKey(input.memory_key || input.summary);
  const importance = Math.min(10, Math.max(1, Math.round(input.importance ?? 6)));
  const status: MemoryStatus = input.status || 'active';
  const source: 'user' | 'model' = input.source === 'model' ? 'model' : 'user';
  const embJson = input.embedding && input.embedding.length > 0 ? JSON.stringify(input.embedding) : null;

  db.prepare(
    `INSERT INTO account_memories (
      account_id, memory_key, category, summary, detail, importance, status, source,
      reinforcement_count, embedding_json, last_referenced_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, datetime('now'), datetime('now'))
    ON CONFLICT(account_id, memory_key) DO UPDATE SET
      category = excluded.category,
      summary = excluded.summary,
      detail = CASE WHEN excluded.detail <> '' THEN excluded.detail ELSE account_memories.detail END,
      importance = MAX(account_memories.importance, excluded.importance),
      status = excluded.status,
      source = CASE WHEN account_memories.source = 'user' THEN 'user' ELSE excluded.source END,
      reinforcement_count = account_memories.reinforcement_count + 1,
      embedding_json = COALESCE(excluded.embedding_json, account_memories.embedding_json),
      last_referenced_at = datetime('now'),
      updated_at = datetime('now')`
  ).run(
    acc.id,
    key,
    input.category || 'goal',
    input.summary.trim(),
    (input.detail || '').trim(),
    importance,
    status,
    source,
    embJson
  );

  const saved = db
    .prepare('SELECT * FROM account_memories WHERE account_id = ? AND memory_key = ?')
    .get(acc.id, key) as MemoryDbRow;

  syncMemoryFtsRow(saved, db);
  logAudit(acc.id, 'memory_upsert', `Memory [${saved.category}] ${saved.summary}`, {
    memory_key: saved.memory_key,
    status: saved.status,
    importance: saved.importance,
  }, db);

  return mapMemoryRow(saved);
}

export function setMemoryEmbedding(memoryId: number, embedding: number[], db = getDb()): void {
  if (!embedding.length) return;
  db.prepare('UPDATE account_memories SET embedding_json = ? WHERE id = ?').run(
    JSON.stringify(embedding),
    memoryId
  );
}

export function listAccountMemories(
  accountIdOrName: string | number,
  opts: { status?: MemoryStatus | 'all'; category?: MemoryCategory; limit?: number } = {},
  db = getDb()
): AccountMemory[] {
  const acc = getAccountByNameOrId(accountIdOrName, db);
  if (!acc) return [];

  const conds = ['account_id = ?'];
  const params: unknown[] = [acc.id];
  if (opts.status && opts.status !== 'all') {
    conds.push('status = ?');
    params.push(opts.status);
  }
  if (opts.category) {
    conds.push('category = ?');
    params.push(opts.category);
  }
  const limit = opts.limit ?? 80;
  params.push(limit);

  const rows = db
    .prepare(
      `SELECT * FROM account_memories WHERE ${conds.join(' AND ')}
       ORDER BY CASE status WHEN 'active' THEN 1 WHEN 'completed' THEN 2 ELSE 3 END,
                importance DESC, updated_at DESC
       LIMIT ?`
    )
    .all(...params) as MemoryDbRow[];

  return rows.map(mapMemoryRow);
}

export function updateAccountMemoryStatus(
  accountIdOrName: string | number,
  keyOrId: string | number,
  status: MemoryStatus,
  db = getDb()
): AccountMemory | null {
  const acc = getAccountByNameOrId(accountIdOrName, db);
  if (!acc) return null;

  if (typeof keyOrId === 'number') {
    db.prepare(`UPDATE account_memories SET status = ?, updated_at = datetime('now') WHERE id = ? AND account_id = ?`).run(
      status,
      keyOrId,
      acc.id
    );
    const row = db.prepare('SELECT * FROM account_memories WHERE id = ? AND account_id = ?').get(keyOrId, acc.id) as
      | MemoryDbRow
      | undefined;
    return row ? mapMemoryRow(row) : null;
  }

  const normKey = normalizeMemoryKey(keyOrId);
  db.prepare(
    `UPDATE account_memories SET status = ?, updated_at = datetime('now')
     WHERE account_id = ? AND (memory_key = ? OR LOWER(summary) LIKE ?)`
  ).run(status, acc.id, normKey, `%${keyOrId.trim().toLowerCase()}%`);

  const row = db
    .prepare(
      `SELECT * FROM account_memories WHERE account_id = ? AND (memory_key = ? OR LOWER(summary) LIKE ?) LIMIT 1`
    )
    .get(acc.id, normKey, `%${keyOrId.trim().toLowerCase()}%`) as MemoryDbRow | undefined;
  return row ? mapMemoryRow(row) : null;
}

export function deleteAccountMemory(memoryId: number, db = getDb()): boolean {
  db.prepare('DELETE FROM memories_fts WHERE memory_id = ?').run(memoryId);
  const res = db.prepare('DELETE FROM account_memories WHERE id = ?').run(memoryId);
  return res.changes > 0;
}

function cosineSimilarity(a: number[], b: number[]): number {
  const len = Math.min(a.length, b.length);
  if (len === 0) return 0;
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < len; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  if (na === 0 || nb === 0) return 0;
  return dot / (Math.sqrt(na) * Math.sqrt(nb));
}

export function getRelevantMemoriesForPrompt(
  accountIdOrName: string | number,
  query: string,
  queryEmbedding?: number[] | null,
  maxTotal = 12,
  db = getDb()
): AccountMemory[] {
  const acc = getAccountByNameOrId(accountIdOrName, db);
  if (!acc) return [];

  const activeRows = db
    .prepare(
      `SELECT * FROM account_memories
       WHERE account_id = ? AND status = 'active'
       ORDER BY importance DESC, updated_at DESC`
    )
    .all(acc.id) as MemoryDbRow[];

  if (activeRows.length === 0) return [];

  // 1. Always preserve top high-importance goals & critical constraints (max 5)
  const pinnedAnchors = activeRows
    .filter((r) => (r.category === 'goal' || r.category === 'constraint') && r.importance >= 7)
    .slice(0, 5);

  // 2. Score remaining memories using hybrid FTS5 BM25 + Cosine Vector Similarity + Salience Decay
  const ftsScores = new Map<number, number>();
  const ftsQuery = buildSafeFtsMatch(query);
  if (ftsQuery) {
    try {
      const ftsHits = db
        .prepare(
          `SELECT memory_id, bm25(memories_fts, 2.0, 1.5, 4.0, 2.0) as rank
           FROM memories_fts
           WHERE account_id = ? AND memories_fts MATCH ?
           ORDER BY rank ASC
           LIMIT 25`
        )
        .all(acc.id, ftsQuery) as Array<{ memory_id: number; rank: number }>;
      ftsHits.forEach((h, idx) => {
        ftsScores.set(h.memory_id, 1 / (1 + idx * 0.25));
      });
    } catch {
      // Ignore malformed FTS token cleanly
    }
  }

  const nowMs = Date.now();
  const qLower = query.toLowerCase();
  const qWords = qLower.split(/\s+/).filter((w) => w.length >= 3);

  const scored = activeRows.map((row) => {
    const ftsScore = ftsScores.get(row.id) || 0;
    let vecScore = 0;
    if (queryEmbedding && queryEmbedding.length > 0 && row.embedding_json) {
      const vec = safeJson<number[]>(row.embedding_json, []);
      if (vec.length > 0) {
        vecScore = Math.max(0, cosineSimilarity(queryEmbedding, vec));
      }
    }
    const hay = `${row.summary} ${row.detail} ${row.memory_key}`.toLowerCase();
    const lexicalHit = qWords.some((w) => hay.includes(w)) ? 0.25 : 0;
    const ageDays = Math.max(0, (nowMs - Date.parse(row.updated_at || nowMs.toString())) / 86400000);
    const recencyBoost = 1 / (1 + ageDays * 0.08);
    const importanceBoost = (row.importance / 10) * 0.35;
    const reinforceBoost = Math.min(0.2, Math.log1p(row.reinforcement_count) * 0.07);

    const total = vecScore * 1.4 + ftsScore * 1.1 + lexicalHit + importanceBoost + recencyBoost * 0.25 + reinforceBoost;
    return { row, total };
  });

  scored.sort((a, b) => b.total - a.total);

  const selected = new Map<number, MemoryDbRow>();
  for (const p of pinnedAnchors) selected.set(p.id, p);
  for (const item of scored) {
    if (selected.size >= maxTotal) break;
    selected.set(item.row.id, item.row);
  }

  const finalRows = Array.from(selected.values());
  if (finalRows.length > 0) {
    const touchStmt = db.prepare(`UPDATE account_memories SET last_referenced_at = datetime('now') WHERE id = ?`);
    const tx = db.transaction(() => {
      for (const r of finalRows) touchStmt.run(r.id);
    });
    tx();
  }

  return finalRows.map(mapMemoryRow);
}

export function getUncompactedMessagesForSummary(
  accountId: number,
  keepRecentCount = 6,
  db = getDb()
): ChatMessage[] {
  const uncompacted = db
    .prepare('SELECT * FROM chat_messages WHERE account_id = ? AND compacted = 0 ORDER BY id ASC')
    .all(accountId) as ChatMessage[];
  if (uncompacted.length <= keepRecentCount + 4) return [];
  return uncompacted.slice(0, uncompacted.length - keepRecentCount);
}

export function saveConversationSummary(
  accountId: number,
  startMsgId: number,
  endMsgId: number,
  summaryText: string,
  keyDecisions: string[],
  db = getDb()
): void {
  const tx = db.transaction(() => {
    db.prepare(
      `INSERT INTO conversation_summaries (account_id, start_msg_id, end_msg_id, summary_text, key_decisions_json)
       VALUES (?, ?, ?, ?, ?)`
    ).run(accountId, startMsgId, endMsgId, summaryText.trim(), JSON.stringify(keyDecisions));

    db.prepare(
      `UPDATE chat_messages SET compacted = 1 WHERE account_id = ? AND id >= ? AND id <= ?`
    ).run(accountId, startMsgId, endMsgId);
  });
  tx();
}

export function getRecentConversationSummaries(
  accountId: number,
  limit = 3,
  db = getDb()
): ConversationSummary[] {
  const rows = db
    .prepare(
      `SELECT * FROM conversation_summaries WHERE account_id = ? ORDER BY end_msg_id DESC LIMIT ?`
    )
    .all(accountId, limit) as Array<{
    id: number;
    account_id: number;
    start_msg_id: number;
    end_msg_id: number;
    summary_text: string;
    key_decisions_json: string;
    created_at: string;
  }>;
  return rows.reverse().map((r) => ({
    id: r.id,
    account_id: r.account_id,
    start_msg_id: r.start_msg_id,
    end_msg_id: r.end_msg_id,
    summary_text: r.summary_text,
    key_decisions: safeJson<string[]>(r.key_decisions_json, []),
    created_at: r.created_at,
  }));
}

export function archiveStaleMemories(accountId: number, maxActiveCap = 120, db = getDb()): number {
  const activeCount = (
    db
      .prepare(`SELECT COUNT(*) as c FROM account_memories WHERE account_id = ? AND status = 'active'`)
      .get(accountId) as { c: number }
  ).c;
  if (activeCount <= maxActiveCap) return 0;

  const excess = activeCount - maxActiveCap;
  const res = db
    .prepare(
      `UPDATE account_memories SET status = 'archived', updated_at = datetime('now')
       WHERE id IN (
         SELECT id FROM account_memories
         WHERE account_id = ? AND status = 'active' AND importance < 8
         ORDER BY last_referenced_at ASC, importance ASC, reinforcement_count ASC
         LIMIT ?
       )`
    )
    .run(accountId, excess);
  return res.changes;
}

interface PlanDbRow {
  id: number;
  account_id: number;
  plan_type: PlanType;
  title: string;
  event_name: string;
  target_date: string;
  summary: string;
  resources_json: string;
  stages_json: string;
  status: PlanStatus;
  created_at: string;
  updated_at: string;
}

function mapPlanRow(r: PlanDbRow): StrategyPlan {
  return {
    id: r.id,
    account_id: r.account_id,
    plan_type: r.plan_type,
    title: r.title,
    event_name: r.event_name,
    target_date: r.target_date,
    summary: r.summary,
    resources: safeJson<PlanResourceItem[]>(r.resources_json, []),
    stages: safeJson<PlanStageItem[]>(r.stages_json, []),
    status: r.status,
    created_at: r.created_at,
    updated_at: r.updated_at,
  };
}

export function listStrategyPlans(
  accountIdOrName: string | number,
  status: PlanStatus | 'all' = 'all',
  db = getDb()
): StrategyPlan[] {
  const acc = getAccountByNameOrId(accountIdOrName, db);
  if (!acc) return [];
  const rows =
    status === 'all'
      ? (db
          .prepare(
            `SELECT * FROM strategy_plans WHERE account_id = ?
             ORDER BY CASE status WHEN 'active' THEN 1 WHEN 'completed' THEN 2 ELSE 3 END, updated_at DESC, id DESC`
          )
          .all(acc.id) as PlanDbRow[])
      : (db
          .prepare(
            `SELECT * FROM strategy_plans WHERE account_id = ? AND status = ? ORDER BY updated_at DESC, id DESC`
          )
          .all(acc.id, status) as PlanDbRow[]);
  return rows.map(mapPlanRow);
}

export function upsertStrategyPlan(
  accountIdOrName: string | number,
  input: {
    id?: number;
    plan_type?: PlanType;
    title: string;
    event_name?: string;
    target_date?: string;
    summary?: string;
    resources?: PlanResourceItem[];
    stages?: Array<Omit<PlanStageItem, 'id' | 'completed'> & { id?: string; completed?: boolean }>;
    status?: PlanStatus;
  },
  db = getDb()
): StrategyPlan | null {
  const acc = getAccountByNameOrId(accountIdOrName, db);
  if (!acc) return null;

  const cleanTitle = input.title.trim();
  const normalizedStages: PlanStageItem[] = (input.stages || []).map((st, idx) => ({
    id: st.id || `stage_${idx + 1}`,
    phase: st.phase,
    day_window: st.day_window || '',
    actions: Array.isArray(st.actions) ? st.actions.map(String) : [],
    chest_budget: st.chest_budget || '',
    tip: st.tip || '',
    completed: Boolean(st.completed),
  }));

  const existing =
    typeof input.id === 'number'
      ? (db.prepare('SELECT * FROM strategy_plans WHERE id = ? AND account_id = ?').get(input.id, acc.id) as PlanDbRow | undefined)
      : (db
          .prepare(
            `SELECT * FROM strategy_plans WHERE account_id = ? AND LOWER(title) = LOWER(?) AND status = 'active' LIMIT 1`
          )
          .get(acc.id, cleanTitle) as PlanDbRow | undefined);

  if (existing) {
    // Preserve completed flags on matching stage ids/phases when updating via Strategist
    const prevStages = safeJson<PlanStageItem[]>(existing.stages_json, []);
    const mergedStages = normalizedStages.length > 0
      ? normalizedStages.map((s) => {
          const prev = prevStages.find((p) => p.id === s.id || p.phase.toLowerCase() === s.phase.toLowerCase());
          return prev ? { ...s, completed: s.completed || prev.completed } : s;
        })
      : prevStages;

    db.prepare(
      `UPDATE strategy_plans SET
        plan_type = COALESCE(?, plan_type),
        title = ?,
        event_name = ?,
        target_date = ?,
        summary = ?,
        resources_json = ?,
        stages_json = ?,
        status = COALESCE(?, status),
        updated_at = datetime('now')
       WHERE id = ?`
    ).run(
      input.plan_type || null,
      cleanTitle,
      input.event_name ?? existing.event_name,
      input.target_date ?? existing.target_date,
      input.summary ?? existing.summary,
      JSON.stringify(input.resources ?? safeJson<PlanResourceItem[]>(existing.resources_json, [])),
      JSON.stringify(mergedStages),
      input.status || null,
      existing.id
    );
    const updated = db.prepare('SELECT * FROM strategy_plans WHERE id = ?').get(existing.id) as PlanDbRow;
    logAudit(acc.id, 'plan_update', `Updated plan: ${updated.title}`, { id: updated.id }, db);
    return mapPlanRow(updated);
  }

  const res = db
    .prepare(
      `INSERT INTO strategy_plans (
        account_id, plan_type, title, event_name, target_date, summary, resources_json, stages_json, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      acc.id,
      input.plan_type || 'event',
      cleanTitle,
      (input.event_name || '').trim(),
      (input.target_date || '').trim(),
      (input.summary || '').trim(),
      JSON.stringify(input.resources || []),
      JSON.stringify(normalizedStages),
      input.status || 'active'
    );
  const created = db.prepare('SELECT * FROM strategy_plans WHERE id = ?').get(res.lastInsertRowid) as PlanDbRow;
  logAudit(acc.id, 'plan_create', `Created strategy plan: ${created.title}`, { id: created.id }, db);
  return mapPlanRow(created);
}

export function toggleStrategyPlanStage(
  planId: number,
  stageId: string,
  completed: boolean,
  db = getDb()
): StrategyPlan | null {
  const row = db.prepare('SELECT * FROM strategy_plans WHERE id = ?').get(planId) as PlanDbRow | undefined;
  if (!row) return null;
  const stages = safeJson<PlanStageItem[]>(row.stages_json, []);
  const nextStages = stages.map((s) =>
    s.id === stageId || s.phase.toLowerCase() === stageId.toLowerCase() ? { ...s, completed } : s
  );
  const allDone = nextStages.length > 0 && nextStages.every((s) => s.completed);
  const nextStatus: PlanStatus = allDone ? 'completed' : row.status === 'completed' ? 'active' : row.status;

  db.prepare(
    `UPDATE strategy_plans SET stages_json = ?, status = ?, updated_at = datetime('now') WHERE id = ?`
  ).run(JSON.stringify(nextStages), nextStatus, planId);

  const updated = db.prepare('SELECT * FROM strategy_plans WHERE id = ?').get(planId) as PlanDbRow;
  return mapPlanRow(updated);
}

export function updateStrategyPlanStatus(planId: number, status: PlanStatus, db = getDb()): StrategyPlan | null {
  const res = db
    .prepare(`UPDATE strategy_plans SET status = ?, updated_at = datetime('now') WHERE id = ?`)
    .run(status, planId);
  if (!res.changes) return null;
  const row = db.prepare('SELECT * FROM strategy_plans WHERE id = ?').get(planId) as PlanDbRow;
  return mapPlanRow(row);
}

export function deleteStrategyPlan(planId: number, db = getDb()): boolean {
  const res = db.prepare('DELETE FROM strategy_plans WHERE id = ?').run(planId);
  return res.changes > 0;
}

export function listServerClocks(db = getDb()): ServerClock[] {
  return db.prepare('SELECT * FROM server_clocks ORDER BY server_number ASC').all() as ServerClock[];
}

export function getServerClock(serverNumber: number, db = getDb()): ServerClock | null {
  const row = db.prepare('SELECT * FROM server_clocks WHERE server_number = ?').get(serverNumber) as
    | ServerClock
    | undefined;
  return row || null;
}

export function upsertServerClock(
  input: {
    server_number: number;
    server_age_seconds: number;
    anchor_utc?: string;
    season_label?: string;
    notes?: string;
  },
  db = getDb()
): ServerClock {
  const anchor = input.anchor_utc || new Date().toISOString();
  db.prepare(
    `INSERT INTO server_clocks (server_number, server_age_seconds, anchor_utc, season_label, notes, updated_at)
     VALUES (?, ?, ?, ?, ?, datetime('now'))
     ON CONFLICT(server_number) DO UPDATE SET
       server_age_seconds = excluded.server_age_seconds,
       anchor_utc = excluded.anchor_utc,
       season_label = COALESCE(NULLIF(excluded.season_label, ''), server_clocks.season_label),
       notes = COALESCE(NULLIF(excluded.notes, ''), server_clocks.notes),
       updated_at = datetime('now')`
  ).run(
    input.server_number,
    Math.max(0, Math.floor(input.server_age_seconds)),
    anchor,
    input.season_label || 'Preparation / Season 1',
    input.notes || ''
  );
  return getServerClock(input.server_number, db)!;
}
