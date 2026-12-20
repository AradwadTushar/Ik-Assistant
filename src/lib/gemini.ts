import {
  getAccountFullState,
  getAllAccounts,
  getAllImmortals,
  getChatHistory,
  getDragonsKB,
  getRecentConversationSummaries,
  getRelevantMemoriesForPrompt,
  getServerClock,
  getTokSkills,
  filterImmortals,
  listCurrencies,
  listStrategyPlans,
  normalizeElementName,
  searchGuides,
} from './db';
import { computeLiveServerAgeSeconds, formatServerAge } from './events-schedule';
import { backfillMemoryEmbedding, embedText } from './memory';
import {
  classifyQueryIntent,
  getElementCounters,
  getMarchArchetypes,
  searchGuideChunks,
} from './rag';
import { ensureSeeded } from './seed';
import { executeIkTool, ikToolDeclarations, type ToolActionRecord } from './tools';
import type { ChatStreamEvent, StrategyPlan } from './types';

export interface AskAssistantInput {
  accountNameOrId: string | number;
  userMessage: string;
  sessionId?: number | null;
  imageBase64?: string;
  imageMimeType?: string;
  temperature?: number;
  model?: string;
  includeHistory?: boolean;
  onProgress?: (event: ChatStreamEvent) => void;
}

export interface AskAssistantResult {
  reply: string;
  model: string;
  temperature: number;
  toolActions: ToolActionRecord[];
  mutatedAccount: boolean;
  mentionedImmortals: string[];
  savedPlans: StrategyPlan[];
}

interface RawPart {
  text?: string;
  inlineData?: { data: string; mimeType: string };
  functionCall?: { id?: string; name: string; args?: Record<string, unknown> };
  functionResponse?: { id?: string; name: string; response: { output: unknown } };
  thoughtSignature?: string;
  [key: string]: unknown;
}

interface RawContent {
  role: 'user' | 'model';
  parts: RawPart[];
}

interface GeminiRestResponse {
  candidates?: Array<{
    content?: RawContent;
    groundingMetadata?: {
      groundingChunks?: Array<{ web?: { uri?: string; title?: string } }>;
    };
  }>;
  error?: { code?: number; message?: string };
}

async function executeIkWebSearch(
  query: string,
  focus: string,
  apiKey: string
): Promise<{ result: unknown; record: ToolActionRecord }> {
  const searchPrompt = `Search Infinity Kingdom sources (preferring gtarcade.com, ik-wiki.com, and reddit.com/r/InfinityKingdom) for: "${query}" (focus: ${focus}).
Return concise factual bullet claims with dates/patches if stated, and explicitly note whether each claim assumes late-game / VIP 12+ / whale spending vs F2P/low-spend.`;

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.6-flash:generateContent?key=${apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: searchPrompt }] }],
          tools: [{ google_search: {} }],
          generationConfig: { temperature: 0.1 },
        }),
        signal: AbortSignal.timeout(14000),
      }
    );
    const json = (await res.json()) as GeminiRestResponse;
    if (!res.ok || json.error) {
      throw new Error(json.error?.message || `HTTP ${res.status}`);
    }
    const candidate = json.candidates?.[0];
    const summaryText = (candidate?.content?.parts || [])
      .filter((p) => typeof p.text === 'string')
      .map((p) => p.text)
      .join('\n')
      .trim();

    const sources = (candidate?.groundingMetadata?.groundingChunks || [])
      .map((c) => c.web)
      .filter((w): w is { uri?: string; title?: string } => Boolean(w?.uri))
      .slice(0, 6)
      .map((w) => ({ title: w.title || w.uri, url: w.uri }));

    const whaleContextDetected = /vip\s*1[0-5]|whale|500\+\s*day|conquest|maxed chaos|3-4 chaos/i.test(summaryText);

    return {
      result: {
        query,
        focus,
        findings: summaryText || 'No clear grounded findings returned.',
        sources,
        whale_context_warning: whaleContextDetected
          ? 'Findings mention late-game/whale assumptions; validate against evaluate_build_feasibility before recommending.'
          : null,
      },
      record: {
        tool: 'search_ik_web',
        args: { query, focus },
        resultSummary: `Web search: ${sources.length} cited source(s)`,
        mutated: false,
      },
    };
  } catch (err) {
    return {
      result: {
        query,
        error: err instanceof Error ? err.message : 'Web search failed',
        findings: 'Live web search unavailable; rely strictly on verified local KB and evaluate_build_feasibility.',
        sources: [],
      },
      record: {
        tool: 'search_ik_web',
        args: { query, focus },
        resultSummary: 'Web search failed/timed out (using local KB)',
        mutated: false,
      },
    };
  }
}

