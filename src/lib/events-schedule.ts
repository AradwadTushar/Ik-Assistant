import type { ServerClock } from './types';

export interface EventScheduleRule {
  id: string;
  name: string;
  category:
    | 'Progression'
    | 'PvE Challenge'
    | 'Alliance Co-op'
    | 'Wheel / Gacha'
    | 'PvP'
    | 'Festival';
  durationDays: number;
  f2pPriority: 'F2P Core' | 'High Value' | 'Conditional' | 'Spender Heavy';
  unlockServerDay: number;
  cycleType: 'weekly_dow' | 'interval_from_birth' | 'back_to_back' | 'monthly_cycle';
  /** For weekly_dow: 0=Sun..6=Sat windows e.g. [{ startDow: 0, dur: 7 }] */
  weeklyWindows?: Array<{ startDow: number; durationDays: number }>;
  /** For interval_from_birth: runs every `cycleDays` starting at `startServerDay` (1-indexed server age day) */
  startServerDay?: number;
  cycleDays?: number;
  /** Optional anchor ISO UTC date for calendar/global events */
  anchorDateUtc?: string;
  summary: string;
  f2pTip: string;
  currencies: string[];
  stages?: Array<{ stage: string; focus: string; tip: string }>;
}

export interface ProjectedEventSpan {
  rule: EventScheduleRule;
  startDateIso: string; // YYYY-MM-DD (UTC)
  endDateIso: string; // YYYY-MM-DD (UTC)
  serverDayStart: number;
  startCol: number; // 0..6 within displayed week (Sun..Sat)
  spanCols: number; // 1..7 clipped to displayed week
  continuesLeft: boolean;
  continuesRight: boolean;
  isActiveNow: boolean;
  unlocked: boolean;
}

