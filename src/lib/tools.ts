import { Type, type FunctionDeclaration } from '@google/genai';
import {
  confirmAllHistoryForAccount,
  filterImmortals,
  findCurrencyRule,
  getAccountFullState,
  getAllAccounts,
  getAllImmortals,
  getDragonsKB,
  getEventsCatalog,
  getServerClock,
  getTokSkills,
  listAccountMemories,
  listChroniclesKB,
  listCosmeticsKB,
  listCurrencies,
  listItemsKB,
  listServerClocks,
  listShopsKB,
  listSystemsKB,
  listStrategyPlans,
  normalizeElementName,
  pinMarchPlan,
  searchArtifacts,
  searchGuides,
  searchImmortals,
  toggleStrategyPlanStage,
  updateAccountFields,
  updateAccountMemoryStatus,
  updateMarchImmortalState,
  upsertAccountMemory,
  upsertCurrencyRule,
  upsertStrategyPlan,
} from './db';
import { computeLiveServerAgeSeconds, formatServerAge, getNextEventOccurrences } from './events-schedule';
import { evaluateBuildFeasibility } from './feasibility';
import type {
  CarryoverStatus,
  ConfirmState,
  MemoryCategory,
  MemoryStatus,
  PlanResourceItem,
  PlanType,
} from './types';

const ELEMENT_SET = new Set(['water', 'fire', 'wind', 'earth', 'lightning', 'electric', 'holy', 'light', 'shadow', 'dark', 'chaos']);