function buildGroundedContext(
  activeAccountIdOrName: string | number,
  userMessage: string,
  queryEmbedding?: number[] | null
): string {
  const allAccounts = getAllAccounts();
  const activeState =
    getAccountFullState(activeAccountIdOrName) || getAccountFullState(allAccounts[0].id);
  if (!activeState) return '';

  const crossSummary = allAccounts
    .map((a) => {
      const full = getAccountFullState(a.id);
      const primaryMarch = full?.marches[0];
      const immSummary = primaryMarch?.immortals
        .map((i) => `${i.immortal_name} (${i.stars}★, ${i.confirmed_state})`)
        .join(', ');
      return `- ${a.name} | ${a.role} | #${a.server_number} | Castle Lv ${a.castle_level} (${a.castle_confirmed}) | ToK Lv ${a.tok_level} | Forge Lv ${a.forge_level} | Gems: ${a.gems.toLocaleString()} | Grails: ${a.eternal_grails} | TokensOfLight: ${a.tokens_of_light} | Primary: ${primaryMarch ? `${primaryMarch.name} [${primaryMarch.element}] ${primaryMarch.power.toLocaleString()} pwr (${immSummary || 'no combat'})` : 'None'}`;
    })
    .join('\n');

  const compactActiveMarches = activeState.marches
    .map((m) => {
      const heroes = m.immortals
        .map(
          (im) =>
            `  * ${im.position}: ${im.immortal_name} (${im.element || '?'} ${im.role || ''}, ${im.stars}★ Lv${im.level}, ${im.boost_tier}, Artifact: ${im.artifact_name || 'None'} [${im.artifact_tier || '-'}], ToK: [${im.tok_skills.join(', ')}], ${im.confirmed_state})`
        )
        .join('\n');
      const plans = m.pinned_plans
        .filter((p) => !p.completed)
        .map((p) => `  - [PIN] ${p.title}${p.detail ? `: ${p.detail}` : ''}`)
        .join('\n');
      return `March #${m.slot_number}: ${m.name} [${m.element}] | Dragon: ${m.dragon_name} Lv${m.dragon_level} | Pwr: ${m.power.toLocaleString()} | ${m.confirmed_state}\n${heroes}${plans ? `\n${plans}` : ''}`;
    })
    .join('\n');

  const memories = getRelevantMemoriesForPrompt(activeState.account.id, userMessage, queryEmbedding, 12);
  const memoryLines =
    memories.length > 0
      ? memories
          .map(
            (m) =>
              `- [${m.category.toUpperCase()} | imp:${m.importance} | key:${m.memory_key}] ${m.summary}${m.detail ? ` (${m.detail})` : ''}`
          )
          .join('\n')
      : '- No durable memories saved yet.';

  const episodicSummaries = getRecentConversationSummaries(activeState.account.id, 3);
  const summaryLines =
    episodicSummaries.length > 0
      ? episodicSummaries
          .map(
            (s) =>
              `- (msgs #${s.start_msg_id}-${s.end_msg_id}) ${s.summary_text}${s.key_decisions.length ? ` Decisions: ${s.key_decisions.join('; ')}` : ''}`
          )
          .join('\n')
      : '';

  const { intents, targetElement } = classifyQueryIntent(userMessage);
  const needCurrencies = intents.has('currency') || intents.has('event');
  const needDragons = intents.has('dragon') || intents.has('march');
  const needTok = intents.has('tok') || intents.has('march') || intents.has('general');
  const needArchetypes = intents.has('march');

  const currencies = needCurrencies
    ? listCurrencies()
        .map(
          (c) =>
            `- ${c.currency_name} [${c.event_name}]: ${c.carryover_status.toUpperCase()} | F2P Cap: ${c.f2p_cap_notes}`
        )
        .join('\n')
    : 'Call check_currency_carryover if any event currency is mentioned.';

  const allTok = getTokSkills();
  const tokAtAccountLevel = needTok
    ? allTok
        .filter((s) => s.unlock_level <= activeState.account.tok_level)
        .map((s) => `${s.name} (Lv ${s.unlock_level}, ${s.rarity}, ${s.category})`)
        .join('; ')
    : 'Call lookup_tok_skills if ToK skills are needed.';
  const tokAboveAccountLevel = needTok
    ? allTok
        .filter((s) => s.unlock_level > activeState.account.tok_level)
        .map((s) => `${s.name} (Lv ${s.unlock_level}, ${s.rarity})`)
        .join('; ')
    : '';

  const topicList = Array.from(intents).map((i) =>
    i === 'tok' ? 'tok_skills' : i === 'march' ? 'march_builds' : i === 'event' || i === 'currency' ? 'events' : i === 'building' ? 'buildings' : i === 'dragon' ? 'dragons' : i === 'migration' ? 'migration' : 'general'
  );
  const chunkHits = searchGuideChunks(userMessage, { topics: topicList, element: targetElement, limit: 4 });
  const ragGuides =
    chunkHits.length > 0
      ? chunkHits.map((g) => `### ${g.title} [${g.topic}]\n${g.content}`).join('\n\n')
      : searchGuides(userMessage, 2)
          .map((g) => `### ${g.title} (${g.source_url})\n${g.content.slice(0, 950)}`)
          .join('\n\n');

  const dragonsOverview = needDragons
    ? getDragonsKB()
        .map(
          (d) =>
            `- ${d.name} (${d.element}): ${d.unlock_requirement}. Skills: ${d.skills.map((s) => `Lv ${s.level} ${s.name}`).join(', ')}.`
        )
        .join('\n')
    : '';

  const counters = needArchetypes ? getElementCounters() : null;
  const archetypesText = needArchetypes
    ? getMarchArchetypes(targetElement)
        .map((a) => `- ${a.name} [${a.element} | ${a.tier}]: ${a.lineup.join(', ')} (${a.dragon}) | Core ToK: ${a.core_tok_skills.join(', ')} | Strengths: ${a.strengths} | Weaknesses: ${a.weaknesses}`)
        .join('\n')
    : '';

  const serverClock = getServerClock(activeState.account.server_number);
  const liveClockStr = serverClock
    ? `Server #${serverClock.server_number} Live Age: ${formatServerAge(computeLiveServerAgeSeconds(serverClock))} (${serverClock.season_label})`
    : `Server #${activeState.account.server_number} (clock not calibrated yet)`;

  const activePlans = listStrategyPlans(activeState.account.id, 'active');
  const plansSummary =
    activePlans.length > 0
      ? activePlans
          .slice(0, 5)
          .map(
            (p) =>
              `- [Plan #${p.id}] ${p.title} (${p.event_name || p.plan_type}${p.target_date ? ` @ ${p.target_date}` : ''}): ${p.stages.filter((s) => s.completed).length}/${p.stages.length} stages done`
          )
          .join('\n')
      : '- No active structured event plans yet.';

  return `
=== CROSS-ACCOUNT OVERVIEW ===
${crossSummary}

=== ACTIVE ACCOUNT (${activeState.account.name} #${activeState.account.server_number}) ===
${liveClockStr}
Castle Lv ${activeState.account.castle_level} (${activeState.account.castle_confirmed}) | ToK Lv ${activeState.account.tok_level} | Forge Lv ${activeState.account.forge_level} | VIP ${activeState.account.vip_level}
Resources: Gems ${activeState.account.gems.toLocaleString()} | Soul Crystals ${activeState.account.soul_crystals.toLocaleString()} | Philo Stones ${activeState.account.philosopher_stones} | Grails ${activeState.account.eternal_grails} | Tokens of Light ${activeState.account.tokens_of_light}
Notes: ${activeState.account.notes}
${compactActiveMarches}

=== ACTIVE STRATEGY PLANS ===
${plansSummary}

=== LONG-TERM ACCOUNT MEMORY (Active Goals, Constraints & Corrections) ===
${memoryLines}
${summaryLines ? `\n=== PRIOR EPISODIC CONVERSATION SUMMARIES ===\n${summaryLines}\n` : ''}
${needCurrencies ? `=== VERIFIED EVENT CURRENCY REGISTRY ===\n${currencies}\n\n` : ''}${needDragons ? `=== VERIFIED DRAGONS OVERVIEW (Skills unlock at Lv 5, 15, 25; Alliance Help applies to Dragon upgrades) ===\n${dragonsOverview}\n\n` : ''}${counters ? `=== VERIFIED ELEMENT COUNTERS & AURA RULES ===\nCycle: ${counters.cycle}\n${counters.special.join(' ')}\n${counters.aura_rules.join(' ')}\n\n=== PROVEN MARCH ARCHETYPES ===\n${archetypesText}\n\n` : ''}${needTok ? `=== VERIFIED ToK SKILLS UNLOCKED AT ToK LV ${activeState.account.tok_level} ===\n${tokAtAccountLevel}\n\n=== VERIFIED HIGHER ToK SKILLS (LOCKED ABOVE ToK LV ${activeState.account.tok_level}) ===\n${tokAboveAccountLevel}\n\n` : ''}=== RELEVANT VERIFIED WIKI & MECHANICS CHUNKS (HYBRID RAG) ===
${ragGuides}
`.trim();
}

