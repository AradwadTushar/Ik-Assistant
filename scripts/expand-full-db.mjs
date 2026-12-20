import fs from 'fs';
import path from 'path';

const kbPath = path.resolve(process.cwd(), 'data', 'verified-ik-kb.json');
const kb = JSON.parse(fs.readFileSync(kbPath, 'utf8'));

const ikWikiPath =
  'C:/Users/aradw/.gemini/antigravity-cli/brain/eed80a50-ad1d-43ae-b48c-ec216dc918d8/scratch/ikwiki_articles.json';
const articles = fs.existsSync(ikWikiPath)
  ? JSON.parse(fs.readFileSync(ikWikiPath, 'utf8'))
  : [];

const slugify = (s) =>
  s
    .replace(/\([^)]*\)/g, '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');

// 1. Link any newly downloaded ToK icons in public/images/tok/
const tokDir = path.resolve(process.cwd(), 'public', 'images', 'tok');
const tokFiles = new Set(fs.existsSync(tokDir) ? fs.readdirSync(tokDir) : []);
for (const sk of kb.tokSkills) {
  const s = slugify(sk.name) + '.png';
  if (tokFiles.has(s)) {
    sk.icon_path = `/images/tok/${s}`;
  }
}

// 2. Expanded items_kb with local icon_path links
const iconDir = path.resolve(process.cwd(), 'public', 'images', 'icons');
const iconFiles = new Set(fs.existsSync(iconDir) ? fs.readdirSync(iconDir) : []);
const pickIcon = (...candidates) => {
  for (const c of candidates) {
    if (iconFiles.has(c)) return `/images/icons/${c}`;
  }
  return null;
};