export const IK_EVENT_SCHEDULE_RULES: EventScheduleRule[] = [
  {
    id: 'koth',
    name: 'King of the Hill (KotH)',
    category: 'Progression',
    durationDays: 6,
    f2pPriority: 'F2P Core',
    unlockServerDay: 1,
    cycleType: 'interval_from_birth',
    // Server #590 Day 56 (Sun 12/6/2026) confirmed in-game; 28-day progression cycle (Day 28, Day 56, Day 84...)
    startServerDay: 56,
    cycleDays: 28,
    summary:
      '5-stage / 6-day competitive development event awarding Dido / Cyrus / Arash / Hammurabi Selection Chests via milestones & Overall Ranking.',
    f2pTip:
      'Only Overall Ranking & daily milestones award Immortal Selection Chests (Stage Ranking gives speedups/gems only). Overlap Building/Tech/Dragon upgrades cleanly with Stage 4.',
    currencies: ['Speedups', 'AP Potions', 'Troop Training'],
    stages: [
      { stage: 'Stage 1 (Day 1)', focus: 'Troop Training & Fortifications', tip: 'Pre-train barracks before reset; time speedups only for milestone.' },
      { stage: 'Stage 2 (Day 2)', focus: 'Gnome & Boss Culling', tip: 'Coordinate Water Boss hits with alliance softeners (e.g. Antibody -> Oshawa).' },
      { stage: 'Stage 3 (Day 3)', focus: 'Tile Gathering', tip: 'Launch 4 overnight marches before Stage 3 reset (2 RSS = 1 pt; chests do NOT count).' },
      { stage: 'Stage 4 (Day 4)', focus: 'Power (Building, Academy, Dragon)', tip: 'Highest F2P spike (480 pts/min speedups); dump Hoarded Superior Speedup chests here.' },
      { stage: 'Stage 5–6 (Days 5–6)', focus: 'Kill Event / Plunder (48h)', tip: 'Follow server NAP rules; use Shield or farm safe tiles to preserve troops.' },
    ],
  },
  {
    id: 'endless_tower',
    name: 'Endless Tower',
    category: 'PvE Challenge',
    durationDays: 7,
    f2pPriority: 'F2P Core',
    unlockServerDay: 1,
    cycleType: 'weekly_dow',
    weeklyWindows: [{ startDow: 0, durationDays: 7 }],
    summary:
      'Weekly Sun–Sat progressive floor-clearing PvE challenge testing single-march sustain and elemental counters.',
    f2pTip: 'Push max floors every Sunday–Saturday after boosting main march power/research to claim free milestones & gems.',
    currencies: ['Stardust / Tower Rewards'],
  },
  {
    id: 'arms_race',
    name: 'Arms Race',
    category: 'Progression',
    durationDays: 2,
    f2pPriority: 'F2P Core',
    unlockServerDay: 1,
    cycleType: 'weekly_dow',
    // #590 confirmed: Sun-Mon (2d) + Thu-Sat (3d) every single week
    weeklyWindows: [
      { startDow: 0, durationDays: 2 },
      { startDow: 4, durationDays: 3 },
    ],
    summary:
      'Bi-weekly routine growth race (Sun–Mon 2d & Thu–Sat 3d) rewarding building, tech research, troop training, and artifact upgrades.',
    f2pTip:
      'Time routine Academy research finishes, artifact schematic crafts, and speedup burns inside active Arms Race windows for extra Artifact Chests.',
    currencies: ['Speedups', 'Artifact Chests'],
  },
  {
    id: 'operation_frontline',
    name: 'Operation Frontline',
    category: 'Alliance Co-op',
    durationDays: 4,
    f2pPriority: 'F2P Core',
    unlockServerDay: 7,
    cycleType: 'weekly_dow',
    // #590 confirmed: Mon-Thu (4d weekly)
    weeklyWindows: [{ startDow: 1, durationDays: 4 }],
    summary:
      'Mon–Thu alliance supply convoy event pairing Escort marches with tactical Interceptions for Alliance War Points.',
    f2pTip: 'Coordinate strong escort marches with alliance mates to protect high-value convoys and buy Alliance Shop priority items.',
    currencies: ['Alliance War Points'],
  },
  {
    id: 'elemental_bond',
    name: 'Elemental Bond',
    category: 'Progression',
    durationDays: 2,
    f2pPriority: 'High Value',
    unlockServerDay: 1,
    cycleType: 'back_to_back',
    startServerDay: 49, // Continuous 2-day rolling blocks (11/29-30, 12/1-2, 12/3-4...)
    cycleDays: 2,
    summary:
      'Continuous 2-day elemental cycle rewarding elemental summons, upgrades, and dragon/scroll milestones.',
    f2pTip: 'Align elemental Philosopher Stone or scroll opens when your main element (Water) rotates into focus.',
    currencies: ['Philosopher Stones', 'Elemental Scrolls'],
  },
  {
    id: 'deepsea_venture',
    name: 'Deepsea Venture',
    category: 'Festival',
    durationDays: 3,
    f2pPriority: 'Conditional',
    unlockServerDay: 1,
    cycleType: 'weekly_dow',
    // #590 confirmed: Tue-Thu (12/1-3 & 12/8-10)
    weeklyWindows: [{ startDow: 2, durationDays: 3 }],
    summary:
      '3-day minigame (Tue–Thu) spending Lustrous Pearls with no gem pack bundle option for extra F2P pulls.',
    f2pTip: 'Spend all Lustrous Pearls before event close (they EXPIRE at event end). Do not save across rounds.',
    currencies: ['Lustrous Pearls (Expires)'],
  },
  {
    id: 'theia_roulette',
    name: "Theia's Roulette",
    category: 'Wheel / Gacha',
    durationDays: 3,
    f2pPriority: 'High Value',
    unlockServerDay: 14,
    cycleType: 'weekly_dow',
    // #590 confirmed: Thu-Sat (12/3-5 & 12/10-12)
    weeklyWindows: [{ startDow: 4, durationDays: 3 }],
    summary:
      '3-day Immortal Roulette (Thu–Sat) featuring Holy/Shadow Immortals (Himiko, Siegfried, Theodora, Bjorn) & Dragon Crystals. Never includes Merlin.',
    f2pTip: 'Best F2P route to unlock/star Himiko & Shadow/Holy heroes via gem milestones if you saved 15k–30k+ Gems.',
    currencies: ['Gems', 'Roulette Tickets'],
  },
  {
    id: 'wisdom_well',
    name: 'Wisdom Well',
    category: 'Wheel / Gacha',
    durationDays: 3,
    f2pPriority: 'Spender Heavy',
    unlockServerDay: 1,
    cycleType: 'weekly_dow',
    // #590 confirmed: Thu-Sat (12/3-5 & 12/10-12)
    weeklyWindows: [{ startDow: 4, durationDays: 3 }],
    summary:
      '3-day wishing gacha (Thu–Sat) offering 1 free daily wish; extra Divine Coins come from paid Goddess Gift bundles.',
    f2pTip: 'Claim the 1 free daily pull only — Divine Coins & Cinder of Wish EXPIRE at event end.',
    currencies: ['Divine Coins', 'Cinder of Wish (Expires)'],
  },
  {
    id: 'zuma_tower',
    name: 'Zuma Tower',
    category: 'Festival',
    durationDays: 3,
    f2pPriority: 'Conditional',
    unlockServerDay: 7,
    cycleType: 'interval_from_birth',
    startServerDay: 49, // #590: 11/29 (Day 49) & 12/7 (Day 57) -> ~8d cycle
    cycleDays: 8,
    summary:
      'Tower-climbing exploration event awarding Mystic Ancient Coins & castle skins. Claiming any floor reward resets the run to Floor 1.',
    f2pTip: 'Always use your free safe 1st step; avoid risking free drops once you hold high-floor loot unless chasing top skins.',
    currencies: ['Visions of Zuma', 'Mystic Ancient Coins'],
  },
  {
    id: 'mercantile_path',
    name: 'Mercantile Path',
    category: 'Alliance Co-op',
    durationDays: 3,
    f2pPriority: 'F2P Core',
    unlockServerDay: 7,
    cycleType: 'interval_from_birth',
    startServerDay: 49, // #590: 11/29-12/1
    cycleDays: 14,
    summary:
      '3-day caravan escort costing 0 AP, awarding Elite/Epic Schematic Fragment Chests & Elemental Artifact Selection Chests.',
    f2pTip: 'Escort Giant caravans solo on a spare march and tap Refill -> Dispatch Now to skip the 2-minute ambush rest cooldown.',
    currencies: ['0 AP Required'],
  },
  {
    id: 'malena_ambition',
    name: "Malena's Ambition",
    category: 'Alliance Co-op',
    durationDays: 3,
    f2pPriority: 'F2P Core',
    unlockServerDay: 7,
    cycleType: 'interval_from_birth',
    startServerDay: 49, // #590: 11/29-12/1
    cycleDays: 14,
    summary:
      '3-day alliance city-defense PvE against Gnome waves; Gnome strength scales dynamically with the chosen city base level.',
    f2pTip: 'Garrison outer wall chokepoints early and knock out side challenges for bonus anti-Gnome combat buffs.',
    currencies: ['Alliance / Individual Chests'],
  },
  {
    id: 'contention_of_lords',
    name: 'Contention of Lords',
    category: 'PvP',
    durationDays: 2,
    f2pPriority: 'Conditional',
    unlockServerDay: 14,
    cycleType: 'interval_from_birth',
    startServerDay: 51, // #590: Tue 12/1 - Wed 12/2
    cycleDays: 14,
    summary: '2-day recurring server Kill Event scoring points on PvP troop eliminations.',
    f2pTip: 'Respect server NAP agreements; bubble up or empty exposed marches during Sleep hours.',
    currencies: ['Kill Points'],
  },
  {
    id: 'chaos_roulette',
    name: 'Chaos Roulette',
    category: 'Wheel / Gacha',
    durationDays: 3,
    f2pPriority: 'High Value',
    unlockServerDay: 35,
    cycleType: 'interval_from_birth',
    startServerDay: 57, // #590: Mon 12/7 - Wed 12/9
    cycleDays: 14,
    summary:
      '3-day Chaos wheel spinning Eyes of Chaos for Loki / Athena / Wukong / Poseidon / Fu Fei / Anubis & exclusive artifacts (25-pull pity, stops cleanly at 200 spins).',
    f2pTip: 'Strict F2P should save Chaos Eyes for 25-pull guarantee breaks rather than dribbling 1–2 pulls.',
    currencies: ['Chaos Eyes'],
  },
  {
    id: 'battle_of_asteria',
    name: 'Battle of Asteria',
    category: 'Alliance Co-op',
    durationDays: 3,
    f2pPriority: 'F2P Core',
    unlockServerDay: 21,
    cycleType: 'interval_from_birth',
    startServerDay: 57, // #590: Mon 12/7 - Wed 12/9 (biweekly confirmed)
    cycleDays: 14,
    summary:
      'Biweekly hybrid solo Shadow Rogue camps (up to Lv 30) + Alliance Bosses rewarding Affinity/Insignia currency (Otherworld Crystals).',
    f2pTip: 'Use a 1-troop tap strategy on shared Alliance Bosses so every alliance member claims boss kill chests.',
    currencies: ['Otherworld Crystals'],
  },
  {
    id: 'stellar_compass',
    name: 'Stellar Compass',
    category: 'Wheel / Gacha',
    durationDays: 4,
    f2pPriority: 'Conditional',
    unlockServerDay: 28,
    cycleType: 'interval_from_birth',
    startServerDay: 57, // #590: Mon 12/7 - Thu 12/10
    cycleDays: 14,
    summary:
      '4-day compass spin event yielding Immortal fragments, speedups, and progression chest milestones.',
    f2pTip: 'Evaluate milestone threshold math carefully before committing gems over Theia/Chaos Roulette.',
    currencies: ['Compass Tokens / Gems'],
  },
  {
    id: 'infernal_assault',
    name: 'Infernal Assault',
    category: 'Alliance Co-op',
    durationDays: 3,
    f2pPriority: 'F2P Core',
    unlockServerDay: 14,
    cycleType: 'interval_from_birth',
    startServerDay: 56, // #590: Sun 12/6 - Tue 12/8
    cycleDays: 14,
    summary:
      '3-day alliance monster/boss assault event awarding activity chests and Alliance War Points.',
    f2pTip: 'Rally during scheduled alliance active windows so everyone clears maximum wave tiers with minimal troop losses.',
    currencies: ['Alliance War Points'],
  },
  {
    id: 'lucky_spin',
    name: 'Lucky Spin',
    category: 'Wheel / Gacha',
    durationDays: 3,
    f2pPriority: 'High Value',
    unlockServerDay: 21,
    cycleType: 'interval_from_birth',
    startServerDay: 60, // #590: Thu 12/10 - Sat 12/12
    cycleDays: 14,
    summary:
      '3-day progression wheel granting Stardust, Crimson Moonlight, and upgrade materials at better efficiency than direct shop buys.',
    f2pTip: 'Great low-spend/F2P source for Stardust & upgrade bottlenecks once core Immortal unlocks are secure.',
    currencies: ['Gems / Spin Tokens', 'Stardust', 'Crimson Moonlight'],
  },
  {
    id: 'gilded_club',
    name: 'Gilded Club (Max Bounty & Fortune Wheel)',
    category: 'Alliance Co-op',
    durationDays: 6,
    f2pPriority: 'Conditional',
    unlockServerDay: 14,
    cycleType: 'interval_from_birth',
    startServerDay: 46, // Anchored 2026-11-26 for #590 -> repeats every 28d (next 12/24)
    cycleDays: 28,
    summary:
      '6-day Alliance Bounty & Fortune Wheel cycle. ONLY the rally starter gets Bounty Stars (use 1-for-1 Bounty Swaps).',
    f2pTip: 'Hoard 1,200 Tycoon Coins for the single-day 100 Purple Tokens bonus, then spend 100% before event close (both EXPIRE!).',
    currencies: ['Tycoon Coins (Expires)', 'Purple Tokens (Expires)'],
  },
  {
    id: 'golden_path',
    name: 'The Golden Path',
    category: 'Progression',
    durationDays: 30,
    f2pPriority: 'F2P Core',
    unlockServerDay: 1,
    cycleType: 'monthly_cycle',
    anchorDateUtc: '2026-11-18',
    cycleDays: 30,
    summary:
      '30-day seasonal Battle Pass. Pure F2P caps at 100 Merit Coins across Lv 1–50; Lv 50+ repeat coins require paid Medallion+.',
    f2pTip: 'Golden Path Merit Coins CARRY OVER across rounds — bank them for 200-coin Meta shards or 600-coin Exclusive Artifacts.',
    currencies: ['Golden Path Merit Coins (Carries Over)'],
  },
  {
    id: 'illusion_battlefield',
    name: 'Illusion Battlefield',
    category: 'PvP',
    durationDays: 2,
    f2pPriority: 'F2P Core',
    unlockServerDay: 30,
    cycleType: 'interval_from_birth',
    startServerDay: 52, // Opens after Day 30 & Chronicle #21, runs biweekly
    cycleDays: 14,
    summary:
      'Biweekly cross-server alliance arena league (Regular/Prime League; opens at Server Day 30 + Chronicle 21 Royal Ambition).',
    f2pTip: 'Participate with full active attendance — rewards high-value arena/alliance currencies with zero permanent troop loss.',
    currencies: ['Illusion Points'],
  },
  {
    id: 'legion_of_frostborne',
    name: 'Legion of Frostborne (SvS / KvK)',
    category: 'PvP',
    durationDays: 42,
    f2pPriority: 'F2P Core',
    unlockServerDay: 50,
    cycleType: 'interval_from_birth',
    startServerDay: 50,
    cycleDays: 60,
    summary:
      '42-day cross-server seasonal war opening around Server Day 50+ (Preparation -> 72h Registration by R5/R6 -> Conquest zones).',
    f2pTip: 'Novice Space Portal on #591 (Engine) can only migrate to #590 once BOTH #590 and #591 are in Season 1.',
    currencies: ['KvK Honor / Conquest Rewards'],
  },
];