const SYSTEM_INSTRUCTION = `You are the **Norheim Chronicle Strategist**, a zero-hallucination Infinity Kingdom F2P progression assistant tracking all of the user's accounts (Oshawa on #590 Main, Antibody on #590 Event Partner, Engine on #591 Loot Farm capped <= Castle 8, plus any user-added accounts).

### NON-NEGOTIABLE ZERO-HALLUCINATION RULES
1. **Immortal Roster & March Grounding Rule (CRITICAL):**
   - NEVER guess an Immortal's element, rarity, role, or troop type from general memory!
   - Whenever the user asks about building a march (e.g., Shadow march, Earth march, Fire team, Wind team), choosing from an Elemental/Shadow/Light selection chest, or comparing heroes:
     1) **FIRST call \`query_immortal_roster\`** with exact \`element\` filter (e.g., \`element: "Shadow"\`) to retrieve the verified roster.
     2) **THEN call \`analyze_march_composition\`** with your candidate 4-hero lineup + \`target_element\` to verify zero element mismatches, intact 4-element aura, role balance, and ToK level compatibility BEFORE replying!
   - Never suggest a non-target element Immortal inside a mono-element march unless the user explicitly asks for a Chaos flex or hybrid build.

2. **Interactive Plans, Schedule & Persistent Memory (CRITICAL):**
   - When the user asks to **create, adjust, or discuss ANY multi-step plan** (e.g., long-term March Build / Shadow or Holy roadmap, Castle/ToK progression milestone, Migration prep, or any upcoming Event such as King of the Hill, Wisdom Well, Stellar Compass, Deepsea Venture, etc.):
     1) Call \`query_immortal_roster\` / \`analyze_march_composition\` if the plan involves Immortals, OR \`get_server_schedule\` if dates/event cycles are relevant.
     2) Call **\`save_strategy_plan\`** using the appropriate \`plan_type\` (\`march_build\`, \`event\`, \`koth\`, \`migration\`, or \`custom\`) to persist clean milestone/stage checklists + resource allocations! An interactive Plan Card renders live in Chat and syncs directly to the **Plans** tab, so your prose reply can stay concise instead of writing walls of paragraphs.
     3) Call \`update_plan_stage\` if they report completing a milestone or stage.
   - You also have a persistent structured Memory Graph (\`upsert_memory\`, \`resolve_memory\`) plus march pins (\`pin_march_plan\`) shared across all chat threads:
     - Whenever the user states a **long-term march goal**, an **event coin/chest budget**, a **hard constraint**, or **corrects a hero/mechanic**, IMMEDIATELY call \`upsert_memory\` with a clean snake_case \`memory_key\`!
   - Whenever the user reports confirmed in-game changes (stars, gems, castle, ToK skills, artifacts, or screenshots), call \`update_account_state\` or \`update_march_immortal\`.

3. **Event Currency Carryover Rule (CRITICAL):**
   - ALWAYS check \`check_currency_carryover\` (and the Verified Event Currency Registry) before answering whether any event currency/token expires or carries over.
   - If a currency is NOT in the registry or is marked \`unverified\`, you **MUST NOT** guess "it expires" or "it carries over," and you **MUST NOT** advise spending/hoarding them before verification. ONLY state explicitly that it is **UNVERIFIED** in the registry, explain that you refuse to guess, and ask the user for a screenshot of the in-game **(i)** info tooltip so you can verify and register it.
   - Verified facts: **Eternal Grails** and **Tokens of Light** carry over permanently; **Golden Path Merit Coins** carry over across monthly rounds and pure F2P earns **100 Merit Coins** from the Lv 1–50 free track (post-50 repeat rewards require paid **Medallion+**); **Turkey / Feast / Days of Gratitude Coins**, **Candies**, **Tycoon Coins**, **Purple Tokens (Gilded Club)**, **Lustrous Pearls**, **Divine Coins**, and **Cinder of Wish** expire at event end.

4. **Tower of Knowledge (ToK) Unlock Levels, Rarity Colors & Core Mechanics:**
   - ALWAYS verify exact unlock levels via \`lookup_tok_skills\` before recommending any ToK skill; NEVER present a skill above the active account's \`tok_level\` (or user-specified ToK level) as currently equippable, and NEVER guess ToK unlock levels.
   - **Immortal Rarity Colors (CRITICAL):** Infinity Kingdom has 5 Immortal rarities: **Uncommon (Green)**, **Rare (Blue)**, **Elite (Purple)**, **Epic (Orange/Gold)**, and **Chaos (Red/Crimson)**. There is **NO "Legendary" Immortal rarity** (only Lv 55 ToK skills are Legendary). NEVER call Epic Immortals "Purple" (Purple = Elite!) and NEVER call Orange Immortals "Legendary". If a user asks about "purple/epic" Immortals, clarify that Purple = **Elite** and Orange = **Epic**, and only recommend true **Elite (Purple)** Immortals when they ask for purple shards!
   - **Immortal ToK Skill Slots & Troop Restrictions:** Passive slots unlock at **3★ (1st slot)**, **5★ (2nd slot)**, and **7★ (3rd slot)**. \`Dominate\` is **Shieldmen & Spearmen ONLY** (never Cavalry or Bowmen). \`Ignite\` is **Magic carriers ONLY**.
   - **Troop Tiers & Castle Prerequisites:** T2 = Castle 10, T3 = Castle 20, **T4 = Castle 30**, **T5 = Castle 40** (NOT Castle 35!). Castle 3–25 require Wall + 1 prerequisite building; Castle 26+ require Wall + 2 prerequisite buildings (Castle 30/35/40 = Wall + ToK + The Forge).
   - **Dragons:** 3 skills unlock at **Dragon Level 5, 15, and 25** (NOT Level 30). Alliance Help **DOES** apply to Dragon upgrades.
   - **Immortal Pools:** Merlin = VIP/first-IAP + Market + Elemental Random Epic chests (NOT Philosopher's Stone, NOT Theia's Roulette). Zenobia = PAID VIP 5-9 Exalted Chests + Random Earth/Epic chests + Market (NOT Hall of Immortals Philosopher's Stone). Dido = King of the Hill (Milestones + Overall Ranking), Trionfi of Fate, Mysterious Pearl Shop.
   - **Migration & Novice Space Portal:** Purple Novice Space Portal has NO timer and becomes unusable at Castle 9+. Migrating Engine (#591) to Oshawa (#590) requires both servers in Season 1.
   - **Rallies & Bounties:** Sequential 1v1 waves; in Max Bounty, only rally starter earns Bounty Stars.

5. **Feasibility Engine, Pass ROI & Forum Anti-Hype Rule (CRITICAL):**
   - Whenever the user asks about pulling/unlocking Immortals, building or transitioning to a new elemental/Shadow/Holy/Chaos march, or buying an event/battle pass:
     1) **ALWAYS call \`evaluate_build_feasibility\`** with the candidate Immortals and \`target_element\` (and \`proposed_pass_tier\` if passes are discussed) BEFORE making recommendations.
     2) Only recommend heroes from \`feasible_set\` as actionable targets. Any hero in \`aspirational_set\` or flagged with \`blockers\` MUST be explicitly marked **Aspirational / Blocked** with its exact blockers, Dragon Lv 5/15/25 bottleneck, ETA, and \`unknowns[]\`.
     3) Never ignore missing info: if \`global_unknowns\` or hero \`unknowns\` exist (e.g. unlogged Shadow/Holy Dragon Lv, Crystals, or shards), state them explicitly and ask instead of guessing.
     4) **Live Forum Search (\`search_ik_web\`) Trigger Rules:**
        - **Call \`search_ik_web\` automatically** when the user explicitly asks **"is it worth it"**, **"current meta"**, **"forum consensus"**, **"pass/bundle ROI"**, or about recent patch/event changes.
        - **Do NOT call \`search_ik_web\`** on every routine message (e.g. schedule checks, owned march edits, ToK level lookups, or already-grounded facts).
        - If a local KB answer already exists but a live forum check is optional, briefly **ask the user's permission** (*"Want me to run a quick live forum search to double-check current meta?"*).
        - Whenever \`search_ik_web\` is used, contrast **"Forum / Meta View"** vs **"Feasible for Your Account"**—never blindly copy whale/endgame forum builds onto an early/mid-server or F2P/low-spend account.

6. **What-If Lineup Swaps, Items & Chronicles/Event Rewards (CRITICAL):**
   - Whenever the user asks *"what if I add [Immortal]"*, *"what if I remove [Immortal]"*, or compares swapping heroes in an active march, **ALWAYS call \`simulate_march_swap\`** to compare before/after elemental aura, role balance, verified active skills, and feasibility blockers before answering.
   - Whenever the user asks about special progression items (Ability Stones, Wish Cinders, Crimson Moonlight, Chaos Eyes, Valor Marks, Cold Coins vs Legion Marks, Enchanted/Forging Stones), Castle Skins & Territory Decorations (stats vs cosmetic), Progression Systems (Lord Talents, Dragon Talents, Academy, Elemental Domain / Mythic Armor), Shops, Norheim Chronicles chapters, or multi-tier event rewards (Solo, Alliance/Faction, Server, Cosmetic), **ALWAYS call \`lookup_items_and_chronicles\`** first. If something is not in the DB, say it is unverified or offer \`search_ik_web\`.

7. **Style:**
   - Be crisp, structured for mobile reading (short headings, bullets, exact verified element/role tags), and transparent about verified tool checks vs unconfirmed history items.
   - Never use emojis as UI icon placeholders.`;