kb.items_kb = [
  {
    name: 'Ability Stone (Skill Stone)',
    category: 'Tower of Knowledge / Skill Upgrade',
    carryover_status: 'carries_over',
    source_events: ['Wisdom Well', 'Legion of Frostborne (SvS) Ancient Relics & Season Rewards', 'Contention of Relics'],
    usage: 'Unlocks and upgrades Legendary/Conquest ToK skills (e.g. Fully Prepared, Chaos Storm, Abundant Spirit). Can also be sold (Patch 2.6.7+) for Wish Cinders.',
    notes: 'Key endgame progression bottleneck.',
    icon_path: pickIcon('insights_icon.png', 'crystal_ball.png'),
  },
  {
    name: 'Wish Cinder (Cinder of Wish)',
    category: 'Event / Skill Currency',
    carryover_status: 'expires',
    source_events: ['Wisdom Well', 'Recycling Ability Stones'],
    usage: 'Rolled/spent in Wisdom Well for Legendary Skill Stones and Immortal fragments.',
    notes: 'Event-bound; verify active round tooltip.',
    icon_path: pickIcon('purity_crystal.png', 'crystal_ball.png'),
  },
  {
    name: 'Crimson Moonlight',
    category: 'Chaos Upgrade Material',
    carryover_status: 'carries_over',
    source_events: ['Chaos Roulette', 'Conquest / Seasonal Events', 'Peak Battle Pass'],
    usage: 'Upgrades Chaos Immortal portraits and exclusive Chaos progression tiers.',
    notes: 'Rare Chaos-only material; reserve for your 1 active Chaos carry.',
    icon_path: pickIcon('crimson_moonlight.png', 'crystal_ball.png'),
  },
  {
    name: 'Chaos Eye',
    category: 'Gacha / Summon Currency',
    carryover_status: 'carries_over',
    source_events: ['Chaos Roulette', 'Special Bundles'],
    usage: 'Spins Chaos Roulette for Chaos Immortal fragments.',
    notes: 'Carries over across Chaos Roulette rounds; concentrate on 1 Chaos hero at a time.',
    icon_path: pickIcon('crystal_ball.png', 'soul_crystal.png'),
  },
  {
    name: 'Valor Mark',
    category: 'Event Shop Currency',
    carryover_status: 'carries_over',
    source_events: ['Contention of Relics (CoR) — Solo Honor & Alliance Energy Cubes'],
    usage: 'Spent in the CoR Shop for Empress Wu / William I fragments, speedups, and rare progression items.',
    notes: 'Earned by both solo Honor and alliance Energy Cubes.',
    icon_path: pickIcon('valor_mark.png'),
  },
  {
    name: 'Cold Coin',
    category: 'SvS / KvK Shop Currency',
    carryover_status: 'carries_over',
    source_events: ['Legion of Frostborne (SvS / KvK)'],
    usage: 'Spent in the Legion of Frostborne Shop for Ability Stones, Immortal fragments, and endgame materials.',
    notes: 'Spendable shop currency — do NOT confuse with Legion Marks.',
    icon_path: pickIcon('cold_coin.png', 'silver_coin.png'),
  },
  {
    name: 'Legion Mark',
    category: 'SvS / KvK Ranking Metric',
    carryover_status: 'expires',
    source_events: ['Legion of Frostborne (SvS / KvK)'],
    usage: 'Determines Solo/Leaderboard ranking in Legion of Frostborne (Thermal demolition, sieges, PvP); NOT spendable.',
    notes: 'Resets each KvK season.',
    icon_path: pickIcon('legion_mark.png', 'insignia_icon.png'),
  },
  {
    name: 'Enchanted Stone',
    category: 'Equipment Upgrade Material',
    carryover_status: 'carries_over',
    source_events: ['Spider Boss (Titantula)', 'Gnome Hunting', 'Daily Shops'],
    usage: 'Primary material for upgrading Immortal equipment levels.',
    notes: 'Farm Spider Boss bi-weekly for the highest F2P Enchanted Stone income.',
    icon_path: pickIcon('stone_icon.png'),
  },
  {
    name: 'Forging Stone',
    category: 'Mythic Gear Material',
    carryover_status: 'carries_over',
    source_events: ['Elemental Domain (Lv 55+ / Legendary Season)'],
    usage: 'Transmutes Lv 60 Legendary+ armor into Mythic Armor and rerolls tactical buffs.',
    notes: 'Requires multi-element teams in Elemental Domain.',
    icon_path: pickIcon('stone_icon.png', 'fragment_icon.png'),
  },
  {
    name: 'Dragon Chest Key',
    category: 'Dragon Progression Item',
    carryover_status: 'carries_over',
    source_events: ['Spider Boss (Titantula)', 'Time Rift Shop', 'Events'],
    usage: 'Opens Common/Uncommon/Rare/Elite Dragon Crystal Chests for elemental Dragon Crystals.',
    notes: 'Essential for leveling Dragons to Lv 5, 15, 25, and 55+ Dragon Talents.',
    icon_path: pickIcon('water_dragon_crystal.png'),
  },
  {
    name: 'Dragon Crystal',
    category: 'Dragon Upgrade Material',
    carryover_status: 'carries_over',
    source_events: ['Gnomes', 'Well of Time', 'Mysterium', 'Spider Boss', 'Events'],
    usage: 'Element-specific crystals required to level Dragons (skills at Lv 5/15/25; Talents at Lv 55+). Alliance Help never applies.',
    notes: 'Major bottleneck when pivoting elements.',
    icon_path: pickIcon('water_dragon_crystal.png'),
  },
  {
    name: 'Eternal Grail',
    category: 'Festival Currency',
    carryover_status: 'carries_over',
    source_events: ['Seasonal Grail Festival (Enchanted Forest + Touch of Surprise)'],
    usage: 'Redeemed in Seasonal Festival shop for Epic/Holy/Shadow chests and rare artifacts.',
    notes: 'Confirmed permanent carryover.',
    icon_path: pickIcon('eternal_grail.png'),
  },
  {
    name: 'Token of Light',
    category: 'Event Currency',
    carryover_status: 'carries_over',
    source_events: ["Theia's Roulette"],
    usage: "Spins Theia's Roulette / redeemed in Theia's Shop for Holy/Shadow fragments.",
    notes: 'Confirmed permanent carryover.',
    icon_path: pickIcon('theia_s_roulette_icon.png', 'divine_coin.png'),
  },
  {
    name: 'Merit Coin',
    category: 'Monthly Pass Currency',
    carryover_status: 'carries_over',
    source_events: ['The Golden Path'],
    usage: 'Spent in Golden Path Shop for Dragon Castle Skins (Insignias), fragments, and speedups. Pure F2P earns 100/round.',
    notes: 'Carries over across monthly Golden Path rounds.',
    icon_path: pickIcon('merit_coin.png'),
  },
  {
    name: 'Stardust',
    category: 'Tower / Progression Currency',
    carryover_status: 'carries_over',
    source_events: ['Endless Tower'],
    usage: 'Upgrades Immortal boosts/talents and Endless Tower shop milestones.',
    notes: 'Push Endless Tower weekly Sun–Sat.',
    icon_path: pickIcon('soul_crystal.png'),
  },
  {
    name: 'Mysterium Coin',
    category: 'Dungeon Shop Currency',
    carryover_status: 'carries_over',
    source_events: ['Mysterium / Evernight Labyrinth'],
    usage: 'Spent in Mysterium Shop for Immortal fragments, speedups, and gear materials.',
    notes: 'Clear Mysterium every rotation.',
    icon_path: pickIcon('mysterium_icon.png'),
  },
  {
    name: 'Legion Coin',
    category: 'Alliance / PvE Currency',
    carryover_status: 'carries_over',
    source_events: ['Gnome Bosses', 'Alliance Tech & Donations'],
    usage: 'Spent in Alliance Shop for teleports, shields, VIP points, and speedups.',
    notes: 'Core F2P currency for Shields & Teleports.',
    icon_path: pickIcon('alliance_invite.png', 'silver_coin.png'),
  },
  {
    name: 'Philosopher’s Stone',
    category: 'Summon Currency',
    carryover_status: 'carries_over',
    source_events: ['Events', 'Spider Boss', 'Daily Quests', 'VIP/Market'],
    usage: 'Summons Immortals in Hall of Immortals.',
    notes: 'Save for 10x pulls & event milestones.',
    icon_path: pickIcon('philosopher_s_stone.png'),
  },
];

