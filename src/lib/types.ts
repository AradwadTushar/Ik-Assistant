export type ConfirmState = 'confirmed' | 'unconfirmed_from_history';

export type AccountRole =
  | 'Main'
  | 'Event Partner'
  | 'Loot Farm'
  | 'Gathering / Production'
  | 'KvK / SvS Alt'
  | string;

export type CarryoverStatus = 'carries_over' | 'expires' | 'unverified';

export interface Account {
  id: number;
  name: string;
  role: AccountRole;
  server_number: number;
  linked_to: string | null;
  alliance_name: string | null;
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
  speedups_summary: string;
  notes: string;
  updated_at: string;
}

export interface MarchImmortal {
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
  tok_skills: string[];
  confirmed_state: ConfirmState;
  portrait_path?: string | null;
  sprite_path?: string | null;
  element?: string | null;
  role?: string | null;
  troop_type?: string | null;
}

export interface MarchPlan {
  id: number;
  account_id: number;
  march_id: number;
  title: string;
  detail: string;
  source: 'user' | 'assistant';
  completed: boolean;
  created_at: string;
}

export interface March {
  id: number;
  account_id: number;
  slot_number: number;
  name: string;
  element: string;
  power: number;
  troop_capacity: number;
  dragon_name: string;
  dragon_level: number;
  dragon_skills: string[];
  purpose: string;
  confirmed_state: ConfirmState;
  immortals: MarchImmortal[];
  pinned_plans: MarchPlan[];
}

export interface AccountFullState {
  account: Account;
  marches: March[];
  unconfirmed_count: number;
}

export interface ImmortalKB {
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
  attributes: Record<string, number>;
  beats_element: string;
  weak_against_element: string;
  best_tok_skills: string[];
  best_artifacts: string[];
  best_runes: string;
  best_talent: string;
  desired_partners: string[];
  aliases: string[];
  notes: string;
}

export interface TokSkillKB {
  id: number;
  name: string;
  rarity: string;
  category: string;
  unlock_level: number;
  unlock_cost: number;
  max_cost_lv8: number;
  description: string;
  best_for: string[];
  icon_path?: string | null;
}

export interface ArtifactKB {
  id: number;
  name: string;
  immortal_name: string | null;
  class_role: string;
  is_exclusive: boolean;
  effect: string;
  materials_required: string;
  icon_path?: string | null;
}

export interface DragonSkillInfo {
  level: number;
  name: string;
  role: string;
}

export interface DragonKB {
  id: number;
  name: string;
  element: string;
  icon_path: string | null;
  unlock_requirement: string;
  crystal_source: string;
  skills: DragonSkillInfo[];
  notes: string;
}

export interface EventCatalogItem {
  id: number;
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
}

export interface ItemKB {
  id: number;
  name: string;
  category: string;
  carryover_status: CarryoverStatus;
  source_events: string[];
  usage: string;
  notes: string;
  icon_path?: string | null;
}

export interface CosmeticKB {
  id: number;
  name: string;
  category: string;
  gives_combat_stats: boolean;
  stats_summary: string;
  source: string;
  notes: string;
  image_path?: string | null;
}

export interface SystemKB {
  id: number;
  name: string;
  unlock_requirement: string;
  category: string;
  mechanics: string;
  f2p_tip: string;
}

export interface ShopKB {
  id: number;
  name: string;
  currency: string;
  priority_buys: string[];
  skip_or_trap: string;
}

export interface ChronicleChapterKB {
  id: number;
  chapter: number;
  name: string;
  unlock_scope: string;
  objectives: string;
  unlocks: string[];
  rewards: string;
}

export interface EventCurrencyRule {
  id: number;
  currency_name: string;
  event_name: string;
  carryover_status: CarryoverStatus;
  f2p_cap_notes: string;
  strategy_notes: string;
  source_url: string;
  verified_by_user: boolean;
  updated_at: string;
  icon_path?: string | null;
}

export interface GuideChunk {
  id: number;
  slug: string;
  title: string;
  category: string;
  source_url: string;
  content: string;
}

export interface ChatMessage {
  id: number;
  account_id: number;
  session_id?: number | null;
  role: 'user' | 'assistant';
  content: string;
  image_data_url: string | null;
  tool_actions_json: string | null;
  created_at: string;
}

export interface StateAuditEntry {
  id: number;
  account_id: number;
  action_type: string;
  summary: string;
  payload_json: string;
  created_at: string;
}

export type MemoryCategory =
  | 'goal'
  | 'constraint'
  | 'inventory'
  | 'decision'
  | 'correction'
  | 'preference';

export type MemoryStatus = 'active' | 'completed' | 'archived';

export type MemorySource = 'user' | 'model';

export interface AccountMemory {
  id: number;
  account_id: number;
  memory_key: string;
  category: MemoryCategory;
  summary: string;
  detail: string;
  importance: number;
  status: MemoryStatus;
  source: MemorySource;
  reinforcement_count: number;
  has_embedding?: boolean;
  last_referenced_at: string;
  created_at: string;
  updated_at: string;
}

export interface ConversationSummary {
  id: number;
  account_id: number;
  start_msg_id: number;
  end_msg_id: number;
  summary_text: string;
  key_decisions: string[];
  created_at: string;
}

export interface ChatStreamEvent {
  type: 'status' | 'tool_start' | 'tool_done' | 'memory_saved' | 'plan_saved' | 'final' | 'error';
  label?: string;
  tool?: string;
  resultSummary?: string;
  mutated?: boolean;
  payload?: unknown;
}

export interface ChatSession {
  id: number;
  account_id: number;
  title: string;
  message_count?: number;
  created_at: string;
  updated_at: string;
}

export interface PlanResourceItem {
  label: string;
  have: string;
  target?: string;
}

export interface PlanStageItem {
  id: string;
  phase: string;
  day_window?: string;
  actions: string[];
  chest_budget?: string;
  tip?: string;
  completed: boolean;
}

export type PlanType = 'koth' | 'event' | 'march_build' | 'migration' | 'custom';
export type PlanStatus = 'active' | 'completed' | 'archived';

export interface StrategyPlan {
  id: number;
  account_id: number;
  plan_type: PlanType;
  title: string;
  event_name: string;
  target_date: string;
  summary: string;
  resources: PlanResourceItem[];
  stages: PlanStageItem[];
  status: PlanStatus;
  created_at: string;
  updated_at: string;
}

export interface ServerClock {
  id: number;
  server_number: number;
  server_age_seconds: number;
  anchor_utc: string;
  season_label: string;
  notes: string;
  updated_at: string;
}