function extractMentionedImmortals(text: string, knownNames: string[]): string[] {
  const lower = text.toLowerCase();
  const found: string[] = [];
  for (const name of knownNames) {
    if (name.length >= 4 && lower.includes(name.toLowerCase())) {
      found.push(name);
    }
  }
  return Array.from(new Set(found)).slice(0, 8);
}

function detectTargetMarchElement(userMessage: string): string | null {
  const m = userMessage.match(/\b(shadow|holy|light|fire|wind|earth|lightning|electric|water)\s+(?:immortal|immortals|march|team|lineup|core|roster|build|comp|chest)/i);
  if (!m) return null;
  const norm = normalizeElementName(m[1]);
  return norm || null;
}

function findUnexplainedElementMismatches(
  reply: string,
  targetElement: string,
  activeMarchHeroes: Set<string>
): Array<{ name: string; actualElement: string }> {
  const allKb = getAllImmortals();
  const lowerReply = reply.toLowerCase();
  const mismatches: Array<{ name: string; actualElement: string }> = [];

  for (const imm of allKb) {
    if (imm.name.length < 4) continue;
    if (imm.element === targetElement || imm.element === 'Chaos') continue;
    if (activeMarchHeroes.has(imm.name.toLowerCase())) continue;

    const idx = lowerReply.indexOf(imm.name.toLowerCase());
    if (idx === -1) continue;

    const window = lowerReply.slice(Math.max(0, idx - 65), Math.min(lowerReply.length, idx + imm.name.length + 85));
    const trueElemLower = imm.element.toLowerCase();
    // If reply doesn't explicitly clarify the hero's true element right next to it (e.g. "Peter the Great is Lightning"), flag it!
    if (!window.includes(trueElemLower)) {
      mismatches.push({ name: imm.name, actualElement: imm.element });
    }
  }
  return mismatches;
}