// 3. Build cosmetics_kb (19 Castle Skins from ik-wiki + Decorations / Frames / March Skins)
const skinDir = path.resolve(process.cwd(), 'public', 'images', 'skins');
const skinFiles = new Set(fs.existsSync(skinDir) ? fs.readdirSync(skinDir) : []);
const skinArticles = articles.filter((a) =>
  a.categories.some((c) => /Castle Skins/i.test(c)) &&
  !a.title.toLowerCase().includes('tier list')
);

const cosmetics = [];
for (const a of skinArticles) {
  const s = slugify(a.title) + '.png';
  const image_path = skinFiles.has(s) ? `/images/skins/${s}` : null;
  // Extract first meaningful stat/summary line from article content
  const cleanText = a.content
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/#+\s*/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  const buffMatch = a.content.match(/(?:Troop|Attack|Defense|HP|Physical|Magical|March|Gathering|Training|Damage)[^.\n]{4,90}/i);
  cosmetics.push({
    name: a.title.replace(/\s*\([^)]*\)\s*/g, ' ').trim(),
    category: 'Castle Skin',
    gives_combat_stats: true,
    stats_summary: buffMatch ? buffMatch[0].replace(/[*`|]/g, '').trim() : 'Grants permanent Castle Skin combat/territory attributes (see ik-wiki details).',
    source: a.summary || 'Seasonal Event / Golden Path / Contention of Relics / Bundle',
    notes: cleanText.slice(0, 220),
    image_path,
  });
}

// Add general decoration & cosmetic categories so AI clearly distinguishes stat-bearing vs pure cosmetic
cosmetics.push(
  {
    name: 'Dragon Domain Castle Skins (Insignia Set)',
    category: 'Castle Skin',
    gives_combat_stats: true,
    stats_summary: 'Each unlocks a permanent Dragon Domain Insignia (+1% Physical or Magical Attack cumulatively across all marches).',
    source: 'Golden Path Shop (Merit Coins)',
    notes: 'Priority F2P long-term investment in Golden Path once you save Merit Coins.',
    image_path: pickIcon('golden_path_icon.png'),
  },
  {
    name: 'Territory Decoration (Transfiguration)',
    category: 'Territory Decoration',
    gives_combat_stats: false,
    stats_summary: 'Visual city layout override (Patch 3.0.2+); preserves stats of your active equipped Castle Skin.',
    source: 'Events, Decoration Shop, Seasonal Milestones',
    notes: 'Transfiguration separates aesthetics from combat stats so you never sacrifice stats for looks.',
    image_path: pickIcon('insignia_icon.png'),
  },
  {
    name: 'Avatar Frames & Nameplates',
    category: 'Avatar Frame / Nameplate',
    gives_combat_stats: false,
    stats_summary: 'Purely cosmetic — 0 direct combat stats.',
    source: 'Battle Chess, Squad Survival, Golden Path, Decoration Shop, Festivals',
    notes: 'Skip for pure F2P combat progression unless earned passively from rankings.',
    image_path: pickIcon('vip_point.png'),
  },
  {
    name: 'March Skins & Teleport Effects',
    category: 'March / Teleport Skin',
    gives_combat_stats: false,
    stats_summary: 'Visual march & teleport flair; typically cosmetic prestige (check event tooltip for rare collection milestones).',
    source: 'Seasonal Festivals, Gift of Bonding, High-tier Milestones',
    notes: 'Do not prioritize over Immortals, ToK skills, or Dragon Crystals.',
    image_path: pickIcon('sailing_icon.png'),
  }
);
kb.cosmetics_kb = cosmetics;

// 4. Add systems_kb (Lord Talents, Dragon Talents, Academy, Mythic Armor, Castle Skin Transfiguration)
kb.systems_kb = [
  {
    name: 'Lord Talents',
    unlock_requirement: 'Lord Lv 5',
    category: 'Account Progression',
    mechanics: 'Two trees: Development (building/tech speed, RSS, Gnome AP & reward boosts) and Military (combat buffs). Up to 3 preset Talent Pages.',
    f2p_tip: 'Use Development early; swap pages daily for Gnome AP reduction / doubled monster drops before farming.',
  },
  {
    name: 'Dragon Talents',
    unlock_requirement: 'Dragon Lv 55+',
    category: 'Dragon Progression',
    mechanics: 'Specializations (Wildfire, Calamity, Fissure) with prime/major/small nodes altering dragon skills and unlocking map perks like zero-AP gnome boss farming.',
    f2p_tip: 'Consumes Dragon Crystals & Gold — only push on your primary Dragon after unlocking Lv 5/15/25 core skills.',
  },
  {
    name: 'Elemental Domain & Mythic Armor',
    unlock_requirement: 'Castle Lv 55+ / Legendary Season',
    category: 'PvE Raid & Gear',
    mechanics: 'Daily rotating elemental boss raid (Water Mon, Fire Tue, etc.; all open weekends). Drops Forging Stones & Equipment Chests to transmute Lv 60 Legendary+ armor into Mythic Armor.',
    f2p_tip: 'Encourages keeping secondary elemental teams functional rather than neglecting all off-element marches.',
  },
  {
    name: 'Castle Skins, Insignias & Transfiguration',
    unlock_requirement: 'Castle Skin unlocked',
    category: 'Cosmetics & Combat Buffs',
    mechanics: 'Equipped Castle Skins grant Troop ATK/DEF/HP% buffs. Dragon skins unlock permanent Insignia bonuses. Upgradable skins (Lv 1–10) reduce troop death rate. Transfiguration (v3.0.2+) lets you wear any look while keeping your best skin stats.',
    f2p_tip: 'Save Golden Path Merit Coins for permanent Dragon Domain skins that unlock Insignia % ATK.',
  },
  {
    name: 'Academy Research',
    unlock_requirement: 'Academy Building',
    category: 'Account Progression',
    mechanics: 'Production, Military, and Defense tech trees boosting troop stats, march capacity, and economy.',
    f2p_tip: 'Time major Academy research completions inside Arms Race and KotH Stage 4 windows.',
  },
];

// 5. Add shops_kb (F2P shop priorities)
kb.shops_kb = [
  {
    name: 'Cold Coin Shop (Legion of Frostborne)',
    currency: 'Cold Coin',
    priority_buys: ['Ability Stones (Skill Stones)', 'Priority Chaos/Holy/Shadow Fragments', 'Dragon Crystals / Artifact Schematics'],
    skip_or_trap: 'Never confuse Cold Coins with Legion Marks (Legion Marks are leaderboard-only).',
  },
  {
    name: 'Valor Mark Shop (Contention of Relics)',
    currency: 'Valor Mark',
    priority_buys: ['Empress Wu / William I Fragments (if building Fire/Lightning)', 'Universal Speedups', 'Philosopher Stones'],
    skip_or_trap: 'Avoid low-value standard resources.',
  },
  {
    name: 'Golden Path Shop',
    currency: 'Merit Coin',
    priority_buys: ['Permanent Dragon Domain Castle Skins (for Insignia +1% ATK)', 'Key Immortal Chests'],
    skip_or_trap: 'Avatar frames / nameplates give 0 combat stats.',
  },
  {
    name: 'Mysterium Shop',
    currency: 'Mysterium Coin',
    priority_buys: ['Main-march Immortal Fragments', 'Speedups', 'Equipment materials'],
    skip_or_trap: 'Skip fragments for off-element heroes you never plan to build.',
  },
  {
    name: 'Alliance Shop',
    currency: 'Legion Coin',
    priority_buys: ['Peace Shields', 'Random/Targeted Teleports', 'VIP Points (early)', 'Speedups'],
    skip_or_trap: 'Always keep reserve Legion Coins for SvS/KotH shields and teleports.',
  },
  {
    name: 'Arena Shop',
    currency: 'Arena Medals',
    priority_buys: ['Priority Epic Immortal Fragments (e.g. Harald / Merlin / Attila depending on roster)'],
    skip_or_trap: 'Avoid spending on easily farmable green/blue materials.',
  },
];

// 6. Add missing PvE/PvP modes to eventsCatalog & add cosmetic_rewards to key events
const newEvents = [
  {
    name: 'Spider Boss (Titantula)',
    category: 'Alliance PvE Boss',
    duration_days: 3,
    rotation_cycle_days: 14,
    f2p_tier: 'F2P Core',
    currencies: ['Enchanted Stones', 'Dragon Chest Keys', 'Justice Points'],
    paid_vs_free: '100% F2P friendly bi-weekly alliance PvE event; #1 free source of Enchanted Stones & Dragon Chest Keys.',
    last_known_start: 'Bi-weekly alliance boss rotation',
    solo_rewards: 'Per-hit Enchanted Stones + Justice Point milestones (Training/Research/Dragon/Building Speedups & Dragon Chest Keys) + Daily Ranking Gems & Philosopher Stones.',
    alliance_rewards: 'Alliance boss kill & final blow rewards.',
    server_rewards: 'Daily Justice Point leaderboard Gems.',
    shop_rewards: 'Dragon Chest Keys open Dragon Crystal Chests.',
    cosmetic_rewards: 'None (pure progression).',
  },
  {
    name: 'Elemental Domain',
    category: 'Late-Game PvE Raid',
    duration_days: 7,
    rotation_cycle_days: 7,
    f2p_tier: 'Endgame Core (Lv 55+)',
    currencies: ['Forging Stones', 'Equipment Chests'],
    paid_vs_free: 'Free daily elemental raid unlocked in Legendary Season / Castle 55+; requires elemental team diversity.',
    last_known_start: 'Daily elemental rotation (all elements open weekends)',
    solo_rewards: 'Forging Stones & Equipment Chests to transmute Lv 60 Legendary+ armor into Mythic Armor.',
    alliance_rewards: 'None.',
    server_rewards: 'Raid clear progression.',
    shop_rewards: 'Mythic gear crafting materials.',
    cosmetic_rewards: 'None.',
  },
  {
    name: 'Mysterium / Evernight Labyrinth',
    category: 'PvE Dungeon',
    duration_days: 2,
    rotation_cycle_days: 2,
    f2p_tier: 'F2P Core',
    currencies: ['Mysterium Coins'],
    paid_vs_free: '100% F2P rogue-lite dungeon every 48h; top steady source of shards, Dragon Crystals & speedups.',
    last_known_start: 'Resets every 48 hours',
    solo_rewards: 'Chests with Immortal fragments, speedups, Dragon Crystals, and Mysterium Coins.',
    alliance_rewards: 'None.',
    server_rewards: 'None.',
    shop_rewards: 'Mysterium Shop: Fragments, Speedups, Gear materials.',
    cosmetic_rewards: 'None.',
  },
  {
    name: 'Squad Survival (SST)',
    category: 'Conquest PvP',
    duration_days: 7,
    rotation_cycle_days: 28,
    f2p_tier: 'Competitive PvP',
    currencies: ['Honor'],
    paid_vs_free: 'Battle-royale ranked Conquest PvP; ranked by highest single-match score.',
    last_known_start: 'Conquest Season rotation',
    solo_rewards: 'Personal Match Score milestones & Honor.',
    alliance_rewards: 'Squad ranking rewards.',
    server_rewards: 'Seasonal leaderboard prestige.',
    shop_rewards: 'Seasonal Honor rewards.',
    cosmetic_rewards: 'Exclusive seasonal Avatar Frames / titles.',
  },
  {
    name: 'Battle Chess',
    category: 'Tactical Mini-Game',
    duration_days: 7,
    rotation_cycle_days: 28,
    f2p_tier: 'F2P Friendly',
    currencies: ['Battle Chess Tokens'],
    paid_vs_free: 'Equalized tactical card mode pitting Immortals & Arcane cards vs opponent King — F2P skill-friendly.',
    last_known_start: 'Periodic tactical event',
    solo_rewards: 'Rank climb milestones & achievement rewards.',
    alliance_rewards: 'None.',
    server_rewards: 'Seasonal leaderboard.',
    shop_rewards: 'Milestone chests.',
    cosmetic_rewards: 'Exclusive Battle Chess Avatar Frames.',
  },
];

for (const ne of newEvents) {
  if (!kb.eventsCatalog.some((e) => e.name === ne.name)) {
    kb.eventsCatalog.push(ne);
  }
}

for (const ev of kb.eventsCatalog) {
  if (!ev.cosmetic_rewards) {
    if (ev.name.includes('Golden Path')) {
      ev.cosmetic_rewards = 'Permanent Dragon Domain Castle Skins (grant Insignia +1% ATK), Avatar Frames, Nameplates.';
    } else if (ev.name.includes('Frostborne')) {
      ev.cosmetic_rewards = 'Seasonal KvK Castle Skins, Avatar Frames & Conquest badges.';
    } else if (ev.name.includes('Contention of Relics')) {
      ev.cosmetic_rewards = 'King Crown titles & royal territory prestige.';
    } else if (ev.name.includes('Festival') || ev.name.includes('Grail')) {
      ev.cosmetic_rewards = 'Seasonal Castle Skins, Territory Decorations, March & Teleport effects.';
    }
  }
}

fs.writeFileSync(kbPath, JSON.stringify(kb, null, 2));
console.log('Expanded DB summary:', {
  immortals: kb.immortals.length,
  tokSkills: kb.tokSkills.length,
  tokWithIcons: kb.tokSkills.filter((s) => s.icon_path).length,
  items_kb: kb.items_kb.length,
  cosmetics_kb: kb.cosmetics_kb.length,
  systems_kb: kb.systems_kb.length,
  shops_kb: kb.shops_kb.length,
  eventsCatalog: kb.eventsCatalog.length,
});