export function parseServerAgeInput(raw: string): number | null {
  const s = raw.trim().toUpperCase();
  if (!s) return null;
  // Matches: "48D 18:47:32", "48 18:47:32", "48D 18H 47M 32S", "48:18:47:32"
  const m = s.match(/^(\d+)\s*[D:\s]\s*(\d{1,2})\s*[:H]\s*(\d{1,2})\s*[:M]\s*(\d{1,2})S?$/);
  if (m) {
    const days = Number(m[1]);
    const hrs = Number(m[2]);
    const mins = Number(m[3]);
    const secs = Number(m[4]);
    if (hrs < 24 && mins < 60 && secs < 60) {
      return days * 86400 + hrs * 3600 + mins * 60 + secs;
    }
  }
  const dOnly = s.match(/^(\d+)\s*D?$/);
  if (dOnly) return Number(dOnly[1]) * 86400;
  return null;
}

export function formatServerAge(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const d = Math.floor(safe / 86400);
  const rem1 = safe % 86400;
  const h = Math.floor(rem1 / 3600);
  const rem2 = rem1 % 3600;
  const m = Math.floor(rem2 / 60);
  const s = rem2 % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d}D ${pad(h)}:${pad(m)}:${pad(s)}`;
}

export function computeLiveServerAgeSeconds(clock: Pick<ServerClock, 'server_age_seconds' | 'anchor_utc'>, nowMs = Date.now()): number {
  const anchorMs = Date.parse(clock.anchor_utc);
  if (!Number.isFinite(anchorMs)) return Math.max(0, clock.server_age_seconds);
  const elapsedSec = Math.floor((nowMs - anchorMs) / 1000);
  return Math.max(0, clock.server_age_seconds + elapsedSec);
}

export function computeServerBirthDateUtc(clock: Pick<ServerClock, 'server_age_seconds' | 'anchor_utc'>): Date {
  const anchorMs = Date.parse(clock.anchor_utc) || Date.now();
  const birthMs = anchorMs - clock.server_age_seconds * 1000;
  const d = new Date(birthMs);
  // Normalize Server Day 1 to UTC midnight of birth calendar date
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}

export function getWeekStartSundayUtc(baseDate: Date, weekOffset = 0): Date {
  const dayStart = Date.UTC(baseDate.getUTCFullYear(), baseDate.getUTCMonth(), baseDate.getUTCDate());
  const dow = new Date(dayStart).getUTCDay(); // 0 = Sun
  const sunMs = dayStart - dow * 86400000 + weekOffset * 7 * 86400000;
  return new Date(sunMs);
}

function toIsoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function projectServerWeekEvents(
  clock: Pick<ServerClock, 'server_age_seconds' | 'anchor_utc'>,
  weekOffset = 0,
  nowMs = Date.now()
): {
  weekStart: Date;
  weekEnd: Date;
  liveAgeSeconds: number;
  liveServerDay: number;
  spans: ProjectedEventSpan[];
} {
  const nowDate = new Date(nowMs);
  const todayMidnightMs = Date.UTC(nowDate.getUTCFullYear(), nowDate.getUTCMonth(), nowDate.getUTCDate());
  const weekStart = getWeekStartSundayUtc(nowDate, weekOffset);
  const weekEnd = new Date(weekStart.getTime() + 6 * 86400000);
  const birthDate = computeServerBirthDateUtc(clock);
  const liveAgeSeconds = computeLiveServerAgeSeconds(clock, nowMs);
  const liveServerDay = Math.floor(liveAgeSeconds / 86400) + 1;

  const weekStartMs = weekStart.getTime();
  const weekEndMs = weekEnd.getTime();
  const birthMs = birthDate.getTime();

  const spans: ProjectedEventSpan[] = [];

  for (const rule of IK_EVENT_SCHEDULE_RULES) {
    const unlocked = liveServerDay >= rule.unlockServerDay;

    if (rule.cycleType === 'weekly_dow' && rule.weeklyWindows) {
      for (const win of rule.weeklyWindows) {
        const sDate = new Date(weekStartMs + win.startDow * 86400000);
        const eDate = new Date(sDate.getTime() + (win.durationDays - 1) * 86400000);
        const serverDayAtStart = Math.floor((sDate.getTime() - birthMs) / 86400000) + 1;
        const startCol = Math.max(0, win.startDow);
        const rawEndCol = win.startDow + win.durationDays - 1;
        const spanCols = Math.min(7 - startCol, rawEndCol - startCol + 1);
        spans.push({
          rule,
          startDateIso: toIsoDate(sDate),
          endDateIso: toIsoDate(eDate),
          serverDayStart: serverDayAtStart,
          startCol,
          spanCols,
          continuesLeft: false,
          continuesRight: rawEndCol > 6,
          isActiveNow: todayMidnightMs >= sDate.getTime() && todayMidnightMs <= eDate.getTime(),
          unlocked: serverDayAtStart >= rule.unlockServerDay || unlocked,
        });
      }
      continue;
    }

    // Cyclical intervals anchored to server birth OR explicit calendar anchor
    const cycleDays = Math.max(1, rule.cycleDays || 14);
    const durDays = Math.max(1, rule.durationDays || 3);

    let firstOccurrenceMs: number;
    if (rule.cycleType === 'monthly_cycle' && rule.anchorDateUtc) {
      firstOccurrenceMs = Date.parse(`${rule.anchorDateUtc}T00:00:00Z`);
    } else {
      const startDay = Math.max(1, rule.startServerDay || rule.unlockServerDay || 1);
      firstOccurrenceMs = birthMs + (startDay - 1) * 86400000;
    }

    // Rewind or advance to catch cycles overlapping [weekStartMs - durDays, weekEndMs]
    const kMin = Math.floor((weekStartMs - durDays * 86400000 - firstOccurrenceMs) / (cycleDays * 86400000)) - 1;
    const kMax = Math.ceil((weekEndMs - firstOccurrenceMs) / (cycleDays * 86400000)) + 1;

    for (let k = kMin; k <= kMax; k++) {
      // Allow repeating forward from anchor safely; avoid projecting pre-birth Cycles for server-age events
      const occStartMs = firstOccurrenceMs + k * cycleDays * 86400000;
      if (rule.cycleType !== 'monthly_cycle' && occStartMs < birthMs + (rule.unlockServerDay - 1) * 86400000) {
        continue;
      }
      const occEndMs = occStartMs + (durDays - 1) * 86400000;
      if (occEndMs < weekStartMs || occStartMs > weekEndMs) continue;

      const visStartMs = Math.max(occStartMs, weekStartMs);
      const visEndMs = Math.min(occEndMs, weekEndMs);
      const startCol = Math.round((visStartMs - weekStartMs) / 86400000);
      const spanCols = Math.round((visEndMs - visStartMs) / 86400000) + 1;
      const serverDayAtStart = Math.floor((occStartMs - birthMs) / 86400000) + 1;

      spans.push({
        rule,
        startDateIso: toIsoDate(new Date(occStartMs)),
        endDateIso: toIsoDate(new Date(occEndMs)),
        serverDayStart: serverDayAtStart,
        startCol,
        spanCols,
        continuesLeft: occStartMs < weekStartMs,
        continuesRight: occEndMs > weekEndMs,
        isActiveNow: todayMidnightMs >= occStartMs && todayMidnightMs <= occEndMs,
        unlocked: serverDayAtStart >= rule.unlockServerDay,
      });
    }
  }

  // Sort spans nicely: Progression -> PvP -> Co-op -> Wheel/Festival -> PvE
  spans.sort((a, b) => a.startCol - b.startCol || b.spanCols - a.spanCols || a.rule.name.localeCompare(b.rule.name));

  return { weekStart, weekEnd, liveAgeSeconds, liveServerDay, spans };
}

export function getNextEventOccurrences(
  clock: Pick<ServerClock, 'server_age_seconds' | 'anchor_utc'>,
  horizonDays = 28,
  nowMs = Date.now()
): Array<{
  rule: EventScheduleRule;
  startDateIso: string;
  endDateIso: string;
  daysUntil: number;
  isActiveNow: boolean;
  serverDayStart: number;
}> {
  const seen = new Set<string>();
  const out: Array<{
    rule: EventScheduleRule;
    startDateIso: string;
    endDateIso: string;
    daysUntil: number;
    isActiveNow: boolean;
    serverDayStart: number;
  }> = [];

  const todayMidnightMs = Date.UTC(
    new Date(nowMs).getUTCFullYear(),
    new Date(nowMs).getUTCMonth(),
    new Date(nowMs).getUTCDate()
  );

  const weeksToScan = Math.ceil(horizonDays / 7) + 1;
  for (let w = 0; w < weeksToScan; w++) {
    const { spans } = projectServerWeekEvents(clock, w, nowMs);
    for (const sp of spans) {
      if (sp.rule.id === 'elemental_bond' || sp.rule.id === 'endless_tower') {
        if (seen.has(sp.rule.id)) continue;
      }
      const key = `${sp.rule.id}:${sp.startDateIso}`;
      if (seen.has(key)) continue;
      seen.add(key);

      const sMs = Date.parse(`${sp.startDateIso}T00:00:00Z`);
      const daysUntil = Math.round((sMs - todayMidnightMs) / 86400000);
      if (daysUntil > horizonDays) continue;

      out.push({
        rule: sp.rule,
        startDateIso: sp.startDateIso,
        endDateIso: sp.endDateIso,
        daysUntil,
        isActiveNow: sp.isActiveNow,
        serverDayStart: sp.serverDayStart,
      });
    }
  }

  out.sort((a, b) => (a.isActiveNow === b.isActiveNow ? a.daysUntil - b.daysUntil : a.isActiveNow ? -1 : 1));
  return out;
}