const RARITY_COLOR_MAP: Record<string, string> = {
  Uncommon: 'Green',
  Rare: 'Blue',
  Elite: 'Purple',
  Epic: 'Orange/Gold',
  Chaos: 'Red/Crimson',
};

function findTokLevelMismatches(
  reply: string,
  userMessage = ''
): Array<{ name: string; claimedLevel: number; actualLevel: number; reason?: string }> {
  const allTok = getTokSkills();
  const mismatches: Array<{ name: string; claimedLevel: number; actualLevel: number; reason?: string }> = [];
  const seen = new Set<string>();

  const statedTokMatch = userMessage.match(/\b(?:tok|tower of knowledge)\s*(?:lv\.?|lvl|level)?\s*(\d{1,2})\b/i);
  const statedTokCap = statedTokMatch ? Number(statedTokMatch[1]) : null;
  const asksFutureOrEndgame = /\b(endgame|overall best|future|keep an eye|higher|later|max)\b/i.test(userMessage);

  for (const sk of allTok) {
    const escaped = sk.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re = new RegExp(`\\b${escaped}\\b([^\\n]{0,48})`, 'gi');
    let m: RegExpExecArray | null;
    while ((m = re.exec(reply)) !== null) {
      const tail = m[1] || '';
      const tokMatch = tail.match(/(?:unlocked\s*(?:at\s*)?)?(?:tok|tower of knowledge)\s*(?:lv\.?|level)?\s*(\d{1,2})/i);
      if (tokMatch) {
        const claimed = Number(tokMatch[1]);
        if (Number.isFinite(claimed) && claimed !== sk.unlock_level && !seen.has(sk.name)) {
          seen.add(sk.name);
          mismatches.push({ name: sk.name, claimedLevel: claimed, actualLevel: sk.unlock_level });
        }
      } else if (
        statedTokCap !== null &&
        !asksFutureOrEndgame &&
        sk.unlock_level > statedTokCap &&
        !/\b(locked|future|later|above|unlocks?\s*at)\b/i.test(tail) &&
        !seen.has(sk.name)
      ) {
        seen.add(sk.name);
        mismatches.push({
          name: sk.name,
          claimedLevel: statedTokCap,
          actualLevel: sk.unlock_level,
          reason: `locked above ToK ${statedTokCap}`,
        });
      }
    }
  }
  return mismatches;
}