export const ikToolDeclarations: FunctionDeclaration[] = [
  {
    name: 'query_immortal_roster',
    description:
      'Filter the verified Infinity Kingdom Immortal & Dragon database by element (Water, Fire, Wind, Earth, Lightning, Holy, Shadow, Chaos), rarity (Chaos, Epic, Elite, Rare), role (Defense, Attack, Range, Magic, Support), troop_type, or name. ALWAYS call this BEFORE listing Immortals of any element or building a march.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        element: { type: Type.STRING, description: 'Exact element filter (e.g. "Shadow", "Fire", "Water", "Earth", "Lightning", "Wind", "Holy", "Chaos").' },
        rarity: { type: Type.STRING, description: 'Optional rarity: Chaos, Epic, Elite, Rare, Uncommon.' },
        role: { type: Type.STRING, description: 'Optional class/role: Defense, Attack, Range, Magic, Support.' },
        troop_type: { type: Type.STRING, description: 'Optional troop: Shieldmen, Spearmen, Cavalry, Bowmen.' },
        query: { type: Type.STRING, description: 'Optional Immortal name or alias keyword.' },
        include_builds: { type: Type.BOOLEAN, description: 'Include optimal ToK, artifact, rune, and talent builds (default false for compact lists).' },
      },
    },
  },
  {
    name: 'analyze_march_composition',
    description:
      'Deterministically verify a proposed 4-Immortal march against the verified KB and active account ToK level. Checks every hero true element, rarity, 4-element aura integrity, role coverage (Frontline vs Backline DPS/Support), and accessible builds. Call BEFORE finalizing any march recommendation.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        account_name: { type: Type.STRING, description: 'Active account name (e.g. "Oshawa").' },
        immortals: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: 'List of 1-4 Immortal names in the proposed march.',
        },
        target_element: { type: Type.STRING, description: 'Optional intended march element (e.g. "Shadow").' },
        dragon_name: { type: Type.STRING, description: 'Optional Dragon name.' },
      },
      required: ['account_name', 'immortals'],
    },
  },
  {
    name: 'get_account_state',
    description:
      'Retrieve persisted SQLite state for one of the user accounts (Oshawa, Antibody, Engine, or user-added accounts) or all accounts, including marches, Immortals, equipment/affinity/radiance, pinned future swap plans, currencies, and confirmed vs unconfirmed_from_history tags.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        account_name: {
          type: Type.STRING,
          description: 'Account name (e.g. "Oshawa", "Antibody", "Engine") or "all".',
        },
      },
      required: ['account_name'],
    },
  },
  {
    name: 'upsert_memory',
    description:
      'Save or update a durable long-term memory for the active account (long-term march goals, event chest targets, coin reserves, constraints, or user corrections). Use stable snake_case memory_key values so updates overwrite stale goals cleanly instead of duplicating.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        account_name: { type: Type.STRING, description: 'Active account name (e.g. "Oshawa").' },
        memory_key: { type: Type.STRING, description: 'Stable snake_case key, e.g. "shadow_march_goal" or "shadow_chest_plan".' },
        category: { type: Type.STRING, description: 'One of: goal, constraint, inventory, decision, correction, preference.' },
        summary: { type: Type.STRING, description: 'Concise 1-sentence factual takeaway (under 160 chars).' },
        detail: { type: Type.STRING, description: 'Optional specifics (coin counts, target stars, unlock order).' },
        importance: { type: Type.NUMBER, description: '1-10 importance score (8-10 for primary goals and hard constraints).' },
      },
      required: ['account_name', 'memory_key', 'category', 'summary'],
    },
  },
  {
    name: 'resolve_memory',
    description:
      'Mark a saved memory goal or reminder as completed or archived when the user achieves it or switches plans.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        account_name: { type: Type.STRING },
        memory_key_or_id: { type: Type.STRING, description: 'memory_key or summary snippet to mark completed/archived.' },
        status: { type: Type.STRING, description: 'completed or archived or active.' },
      },
      required: ['account_name', 'memory_key_or_id', 'status'],
    },
  },
  {
    name: 'save_strategy_plan',
    description:
      'Create or update a structured interactive Event / KotH / Progression / Migration Plan in SQLite so the user sees stage checklists and resource allocations in the dedicated Plans tab and inline in Chat. Call whenever building or refining an event or progression plan.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        account_name: { type: Type.STRING, description: 'Account name (e.g. "Oshawa").' },
        plan_type: { type: Type.STRING, description: 'koth | event | march_build | migration | custom' },
        title: { type: Type.STRING, description: 'Short descriptive plan title, e.g. "Dec 6 KotH — Overall Top Push"' },
        event_name: { type: Type.STRING, description: 'Associated event name, e.g. "King of the Hill (KotH)"' },
        target_date: { type: Type.STRING, description: 'Target start date or window, e.g. "2026-12-06"' },
        summary: { type: Type.STRING, description: '1-2 sentence strategic summary of goal & priority.' },
        resources: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              label: { type: Type.STRING, description: 'e.g. "Superior Speedups", "Gems", "RSS Chests", "AP Potions"' },
              have: { type: Type.STRING, description: 'What user currently holds, e.g. "1,169 chests"' },
              target: { type: Type.STRING, description: 'Recommended allocation or target, e.g. "Burn 80% on Stage 4"' },
            },
          },
        },
        stages: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              phase: { type: Type.STRING, description: 'e.g. "Stage 1: Troops" or "Prep Before Reset"' },
              day_window: { type: Type.STRING, description: 'e.g. "Sun Dec 6" or "Day 4"' },
              actions: { type: Type.ARRAY, items: { type: Type.STRING } },
              chest_budget: { type: Type.STRING, description: 'Exact chests/gems to spend in this stage' },
              tip: { type: Type.STRING },
            },
          },
        },
      },
      required: ['account_name', 'title', 'stages'],
    },
  },
  {
    name: 'update_plan_stage',
    description: 'Check off or uncheck a stage inside an active Strategy Plan as the user completes event phases.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        account_name: { type: Type.STRING },
        plan_title_or_id: { type: Type.STRING },
        stage_id_or_phase: { type: Type.STRING },
        completed: { type: Type.BOOLEAN },
      },
      required: ['account_name', 'plan_title_or_id', 'stage_id_or_phase', 'completed'],
    },
  },
  {
    name: 'get_server_schedule',
    description:
      'Retrieve live Server Age (DD HH:MM:SS) and project upcoming in-game events (KotH, Roulette, Arms Race, Battle of Asteria, Endless Tower, Operation Frontline, Frostborne, etc.) for a server number like 590 or 591.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        server_number: { type: Type.NUMBER, description: 'Server ID (e.g. 590 or 591).' },
        horizon_days: { type: Type.NUMBER, description: 'How many upcoming days to project (default 21).' },
      },
    },
  },
  {
    name: 'lookup_tok_skills',
    description:
      'Look up verified Tower of Knowledge (ToK) skills, exact unlock levels, rarities, best Immortals, and Soul Crystal costs from the local Fandom-verified database. Always call this before recommending ToK skills so you never suggest a skill above the account ToK level.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        max_level: {
          type: Type.NUMBER,
          description: 'Optional maximum ToK unlock level (e.g., 30 for ToK Lv 30).',
        },
        skill_name: {
          type: Type.STRING,
          description: 'Optional skill name filter (e.g., "Oaken Guard", "Fighting Master").',
        },
        category: {
          type: Type.STRING,
          description: 'Optional category filter: Passive, Triggered, Blessing, or Aura.',
        },
      },
    },
  },
  {
    name: 'lookup_immortal',
    description:
      'Look up verified Immortal or Dragon metadata (element, rarity, class/role, troop type, lore, skill, elemental affinity/weakness, optimal ToK/Artifact/Rune build, desired march partners, and exact acquisition pool/sources) from the local database.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: {
          type: Type.STRING,
          description: 'Immortal, Dragon, or element name (e.g., "Merlin", "Dido", "Himiko", "Glyndwr", "Water").',
        },
      },
      required: ['query'],
    },
  },
  {
    name: 'check_currency_carryover',
    description:
      'Check the Verified Event Currency Registry to see whether an event currency carries_over, expires, or is unverified. MUST be called whenever the user asks about event token/currency expiration or carryover.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        currency_name: {
          type: Type.STRING,
          description: 'Name of the event currency or token (e.g., "Eternal Grails", "Merit Coins", "Astral Sun Crests").',
        },
      },
      required: ['currency_name'],
    },
  },
  {
    name: 'search_ik_guides',
    description:
      'Search the local scraped IK Wiki & Fandom guide chunks for verified mechanics (e.g., Troop Tier Castle levels, Dragon skill unlock levels, Server Migration / Novice Space Portal, King of the Hill stages, Rally mechanics, Golden Path).',
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: {
          type: Type.STRING,
          description: 'Search keywords for Infinity Kingdom mechanics or events.',
        },
      },
      required: ['query'],
    },
  },
  {
    name: 'update_account_state',
    description:
      'Persist updates reported by the user (or extracted from a screenshot) to the specified account in SQLite (Castle, ToK, Forge, VIP, Gems, Grails, Soul Crystals, Philosopher Stones, Tokens of Light). Marks updated Castle level as confirmed.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        account_name: { type: Type.STRING, description: 'Account name (e.g. Oshawa, Antibody, Engine)' },
        castle_level: { type: Type.NUMBER },
        tok_level: { type: Type.NUMBER },
        forge_level: { type: Type.NUMBER },
        vip_level: { type: Type.NUMBER },
        march_power: { type: Type.NUMBER },
        gems: { type: Type.NUMBER },
        soul_crystals: { type: Type.NUMBER },
        philosopher_stones: { type: Type.NUMBER },
        eternal_grails: { type: Type.NUMBER },
        tokens_of_light: { type: Type.NUMBER },
        alliance_name: { type: Type.STRING },
        speedups_summary: { type: Type.STRING },
        notes: { type: Type.STRING },
        reason: { type: Type.STRING, description: 'Short audit summary of what changed.' },
      },
      required: ['account_name'],
    },
  },
  {
    name: 'update_march_immortal',
    description:
      'Persist updates to a specific Immortal on an account march (stars, level, affinity_level, radiance_level, immortal_class, equipment_summary, equipment_resonance, boost tier, specialization, artifact, or ToK skills) and mark it confirmed.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        account_name: { type: Type.STRING, description: 'Account name (e.g. Oshawa, Antibody, Engine)' },
        immortal_name: { type: Type.STRING, description: 'Immortal name, e.g. Merlin, Harald III, Dido' },
        stars: { type: Type.NUMBER },
        level: { type: Type.NUMBER },
        affinity_level: { type: Type.NUMBER },
        radiance_level: { type: Type.NUMBER },
        immortal_class: { type: Type.STRING },
        equipment_summary: { type: Type.STRING },
        equipment_resonance: { type: Type.STRING },
        boost_tier: { type: Type.STRING },
        specialization: { type: Type.STRING },
        artifact_name: { type: Type.STRING },
        artifact_tier: { type: Type.STRING },
        tok_skills: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: 'Complete list of equipped ToK passive skills (excluding default ultimate).',
        },
        march_slot: { type: Type.NUMBER },
        reason: { type: Type.STRING },
      },
      required: ['account_name', 'immortal_name'],
    },
  },
  {
    name: 'pin_march_plan',
    description:
      'Pin a future march swap or upgrade reminder under the specified account march card whenever the user discusses wanting to replace an Immortal, pivot a lineup, or save for a future build.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        account_name: { type: Type.STRING, description: 'Account name (e.g. Oshawa, Antibody, Engine)' },
        march_slot: { type: Type.NUMBER, description: 'March slot number (default 1).' },
        title: { type: Type.STRING, description: 'Short actionable headline, e.g. "Replace Yoshitsune with Dido at 3-4 stars"' },
        detail: { type: Type.STRING, description: 'Condition/trigger and transition notes.' },
      },
      required: ['account_name', 'title'],
    },
  },
  {
    name: 'confirm_history_items',
    description:
      'Mark unconfirmed_from_history entries on an account as confirmed once the user explicitly confirms them.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        account_name: { type: Type.STRING },
      },
      required: ['account_name'],
    },
  },
  {
    name: 'register_currency_rule',
    description:
      'Save a newly verified event currency carryover rule (carries_over or expires) when confirmed from an in-game (i) info tooltip screenshot or official source.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        currency_name: { type: Type.STRING },
        event_name: { type: Type.STRING },
        carryover_status: {
          type: Type.STRING,
          description: 'Must be "carries_over" or "expires".',
        },
        f2p_cap_notes: { type: Type.STRING },
        strategy_notes: { type: Type.STRING },
      },
      required: ['currency_name', 'event_name', 'carryover_status'],
    },
  },
  {
    name: 'evaluate_build_feasibility',
    description:
      'Deterministic code feasibility engine. ALWAYS call BEFORE recommending any Immortal unlock/pull, Shadow/Holy/Chaos transition, element pivot, or ₹550/₹2,250 pass purchase. Computes VIP/paywall blockers, 1-Chaos-at-a-time split penalties, Dragon Lv 5/15/25 bottlenecks, sunk-cost warnings, pass budget fit against user-only memories, ETA, and explicit unknowns.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        account_name: { type: Type.STRING, description: 'Active account name (e.g. Oshawa).' },
        candidate_immortals: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: 'List of Immortal names being evaluated.',
        },
        target_element: {
          type: Type.STRING,
          description: 'Optional target march element (e.g. Shadow, Holy, Water, Fire, Earth, Lightning, Wind).',
        },
        proposed_pass_tier: {
          type: Type.STRING,
          description: 'Optional pass tier to evaluate against budget memory: "none", "normal_550", or "advanced_2250".',
        },
      },
      required: ['account_name', 'candidate_immortals'],
    },
  },
  {
    name: 'search_ik_web',
    description:
      'Isolated live web search grounded via Google Search (gtarcade.com, ik-wiki.com, Reddit r/InfinityKingdom). Use ONLY when the user asks about current patch meta, Chaos best practices, forum consensus, or pass/event details not already verified locally. Returns extracted claims + source URLs + whale-context warnings.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: { type: Type.STRING, description: 'Specific Infinity Kingdom search query.' },
        focus: {
          type: Type.STRING,
          description: 'Optional focus: meta, chaos, events, pass_value, or general.',
        },
      },
      required: ['query'],
    },
  },
  {
    name: 'simulate_march_swap',
    description:
      'What-if lineup simulator: compares BEFORE vs AFTER when adding or removing Immortals on an existing march (element aura, Chaos +25% synergy, role/troop balance, active skill synergies, and feasibility blockers). ALWAYS call this when the user asks "what if I add X" or "what if I remove Y" from a march.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        account_name: { type: Type.STRING, description: 'Account name or ID (e.g. Oshawa).' },
        march_slot: { type: Type.NUMBER, description: 'March slot number (1, 2, 3, ...).' },
        add_immortals: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: 'Immortal names to add to the lineup.',
        },
        remove_immortals: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: 'Immortal names to remove from the lineup.',
        },
      },
      required: ['account_name'],
    },
  },
  {
    name: 'lookup_items_and_chronicles',
    description:
      'Query the full Infinity Kingdom structured database: special items (Ability Stones, Wish Cinders, Crimson Moonlight, Chaos Eyes, Valor Marks, Cold Coins, Legion Marks, Enchanted Stones, Forging Stones, etc.), Castle Skins & Decorations (with combat stats & images), Progression Systems (Lord Talents, Dragon Talents, Academy, Mythic Armor), Shops (Cold Coin, Valor Mark, Golden Path, Mysterium, Alliance, Arena), Norheim Chronicles chapters, and Event reward tiers (Solo, Alliance, Server, Shop, Cosmetic).',
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: {
          type: Type.STRING,
          description: 'Optional keyword (e.g. "Ability Stone", "Frostborne", "Abyssal Temple", "Castle Skin", "Dragon Talent", "Cold Coin", "Chronicles").',
        },
      },
    },
  },
];