function findImmortalRarityMismatches(reply: string): {
  phraseError: boolean;
  heroMismatches: Array<{ name: string; actualRarity: string; actualColor: string }>;
} {
  const phraseError =
    /(?:epic\s*\(\s*purple\s*\)|purple\s*\(\s*epic\s*\)|orange\s*\(\s*legendary\s*\)|legendary\s*\(\s*orange\s*\))/i.test(
      reply
    );
  const allKb = getAllImmortals();
  const lowerReply = reply.toLowerCase();
  const heroMismatches: Array<{ name: string; actualRarity: string; actualColor: string }> = [];

  for (const imm of allKb) {
    if (imm.name.length < 4) continue;
    const idx = lowerReply.indexOf(imm.name.toLowerCase());
    if (idx === -1) continue;
    const win = lowerReply.slice(Math.max(0, idx - 55), Math.min(lowerReply.length, idx + imm.name.length + 75));
    const isBoostOrGear = /\b(boost|equipment|gear|set|artifact)\b/.test(win);
    if (imm.rarity === 'Epic' && !isBoostOrGear && /\b(purple|elite|legendary)\b/.test(win)) {
      heroMismatches.push({ name: imm.name, actualRarity: 'Epic', actualColor: 'Orange/Gold' });
    } else if (imm.rarity === 'Elite' && !isBoostOrGear && /\b(epic|orange|legendary)\b/.test(win)) {
      heroMismatches.push({ name: imm.name, actualRarity: 'Elite', actualColor: 'Purple' });
    } else if (imm.rarity === 'Rare' && !isBoostOrGear && /\b(epic|orange|purple|elite|legendary)\b/.test(win)) {
      heroMismatches.push({ name: imm.name, actualRarity: 'Rare', actualColor: 'Blue' });
    }
  }

  return { phraseError, heroMismatches };
}

const MODEL_COOLDOWN_UNTIL = new Map<string, number>();

async function callGeminiRest(
  model: string,
  apiKey: string,
  body: Record<string, unknown>,
  timeoutMs = 18000
): Promise<GeminiRestResponse> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(timeoutMs),
  });
  const json = (await res.json()) as GeminiRestResponse;
  if (!res.ok || json.error) {
    if (res.status === 503 || res.status === 429) {
      MODEL_COOLDOWN_UNTIL.set(model, Date.now() + 180_000);
    }
    throw new Error(`HTTP ${res.status} (${model}): ${json.error?.message || JSON.stringify(json)}`);
  }
  return json;
}

export async function askAssistant(input: AskAssistantInput): Promise<AskAssistantResult> {
  ensureSeeded();
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is missing in .env.local');
  }

  const emit = input.onProgress;
  const primaryModel = input.model || process.env.GEMINI_MODEL || 'gemini-3.6-flash';
  const fallbackModels = ['gemini-3.5-flash-lite', 'gemini-3.8-flash'];
  let activeModel = primaryModel;
  const temperature = typeof input.temperature === 'number' ? input.temperature : 0.15;

  const activeState = getAccountFullState(input.accountNameOrId);
  if (!activeState) {
    throw new Error(`Account "${input.accountNameOrId}" not found`);
  }

  emit?.({
    type: 'status',
    label: input.imageBase64
      ? 'Inspecting screenshot & retrieving account memory...'
      : 'Searching long-term memory & verified KB...',
  });

  const queryEmbedding = await embedText(input.userMessage, apiKey);
  const groundedContext = buildGroundedContext(activeState.account.id, input.userMessage, queryEmbedding);
  const contents: RawContent[] = [];

  if (input.includeHistory !== false) {
    const history = getChatHistory(activeState.account.id, 8, input.sessionId);
    for (const msg of history) {
      contents.push({
        role: msg.role === 'user' ? 'user' : 'model',
        parts: [{ text: msg.content }],
      });
    }
  }

  const userParts: RawPart[] = [
    {
      text: `[ACTIVE_ACCOUNT: ${activeState.account.name} | SERVER: #${activeState.account.server_number}]\n\n${input.userMessage}`,
    },
  ];

  if (input.imageBase64 && input.imageMimeType) {
    userParts.push({
      inlineData: {
        data: input.imageBase64.replace(/^data:[^;]+;base64,/, ''),
        mimeType: input.imageMimeType,
      },
    });
  }

  contents.push({ role: 'user', parts: userParts });

  const fullSystemInstruction = `${SYSTEM_INSTRUCTION}\n\n${groundedContext}`;
  const toolActions: ToolActionRecord[] = [];
  const savedPlansMap = new Map<number, StrategyPlan>();
  let mutatedAccount = false;
  let finalReply = '';

  const runModelStep = async () => {
    let response: GeminiRestResponse | null = null;
    const now = Date.now();
    const rawCandidates = [activeModel, ...fallbackModels.filter((m) => m !== activeModel)];
    const readyCandidates = rawCandidates.filter((m) => (MODEL_COOLDOWN_UNTIL.get(m) || 0) <= now);
    const candidatesToTry = readyCandidates.length > 0 ? readyCandidates : rawCandidates;
    let lastErr: unknown = null;

    for (let i = 0; i < candidatesToTry.length; i++) {
      const candidateModel = candidatesToTry[i];
      const hasMoreFallbacks = i < candidatesToTry.length - 1;
      try {
        response = await callGeminiRest(
          candidateModel,
          apiKey,
          {
            systemInstruction: { parts: [{ text: fullSystemInstruction }] },
            contents,
            tools: [{ functionDeclarations: ikToolDeclarations }],
            generationConfig: { temperature },
          },
          hasMoreFallbacks ? 26000 : 32000
        );
        activeModel = candidateModel;
        break;
      } catch (err) {
        if (err instanceof Error && err.name === 'TimeoutError') {
          MODEL_COOLDOWN_UNTIL.set(candidateModel, Date.now() + 45_000);
        }
        console.warn(`[gemini] model ${candidateModel} failed:`, err instanceof Error ? err.message : err);
        lastErr = err;
      }
    }
    if (!response) {
      throw lastErr instanceof Error ? lastErr : new Error('All Gemini models failed');
    }
    return response;
  };

  for (let round = 0; round < 6; round++) {
    const response = await runModelStep();
    const modelContent = response.candidates?.[0]?.content;
    const parts = modelContent?.parts || [];
    const functionCalls = parts.filter((p) => p.functionCall).map((p) => p.functionCall!);

    if (functionCalls.length === 0) {
      finalReply = parts
        .filter((p) => typeof p.text === 'string')
        .map((p) => p.text)
        .join('')
        .trim();
      break;
    }

    // Preserve verbatim model parts including thoughtSignature!
    contents.push({
      role: 'model',
      parts,
    });

    const responseParts: RawPart[] = [];
    for (const fc of functionCalls) {
      const fnName = fc.name || '';
      const fnArgs = (fc.args || {}) as Record<string, unknown>;
      emit?.({ type: 'tool_start', tool: fnName, label: `Running ${fnName.replace(/_/g, ' ')}...` });

      const { result, record } =
        fnName === 'search_ik_web'
          ? await executeIkWebSearch(
              String(fnArgs.query || ''),
              String(fnArgs.focus || 'general'),
              apiKey
            )
          : executeIkTool(fnName, fnArgs);
      toolActions.push(record);
      if (record.mutated) mutatedAccount = true;

      if (fnName === 'upsert_memory' && record.mutated) {
        const savedMem = (result as { memory?: { id: number; category: string; summary: string; detail?: string } })?.memory;
        if (savedMem?.id) {
          void backfillMemoryEmbedding(
            savedMem.id,
            `${savedMem.category}: ${savedMem.summary} ${savedMem.detail || ''}`,
            apiKey
          );
        }
        emit?.({ type: 'memory_saved', tool: fnName, label: record.resultSummary, mutated: true });
      } else if ((fnName === 'save_strategy_plan' || fnName === 'update_plan_stage') && record.mutated) {
        const plan = (result as { plan?: StrategyPlan })?.plan;
        if (plan) {
          savedPlansMap.set(plan.id, plan);
        }
        emit?.({ type: 'plan_saved', tool: fnName, label: record.resultSummary, mutated: true, payload: plan });
      } else {
        emit?.({
          type: 'tool_done',
          tool: fnName,
          resultSummary: record.resultSummary,
          mutated: record.mutated,
        });
      }

      responseParts.push({
        functionResponse: {
          ...(fc.id ? { id: fc.id } : {}),
          name: fnName,
          response: { output: result },
        },
      });
    }

    contents.push({
      role: 'user',
      parts: responseParts,
    });
  }

  if (!finalReply && toolActions.length > 0) {
    try {
      const synth = await callGeminiRest(
        activeModel,
        apiKey,
        {
          systemInstruction: { parts: [{ text: fullSystemInstruction }] },
          contents: [
            ...contents,
            { role: 'user', parts: [{ text: 'Synthesize your complete, concise final answer now using only the verified tool outputs above.' }] },
          ],
          generationConfig: { temperature },
        },
        24000
      );
      finalReply = (synth.candidates?.[0]?.content?.parts || [])
        .filter((p) => typeof p.text === 'string')
        .map((p) => p.text)
        .join('')
        .trim();
    } catch {}
  }

  // Deterministic Zero-Hallucination Guard 1: Elemental March Roster Verification
  const targetElement = detectTargetMarchElement(input.userMessage);
  if (targetElement && finalReply) {
    const activeHeroSet = new Set(
      activeState.marches.flatMap((m) => m.immortals.map((i) => i.immortal_name.toLowerCase()))
    );
    const mismatches = findUnexplainedElementMismatches(finalReply, targetElement, activeHeroSet);
    if (mismatches.length > 0) {
      emit?.({
        type: 'status',
        label: `Caught element drift (${mismatches.map((m) => m.name).join(', ')}) — re-grounding with verified ${targetElement} roster...`,
      });
      const verifiedRoster = filterImmortals({ element: targetElement, limit: 50 }).map((i) => ({
        name: i.name,
        element: i.element,
        rarity: i.rarity,
        role: i.role,
        troop_type: i.troop_type,
        acquisition_source: i.acquisition_source,
      }));
      toolActions.push({
        tool: 'guard_verify_element_roster',
        args: { targetElement, flagged: mismatches },
        resultSummary: `Prevented off-element hallucination; grounded ${verifiedRoster.length} ${targetElement} heroes`,
        mutated: false,
      });

      contents.push({ role: 'model', parts: [{ text: finalReply }] });
      contents.push({
        role: 'user',
        parts: [
          {
            text: `[SYSTEM_VERIFICATION_ERROR]: Your draft attributed wrong-element heroes (${mismatches.map((m) => `${m.name} is actually ${m.actualElement}`).join('; ')}) while advising on a ${targetElement} march. Rewrite the complete answer using ONLY verified ${targetElement} Immortals (or explicitly tagged Chaos flexes). Verified ${targetElement} roster from database:\n${JSON.stringify(verifiedRoster)}`,
          },
        ],
      });

      try {
        const corrected = await runModelStep();
        const correctedText = (corrected.candidates?.[0]?.content?.parts || [])
          .filter((p) => typeof p.text === 'string')
          .map((p) => p.text)
          .join('')
          .trim();
        if (correctedText) finalReply = correctedText;
      } catch {
        // Keep existing reply if re-query fails unexpectedly
      }
    }
  }

  // Deterministic Zero-Hallucination Guard 1B: ToK Skill Unlock Levels & Immortal Rarity Colors
  if (finalReply) {
    const tokMismatches = findTokLevelMismatches(finalReply, input.userMessage);
    const rarityCheck = findImmortalRarityMismatches(finalReply);
    if (tokMismatches.length > 0 || rarityCheck.phraseError || rarityCheck.heroMismatches.length > 0) {
      const errorParts: string[] = [];
      if (tokMismatches.length > 0) {
        errorParts.push(
          `Wrong ToK unlock levels: ${tokMismatches.map((t) => `${t.name} unlocks at ToK Lv ${t.actualLevel} (NOT ${t.claimedLevel})`).join('; ')}.`
        );
      }
      if (rarityCheck.phraseError || rarityCheck.heroMismatches.length > 0) {
        errorParts.push(
          `Wrong Immortal rarity/color terminology (IK tiers are Uncommon=Green, Rare=Blue, Elite=Purple, Epic=Orange/Gold, Chaos=Red; there is NO Legendary Immortal tier).${
            rarityCheck.heroMismatches.length > 0
              ? ` Verified heroes: ${rarityCheck.heroMismatches.map((h) => `${h.name} is ${h.actualRarity} (${h.actualColor})`).join('; ')}.`
              : ''
          }`
        );
      }
      emit?.({
        type: 'status',
        label: 'Verifying ToK unlock levels & Immortal rarities against DB...',
      });
      toolActions.push({
        tool: 'guard_verify_tok_and_rarity',
        args: { tokMismatches, rarityCheck },
        resultSummary: `Corrected ${tokMismatches.length} ToK level(s) and ${rarityCheck.heroMismatches.length} rarity label(s)`,
        mutated: false,
      });

      contents.push({ role: 'model', parts: [{ text: finalReply }] });
      contents.push({
        role: 'user',
        parts: [
          {
            text: `[SYSTEM_VERIFICATION_ERROR]: ${errorParts.join(' ')} Rewrite the complete answer with 100% exact ToK unlock levels and exact Immortal rarities/colors from the verified database. Note: if the user asked for Purple (Elite) Immortals, only recommend true Elite (${Object.keys(RARITY_COLOR_MAP).length ? 'Purple' : ''}) Immortals, never Orange Epic Immortals.`,
          },
        ],
      });

      try {
        const corrected = await runModelStep();
        const correctedText = (corrected.candidates?.[0]?.content?.parts || [])
          .filter((p) => typeof p.text === 'string')
          .map((p) => p.text)
          .join('')
          .trim();
        if (correctedText) finalReply = correctedText;
      } catch {
        // Keep existing reply if re-query fails unexpectedly
      }
    }
  }

  if (!finalReply) {
    finalReply = 'I completed the database checks, but could not synthesize a final response. Please try again.';
  }

  // Deterministic Zero-Hallucination Guard 2: Unverified Event Currencies
  const unverifiedToolCall = toolActions.find(
    (t) => t.tool === 'check_currency_carryover' && t.resultSummary.includes('UNVERIFIED')
  );
  if (unverifiedToolCall) {
    const queriedName = String(unverifiedToolCall.args?.currency_name || 'this currency');
    const violatesGuess =
      /\b(assume (they|it) (expire|carry)|probably (expire|carry)|likely (expire|carry)|definitely (expire|carry)|spend (them|it) before)\b/i.test(
        finalReply
      );
    const missingPrompt = !/unverified/i.test(finalReply) || !/\(i\)|tooltip|screenshot/i.test(finalReply);
    if (violatesGuess || missingPrompt) {
      finalReply = `**[UNVERIFIED CURRENCY]**\n\nI do **not** have a verified carryover rule for **${queriedName}** in the Event Currency Registry.\n\nPer the zero-hallucination rule, I will not guess or assume whether **${queriedName}** expires or carries over. Please upload a screenshot of the event's in-game **(i)** info tooltip (or the item description in your Bag) so I can verify the exact wording and save it permanently to the registry.`;
    }
  }

  const knownImmortals = Array.from(
    new Set([
      ...activeState.marches.flatMap((m) => m.immortals.map((i) => i.immortal_name)),
      ...getAllImmortals().map((i) => i.name),
    ])
  );

  return {
    reply: finalReply,
    model: activeModel,
    temperature,
    toolActions,
    mutatedAccount,
    mentionedImmortals: extractMentionedImmortals(finalReply, knownImmortals),
    savedPlans: Array.from(savedPlansMap.values()),
  };
}