export interface ToolActionRecord {
  tool: string;
  args: Record<string, unknown>;
  resultSummary: string;
  mutated: boolean;
}

export function executeIkTool(
  name: string,
  args: Record<string, unknown>
): { result: unknown; record: ToolActionRecord } {
  switch (name) {
    case 'query_immortal_roster': {
      const element = typeof args.element === 'string' ? args.element : undefined;
      const rarity = typeof args.rarity === 'string' ? args.rarity : undefined;
      const role = typeof args.role === 'string' ? args.role : undefined;
      const troop_type = typeof args.troop_type === 'string' ? args.troop_type : undefined;
      const query = typeof args.query === 'string' ? args.query : undefined;
      const includeBuilds = Boolean(args.include_builds);

      const matches = filterImmortals({ element, rarity, role, troop_type, query, limit: 50 });
      const dragons = element
        ? getDragonsKB().filter((d) => d.element.toLowerCase() === normalizeElementName(element).toLowerCase())
        : [];

      const compact = matches.map((i) => ({
        name: i.name,
        element: i.element,
        rarity: i.rarity,
        role: i.role,
        troop_type: i.troop_type,
        active_skill: i.active_skill_name || undefined,
        acquisition_source: i.acquisition_source,
        notes: i.notes,
        ...(includeBuilds
          ? {
              best_tok_skills: i.best_tok_skills,
              best_artifacts: i.best_artifacts,
              best_talent: i.best_talent,
              desired_partners: i.desired_partners,
            }
          : {}),
      }));

      const roleBreakdown = matches.reduce<Record<string, string[]>>((acc, m) => {
        (acc[m.role] ||= []).push(`${m.name} (${m.rarity}, ${m.troop_type})`);
        return acc;
      }, {});

      return {
        result: {
          count: compact.length,
          filter: { element: normalizeElementName(element) || 'All', rarity, role, troop_type, query },
          role_breakdown: roleBreakdown,
          immortals: compact,
          matching_dragons: dragons.map((d) => ({
            name: d.name,
            element: d.element,
            unlock_requirement: d.unlock_requirement,
            skills: d.skills,
          })),
        },
        record: {
          tool: name,
          args,
          resultSummary: `Verified ${compact.length} ${normalizeElementName(element) || 'matching'} Immortals`,
          mutated: false,
        },
      };
    }

    case 'analyze_march_composition': {
      const accountName = String(args.account_name || 'Oshawa');
      const acc = getAccountFullState(accountName);
      const inputNames = Array.isArray(args.immortals) ? args.immortals.map(String) : [];
      const targetElem = normalizeElementName(typeof args.target_element === 'string' ? args.target_element : undefined);
      const allKb = getAllImmortals();

      const resolved = inputNames.map((rawName) => {
        const clean = rawName.trim().toLowerCase();
        const found =
          allKb.find((i) => i.name.toLowerCase() === clean) ||
          allKb.find((i) => i.aliases.some((a) => a.toLowerCase() === clean)) ||
          allKb.find((i) => i.name.toLowerCase().includes(clean) || clean.includes(i.name.toLowerCase()));
        return { rawName, found: found || null };
      });

      const unknown = resolved.filter((r) => !r.found).map((r) => r.rawName);
      const foundHeroes = resolved.filter((r) => r.found).map((r) => r.found!);
      const elementCounts = foundHeroes.reduce<Record<string, number>>((accMap, h) => {
        accMap[h.element] = (accMap[h.element] || 0) + 1;
        return accMap;
      }, {});

      const mismatched = targetElem
        ? foundHeroes
            .filter((h) => h.element !== targetElem && h.element !== 'Chaos')
            .map((h) => `${h.name} is verified ${h.element} (NOT ${targetElem})`)
        : [];

      const roles = foundHeroes.map((h) => `${h.name}: ${h.role} / ${h.troop_type}`);
      const hasFrontline = foundHeroes.some((h) => h.troop_type === 'Shieldmen' || h.troop_type === 'Cavalry' || h.troop_type === 'Spearmen' || h.role === 'Defense');
      const tokCap = acc?.account.tok_level ?? 30;
      const unlockedTokNames = new Set(getTokSkills({ maxLevel: tokCap }).map((s) => s.name));

      const dragonName = typeof args.dragon_name === 'string' ? args.dragon_name : '';
      const dragon = dragonName
        ? getDragonsKB().find((d) => d.name.toLowerCase().includes(dragonName.toLowerCase())) || null
        : targetElem
        ? getDragonsKB().find((d) => d.element.toLowerCase() === targetElem.toLowerCase()) || null
        : null;

      return {
        result: {
          account: acc ? { name: acc.account.name, castle_level: acc.account.castle_level, tok_level: tokCap } : null,
          target_element: targetElem || null,
          verified_heroes: foundHeroes.map((h) => ({
            name: h.name,
            element: h.element,
            rarity: h.rarity,
            role: h.role,
            troop_type: h.troop_type,
            active_skill_name: h.active_skill_name,
            active_skill_desc: h.active_skill_desc,
            acquisition_source: h.acquisition_source,
            recommended_tok_unlocked: h.best_tok_skills.filter((s) => unlockedTokNames.has(s)),
            recommended_tok_locked_above_tok: h.best_tok_skills.filter((s) => !unlockedTokNames.has(s)),
          })),
          unknown_hero_names: unknown,
          element_counts: elementCounts,
          element_mismatch_errors: mismatched,
          aura_intact: mismatched.length === 0 && Object.keys(elementCounts).filter((e) => e !== 'Chaos').length <= 1,
          has_frontline: hasFrontline,
          role_coverage: roles,
          recommended_dragon: dragon ? { name: dragon.name, element: dragon.element, unlock_requirement: dragon.unlock_requirement } : null,
        },
        record: {
          tool: name,
          args,
          resultSummary:
            mismatched.length > 0 || unknown.length > 0
              ? `Flagged ${mismatched.length + unknown.length} roster errors (${mismatched.join('; ')})`
              : `Verified ${foundHeroes.length} heroes for ${targetElem || 'mixed'} march`,
          mutated: false,
        },
      };
    }

    case 'upsert_memory': {
      const accountName = String(args.account_name || 'Oshawa');
      const memKey = String(args.memory_key || args.summary || 'general_note');
      const rawCat = String(args.category || 'goal').toLowerCase();
      const validCats: MemoryCategory[] = ['goal', 'constraint', 'inventory', 'decision', 'correction', 'preference'];
      const category: MemoryCategory = validCats.includes(rawCat as MemoryCategory) ? (rawCat as MemoryCategory) : 'goal';
      const summary = String(args.summary || '').trim();
      if (!summary) {
        return {
          result: { ok: false, error: 'summary is required' },
          record: { tool: name, args, resultSummary: 'Rejected empty memory summary', mutated: false },
        };
      }
      const saved = upsertAccountMemory(accountName, {
        memory_key: memKey,
        category,
        summary,
        detail: typeof args.detail === 'string' ? args.detail : '',
        importance: typeof args.importance === 'number' ? args.importance : 7,
      });
      return {
        result: saved ? { ok: true, memory: saved } : { ok: false, error: `Account "${accountName}" not found` },
        record: {
          tool: name,
          args,
          resultSummary: saved ? `Memory saved: [${saved.category}] ${saved.summary}` : `Account ${accountName} not found`,
          mutated: Boolean(saved),
        },
      };
    }

    case 'resolve_memory': {
      const accountName = String(args.account_name || 'Oshawa');
      const target = String(args.memory_key_or_id || '');
      const rawStatus = String(args.status || 'completed').toLowerCase();
      const status: MemoryStatus =
        rawStatus === 'archived' || rawStatus === 'active' ? (rawStatus as MemoryStatus) : 'completed';
      const idOrKey = /^\d+$/.test(target) ? Number(target) : target;
      const updated = updateAccountMemoryStatus(accountName, idOrKey, status);
      return {
        result: updated ? { ok: true, memory: updated } : { ok: false, error: 'Memory not found' },
        record: {
          tool: name,
          args,
          resultSummary: updated ? `Marked memory "${updated.memory_key}" as ${status}` : 'Memory not found',
          mutated: Boolean(updated),
        },
      };
    }

    case 'get_account_state': {
      const target = String(args.account_name || 'all');
      if (target.toLowerCase() === 'all') {
        const all = getAllAccounts().map((a) => ({
          ...getAccountFullState(a.id),
          memories: listAccountMemories(a.id, { status: 'active', limit: 15 }),
        }));
        return {
          result: all,
          record: { tool: name, args, resultSummary: `Loaded state & memories for ${all.length} accounts`, mutated: false },
        };
      }
      const state = getAccountFullState(target);
      const memories = state ? listAccountMemories(state.account.id, { status: 'active', limit: 20 }) : [];
      return {
        result: state ? { ...state, memories } : { error: `Account "${target}" not found` },
        record: {
          tool: name,
          args,
          resultSummary: state
            ? `Loaded ${state.account.name} (${state.unconfirmed_count} unconfirmed, ${memories.length} memories)`
            : `Account ${target} not found`,
          mutated: false,
        },
      };
    }

    case 'lookup_tok_skills': {
      const skills = getTokSkills({
        maxLevel: typeof args.max_level === 'number' ? args.max_level : undefined,
        nameQuery: typeof args.skill_name === 'string' ? args.skill_name : undefined,
        category: typeof args.category === 'string' ? args.category : undefined,
      });
      return {
        result: { count: skills.length, skills },
        record: { tool: name, args, resultSummary: `Found ${skills.length} ToK skills`, mutated: false },
      };
    }

    case 'lookup_immortal': {
      const query = String(args.query || '').trim();
      const isElementQuery = ELEMENT_SET.has(query.toLowerCase());
      const immortals = isElementQuery ? filterImmortals({ element: query, limit: 50 }) : searchImmortals(query);
      const artifacts = searchArtifacts(query);
      const normElem = normalizeElementName(query).toLowerCase();
      const dragons = getDragonsKB().filter(
        (d) =>
          d.name.toLowerCase().includes(query.toLowerCase()) ||
          d.element.toLowerCase().includes(query.toLowerCase()) ||
          d.element.toLowerCase() === normElem
      );
      return {
        result: { immortals, related_artifacts: artifacts, matching_dragons: dragons },
        record: {
          tool: name,
          args,
          resultSummary: `Found ${immortals.length} Immortals, ${artifacts.length} artifacts, ${dragons.length} dragons`,
          mutated: false,
        },
      };
    }

    case 'check_currency_carryover': {
      const query = String(args.currency_name || '');
      const match = findCurrencyRule(query);
      if (match) {
        return {
          result: { found: true, rule: match },
          record: {
            tool: name,
            args,
            resultSummary: `${match.currency_name}: ${match.carryover_status}`,
            mutated: false,
          },
        };
      }
      const known = listCurrencies().map((c) => `${c.currency_name} (${c.carryover_status})`);
      return {
        result: {
          found: false,
          carryover_status: 'unverified',
          mandatory_instruction:
            'This currency is UNVERIFIED in the registry. You MUST explicitly tell the user it is unverified, MUST NOT guess whether it expires or carries over, and MUST ask for a screenshot of the in-game (i) info tooltip.',
          known_currencies_sample: known,
        },
        record: {
          tool: name,
          args,
          resultSummary: `"${query}" is UNVERIFIED — zero-hallucination guard triggered`,
          mutated: false,
        },
      };
    }

    case 'search_ik_guides': {
      const query = String(args.query || '');
      const chunks = searchGuides(query, 4);
      return {
        result: chunks.map((c) => ({
          title: c.title,
          category: c.category,
          source_url: c.source_url,
          excerpt: c.content.slice(0, 2600),
        })),
        record: { tool: name, args, resultSummary: `Retrieved ${chunks.length} verified guide chunks`, mutated: false },
      };
    }

    case 'update_account_state': {
      const accountName = String(args.account_name || '');
      const updates: Parameters<typeof updateAccountFields>[1] = {};
      const numKeys = [
        'castle_level',
        'tok_level',
        'forge_level',
        'vip_level',
        'march_power',
        'gems',
        'soul_crystals',
        'philosopher_stones',
        'eternal_grails',
        'tokens_of_light',
      ] as const;
      for (const k of numKeys) {
        if (typeof args[k] === 'number' && !Number.isNaN(args[k])) {
          updates[k] = args[k] as number;
        }
      }
      if (typeof args.castle_level === 'number') {
        updates.castle_confirmed = 'confirmed';
      }
      if (typeof args.alliance_name === 'string') updates.alliance_name = args.alliance_name;
      if (typeof args.speedups_summary === 'string') updates.speedups_summary = args.speedups_summary;
      if (typeof args.notes === 'string') updates.notes = args.notes;

      const updated = updateAccountFields(
        accountName,
        updates,
        typeof args.reason === 'string' ? args.reason : 'Updated via assistant tool'
      );
      return {
        result: updated ? { ok: true, account: updated } : { ok: false, error: `Account ${accountName} not found` },
        record: {
          tool: name,
          args,
          resultSummary: updated ? `Saved update to ${updated.name}` : `Failed: ${accountName} not found`,
          mutated: Boolean(updated),
        },
      };
    }

    case 'update_march_immortal': {
      const accountName = String(args.account_name || '');
      const immortalName = String(args.immortal_name || '');
      const updates: {
        stars?: number;
        level?: number;
        affinity_level?: number;
        radiance_level?: number;
        immortal_class?: string;
        equipment_summary?: string;
        equipment_resonance?: string;
        boost_tier?: string;
        specialization?: string;
        artifact_name?: string;
        artifact_tier?: string;
        tok_skills?: string[];
        confirmed_state?: ConfirmState;
        march_slot?: number;
      } = { confirmed_state: 'confirmed' };

      if (typeof args.stars === 'number') updates.stars = args.stars;
      if (typeof args.level === 'number') updates.level = args.level;
      if (typeof args.affinity_level === 'number') updates.affinity_level = args.affinity_level;
      if (typeof args.radiance_level === 'number') updates.radiance_level = args.radiance_level;
      if (typeof args.immortal_class === 'string') updates.immortal_class = args.immortal_class;
      if (typeof args.equipment_summary === 'string') updates.equipment_summary = args.equipment_summary;
      if (typeof args.equipment_resonance === 'string') updates.equipment_resonance = args.equipment_resonance;
      if (typeof args.boost_tier === 'string') updates.boost_tier = args.boost_tier;
      if (typeof args.specialization === 'string') updates.specialization = args.specialization;
      if (typeof args.artifact_name === 'string') updates.artifact_name = args.artifact_name;
      if (typeof args.artifact_tier === 'string') updates.artifact_tier = args.artifact_tier;
      if (Array.isArray(args.tok_skills)) updates.tok_skills = args.tok_skills.map(String);
      if (typeof args.march_slot === 'number') updates.march_slot = args.march_slot;

      const res = updateMarchImmortalState(
        accountName,
        immortalName,
        updates,
        typeof args.reason === 'string' ? args.reason : undefined
      );
      return {
        result: res,
        record: { tool: name, args, resultSummary: res.detail, mutated: res.updated },
      };
    }

    case 'pin_march_plan': {
      const accountName = String(args.account_name || '');
      const plan = pinMarchPlan(accountName, {
        march_slot: typeof args.march_slot === 'number' ? args.march_slot : 1,
        title: String(args.title || ''),
        detail: typeof args.detail === 'string' ? args.detail : '',
        source: 'assistant',
      });
      return {
        result: plan ? { ok: true, plan } : { ok: false, error: `Could not pin plan on ${accountName}` },
        record: {
          tool: name,
          args,
          resultSummary: plan ? `Pinned march plan: ${plan.title}` : `Failed to pin plan on ${accountName}`,
          mutated: Boolean(plan),
        },
      };
    }

    case 'confirm_history_items': {
      const accountName = String(args.account_name || '');
      const count = confirmAllHistoryForAccount(accountName);
      return {
        result: { confirmed_count: count },
        record: { tool: name, args, resultSummary: `Confirmed ${count} historical items on ${accountName}`, mutated: count > 0 },
      };
    }

    case 'register_currency_rule': {
      const status = String(args.carryover_status || 'unverified') as CarryoverStatus;
      if (status !== 'carries_over' && status !== 'expires') {
        return {
          result: { error: 'carryover_status must be carries_over or expires' },
          record: { tool: name, args, resultSummary: 'Rejected invalid carryover_status', mutated: false },
        };
      }
      const saved = upsertCurrencyRule({
        currency_name: String(args.currency_name),
        event_name: String(args.event_name),
        carryover_status: status,
        f2p_cap_notes: typeof args.f2p_cap_notes === 'string' ? args.f2p_cap_notes : '',
        strategy_notes: typeof args.strategy_notes === 'string' ? args.strategy_notes : '',
        verified_by_user: true,
      });
      return {
        result: { saved },
        record: { tool: name, args, resultSummary: `Registered ${saved.currency_name} as ${saved.carryover_status}`, mutated: true },
      };
    }

    case 'save_strategy_plan': {
      const accountName = String(args.account_name || 'Oshawa');
      const title = String(args.title || '').trim();
      if (!title) {
        return {
          result: { ok: false, error: 'title is required' },
          record: { tool: name, args, resultSummary: 'Rejected plan with empty title', mutated: false },
        };
      }
      const rawRes = Array.isArray(args.resources) ? (args.resources as PlanResourceItem[]) : [];
      const rawStages = Array.isArray(args.stages)
        ? (args.stages as Array<{
            phase?: string;
            day_window?: string;
            actions?: unknown[];
            chest_budget?: string;
            tip?: string;
          }>).map((st, idx) => ({
            id: `stage_${idx + 1}`,
            phase: String(st.phase || `Stage ${idx + 1}`),
            day_window: typeof st.day_window === 'string' ? st.day_window : '',
            actions: Array.isArray(st.actions) ? st.actions.map(String) : [],
            chest_budget: typeof st.chest_budget === 'string' ? st.chest_budget : '',
            tip: typeof st.tip === 'string' ? st.tip : '',
            completed: false,
          }))
        : [];
      const rawSummary = typeof args.summary === 'string' ? args.summary.trim() : '';
      const combinedPlanText = `${title} ${rawSummary} ${rawStages.map((s) => `${s.phase} ${s.actions.join(' ')}`).join(' ')}`.toLowerCase();
      const matchedHeroes = getAllImmortals()
        .filter((im) => im.name.length >= 4 && combinedPlanText.includes(im.name.toLowerCase()))
        .map((im) => im.name);

      const feasibilityWarnings: string[] = [];
      if (matchedHeroes.length > 0) {
        const accState = getAccountFullState(accountName);
        if (accState) {
          const clock = getServerClock(accState.account.server_number);
          const ageDays = clock ? computeLiveServerAgeSeconds(clock) / 86400 : null;
          const mems = listAccountMemories(accState.account.id, { status: 'active', limit: 40 });
          const report = evaluateBuildFeasibility({
            accountState: accState,
            immortalsKb: getAllImmortals(),
            memories: mems,
            serverAgeDays: ageDays,
            candidateNames: matchedHeroes,
          });
          if (report.chaos_rule_triggered) {
            feasibilityWarnings.push(
              'Chaos split-shard warning: plan references 2+ Chaos heroes; focus 1 Chaos hero at a time.'
            );
          }
          for (const asp of report.aspirational_set) {
            if (asp.spend_tier === 'vip_gated') {
              feasibilityWarnings.push(`${asp.name} is VIP-paywalled (${asp.blockers[0] || 'high VIP required'}).`);
            }
          }
        }
      }

      const finalSummary =
        feasibilityWarnings.length > 0
          ? `${rawSummary}${rawSummary ? ' ' : ''}[Feasibility Check: ${feasibilityWarnings.join(' ')}]`
          : rawSummary;

      const plan = upsertStrategyPlan(accountName, {
        plan_type: (typeof args.plan_type === 'string' ? args.plan_type : 'event') as PlanType,
        title,
        event_name: typeof args.event_name === 'string' ? args.event_name : '',
        target_date: typeof args.target_date === 'string' ? args.target_date : '',
        summary: finalSummary,
        resources: rawRes,
        stages: rawStages,
      });
      return {
        result: plan
          ? { ok: true, plan, feasibility_warnings: feasibilityWarnings }
          : { ok: false, error: `Account "${accountName}" not found` },
        record: {
          tool: name,
          args,
          resultSummary: plan ? `Saved Strategy Plan: ${plan.title} (${plan.stages.length} stages)` : `Account ${accountName} not found`,
          mutated: Boolean(plan),
        },
      };
    }

    case 'update_plan_stage': {
      const accountName = String(args.account_name || 'Oshawa');
      const targetPlan = String(args.plan_title_or_id || '').trim();
      const stageTarget = String(args.stage_id_or_phase || '').trim();
      const completed = Boolean(args.completed);
      const plans = listStrategyPlans(accountName, 'all');
      const matched = /^\d+$/.test(targetPlan)
        ? plans.find((p) => p.id === Number(targetPlan))
        : plans.find((p) => p.title.toLowerCase().includes(targetPlan.toLowerCase()));
      if (!matched) {
        return {
          result: { ok: false, error: 'Plan not found' },
          record: { tool: name, args, resultSummary: `Plan "${targetPlan}" not found`, mutated: false },
        };
      }
      const updated = toggleStrategyPlanStage(matched.id, stageTarget, completed);
      return {
        result: updated ? { ok: true, plan: updated } : { ok: false, error: 'Stage update failed' },
        record: {
          tool: name,
          args,
          resultSummary: updated ? `Marked "${stageTarget}" ${completed ? 'done' : 'pending'} on ${updated.title}` : 'Stage not found',
          mutated: Boolean(updated),
        },
      };
    }

    case 'get_server_schedule': {
      const serverNum = typeof args.server_number === 'number' ? args.server_number : 590;
      const horizon = typeof args.horizon_days === 'number' ? args.horizon_days : 21;
      const clock = getServerClock(serverNum) || listServerClocks()[0];
      if (!clock) {
        return {
          result: { error: `No server clock configured for #${serverNum}` },
          record: { tool: name, args, resultSummary: `Server #${serverNum} clock not set`, mutated: false },
        };
      }
      const upcoming = getNextEventOccurrences(clock, horizon);
      const elapsedSec = Math.floor((Date.now() - (Date.parse(clock.anchor_utc) || Date.now())) / 1000);
      const liveAgeSec = Math.max(0, clock.server_age_seconds + elapsedSec);
      return {
        result: {
          server_number: clock.server_number,
          live_server_age: formatServerAge(liveAgeSec),
          server_day: Math.floor(liveAgeSec / 86400) + 1,
          season_label: clock.season_label,
          upcoming_events: upcoming.map((u) => ({
            event: u.rule.name,
            category: u.rule.category,
            start_utc: u.startDateIso,
            end_utc: u.endDateIso,
            days_until: u.daysUntil,
            active_now: u.isActiveNow,
            server_day_start: u.serverDayStart,
            f2p_priority: u.rule.f2pPriority,
            tip: u.rule.f2pTip,
            stages: u.rule.stages || undefined,
          })),
        },
        record: {
          tool: name,
          args,
          resultSummary: `Loaded #${clock.server_number} (${formatServerAge(liveAgeSec)}) & ${upcoming.length} upcoming events`,
          mutated: false,
        },
      };
    }

    case 'evaluate_build_feasibility': {
      const accountName = String(args.account_name || 'Oshawa');
      const accState = getAccountFullState(accountName);
      if (!accState) {
        return {
          result: { error: `Account "${accountName}" not found` },
          record: { tool: name, args, resultSummary: `Account ${accountName} not found`, mutated: false },
        };
      }
      const candidates = Array.isArray(args.candidate_immortals)
        ? args.candidate_immortals.map(String).filter(Boolean)
        : [];
      const targetElem =
        typeof args.target_element === 'string' && args.target_element.trim()
          ? normalizeElementName(args.target_element)
          : undefined;
      const passTier =
        args.proposed_pass_tier === 'normal_550' || args.proposed_pass_tier === 'advanced_2250'
          ? args.proposed_pass_tier
          : 'none';

      const clock = getServerClock(accState.account.server_number);
      const serverAgeDays = clock ? computeLiveServerAgeSeconds(clock) / 86400 : null;
      const memories = listAccountMemories(accState.account.id, { status: 'active', limit: 50 });

      const report = evaluateBuildFeasibility({
        accountState: accState,
        immortalsKb: getAllImmortals(),
        memories,
        serverAgeDays,
        candidateNames: candidates,
        targetElement: targetElem,
        proposedPassTier: passTier,
      });

      return {
        result: report,
        record: {
          tool: name,
          args,
          resultSummary: `Feasibility: ${report.feasible_set.length} feasible, ${report.aspirational_set.length} aspirational/blocked, ${report.global_blockers.length} blockers`,
          mutated: false,
        },
      };
    }

    case 'simulate_march_swap': {
      const accountName = String(args.account_name || 'Oshawa');
      const accState = getAccountFullState(accountName);
      if (!accState) {
        return {
          result: { error: `Account "${accountName}" not found` },
          record: { tool: name, args, resultSummary: `Account ${accountName} not found`, mutated: false },
        };
      }
      const marchSlot = typeof args.march_slot === 'number' ? args.march_slot : 1;
      const march = accState.marches.find((m) => m.slot_number === marchSlot) || accState.marches[0];
      if (!march) {
        return {
          result: { error: `No marches found for ${accountName}` },
          record: { tool: name, args, resultSummary: 'No marches found', mutated: false },
        };
      }

      const removeSet = new Set(
        (Array.isArray(args.remove_immortals) ? args.remove_immortals : []).map((s) =>
          String(s).trim().toLowerCase()
        )
      );
      const addList = (Array.isArray(args.add_immortals) ? args.add_immortals : [])
        .map((s) => String(s).trim())
        .filter(Boolean);

      const allImms = getAllImmortals();
      const resolveKb = (nm: string) =>
        allImms.find(
          (i) =>
            i.name.toLowerCase() === nm.toLowerCase() ||
            i.aliases.some((a) => a.toLowerCase() === nm.toLowerCase())
        );

      const beforeNames = march.immortals.map((i) => i.immortal_name);
      const afterNames = beforeNames.filter((n) => !removeSet.has(n.toLowerCase()));
      for (const a of addList) {
        const kbHit = resolveKb(a);
        const canonical = kbHit ? kbHit.name : a;
        if (!afterNames.some((n) => n.toLowerCase() === canonical.toLowerCase())) {
          afterNames.push(canonical);
        }
      }

      const summarizeLineup = (names: string[]) => {
        const resolved = names.map((n) => ({ name: n, kb: resolveKb(n) }));
        const elements: Record<string, number> = {};
        const roles: Record<string, number> = {};
        const skills: Array<{ name: string; element: string; role: string; active_skill_name: string; active_skill_desc: string }> = [];
        for (const r of resolved) {
          const el = r.kb?.element || 'Unknown';
          const rl = r.kb?.role || 'Unknown';
          elements[el] = (elements[el] || 0) + 1;
          roles[rl] = (roles[rl] || 0) + 1;
          skills.push({
            name: r.kb?.name || r.name,
            element: el,
            role: rl,
            active_skill_name: r.kb?.active_skill_name || '',
            active_skill_desc: r.kb?.active_skill_desc || '',
          });
        }
        const chaosCount = elements['Chaos'] || 0;
        const nonChaosElems = Object.entries(elements).filter(([k]) => k !== 'Chaos' && k !== 'Unknown');
        const primaryElemCount = nonChaosElems.length > 0 ? Math.max(...nonChaosElems.map(([, v]) => v)) : 0;
        const effectiveAuraCount = primaryElemCount + chaosCount;
        const auraIntact = resolved.length === 4 && effectiveAuraCount >= 4;
        return { count: resolved.length, elements, roles, auraIntact, chaosCount, skills };
      };

      const before = summarizeLineup(beforeNames);
      const after = summarizeLineup(afterNames);

      const clock = getServerClock(accState.account.server_number);
      const serverAgeDays = clock ? computeLiveServerAgeSeconds(clock) / 86400 : null;
      const memories = listAccountMemories(accState.account.id, { status: 'active', limit: 50 });
      const addedFeasibility =
        addList.length > 0
          ? evaluateBuildFeasibility({
              accountState: accState,
              immortalsKb: allImms,
              memories,
              serverAgeDays,
              candidateNames: addList,
              targetElement: march.element,
            })
          : null;

      return {
        result: {
          march: { slot_number: march.slot_number, name: march.name, element: march.element, dragon: `${march.dragon_name} Lv${march.dragon_level}` },
          before,
          after,
          delta: {
            removed: [...removeSet],
            added: addList,
            slot_count_ok: after.count <= 4,
            aura_note: after.auraIntact
              ? 'Full 4-unit elemental aura intact (Chaos heroes count toward aura).'
              : after.count < 4
              ? `Lineup has ${after.count}/4 Immortals.`
              : 'WARNING: Mixed non-Chaos elements break the 4-Immortal elemental aura!',
          },
          added_feasibility: addedFeasibility,
        },
        record: {
          tool: name,
          args,
          resultSummary: `Simulated March #${march.slot_number}: ${beforeNames.join(', ')} -> ${afterNames.join(', ')}`,
          mutated: false,
        },
      };
    }

    case 'lookup_items_and_chronicles': {
      const q = String(args.query || '').trim().toLowerCase();
      const items = listItemsKB(q);
      const cosmetics = listCosmeticsKB(q);
      const systems = listSystemsKB().filter(
        (s) =>
          !q ||
          s.name.toLowerCase().includes(q) ||
          s.category.toLowerCase().includes(q) ||
          s.mechanics.toLowerCase().includes(q)
      );
      const shops = listShopsKB().filter(
        (sh) =>
          !q ||
          sh.name.toLowerCase().includes(q) ||
          sh.currency.toLowerCase().includes(q) ||
          sh.priority_buys.some((p) => p.toLowerCase().includes(q))
      );
      const chronicles = listChroniclesKB().filter(
        (c) =>
          !q ||
          c.name.toLowerCase().includes(q) ||
          c.objectives.toLowerCase().includes(q) ||
          c.unlocks.some((u) => u.toLowerCase().includes(q))
      );
      const events = getEventsCatalog().filter(
        (e) =>
          !q ||
          e.name.toLowerCase().includes(q) ||
          e.category.toLowerCase().includes(q) ||
          (e.solo_rewards || '').toLowerCase().includes(q) ||
          (e.alliance_rewards || '').toLowerCase().includes(q) ||
          (e.server_rewards || '').toLowerCase().includes(q) ||
          (e.cosmetic_rewards || '').toLowerCase().includes(q)
      );
      return {
        result: { items, cosmetics, systems, shops, chronicles, events },
        record: {
          tool: name,
          args,
          resultSummary: `DB lookup (${q || 'all'}): ${items.length} items, ${cosmetics.length} skins/decor, ${systems.length} systems, ${shops.length} shops, ${events.length} events`,
          mutated: false,
        },
      };
    }

    default:
      return {
        result: { error: `Unknown tool ${name}` },
        record: { tool: name, args, resultSummary: `Unknown tool ${name}`, mutated: false },
      };
  }
}
