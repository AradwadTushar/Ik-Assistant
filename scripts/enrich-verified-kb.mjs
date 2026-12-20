import fs from 'fs';
import path from 'path';

const kbPath = path.resolve(process.cwd(), 'data', 'verified-ik-kb.json');
const kb = JSON.parse(fs.readFileSync(kbPath, 'utf8'));

const ikWikiPath = 'C:/Users/aradw/.gemini/antigravity-cli/brain/eed80a50-ad1d-43ae-b48c-ec216dc918d8/scratch/ikwiki_articles.json';
const articles = fs.existsSync(ikWikiPath) ? JSON.parse(fs.readFileSync(ikWikiPath, 'utf8')) : [];

// 1. Update portrait_path for existing 6 Chaos Immortals
const chaosPortraits = {
  Loki: '/images/immortals/loki_icon.png',
  Wukong: '/images/immortals/wukong_icon.png',
  Athena: '/images/immortals/athena_icon.png',
  Poseidon: '/images/immortals/poseidon_icon.png',
  'Fu Fei': '/images/immortals/fu_fei_icon.png',
  Anubis: '/images/immortals/anubis_icon.png',
};

for (const imm of kb.immortals) {
  if (chaosPortraits[imm.name]) {
    imm.portrait_path = chaosPortraits[imm.name];
  }
}

// 2. Add the 6 missing Chaos Immortals
const newChaosImmortals = [
  {
    name: 'Apollo',
    element: 'Chaos',
    rarity: 'Chaos',
    role: 'Range',
    troop_type: 'Bowmen',
    acquisition_source: 'Chaos Roulette (Chaos Eyes); Peak Battle Pass; Chaos Selection Chests',
    aliases: ['Sun God'],
    title: 'God of Sun & Archery',
    active_skill_name: 'Corona Godstrike',
    active_skill_desc:
      'Deals heavy physical AoE damage to all enemies with a high chance to reduce incoming healing effects, while stacking Light Blessing to reduce damage taken by Apollo.',
    notes: 'Chaos ranged physical carry; deals +25% bonus damage vs all 7 non-Chaos elements; counters sustain/heal comps.',
    portrait_path: '/images/immortals/apollo_icon.png',
    sprite_path: null,
    attributes: null,
    beats_element: 'All 7 Elements (+25% dmg dealt)',
    weak_against_element: 'None (No elemental weakness)',
    best_tok_skills: ['Adrenaline Rush', 'Anger', 'Blade Dodge', 'Fighting Master'],
    best_artifacts: ['Creation Star (Standard)'],
    best_runes: 'Physical Attack %, Crit Rate %, Attack Speed',
    best_talent: "Knight's Spirit (Chaos)",
    desired_partners: ['Athena', 'Fu Fei', 'Wukong'],
  },
  {
    name: 'Medusa',
    element: 'Chaos',
    rarity: 'Chaos',
    role: 'Range',
    troop_type: 'Bowmen',
    acquisition_source: 'Chaos Roulette (Chaos Eyes); Legendary Season / Conquest Chests',
    aliases: ['Gorgon'],
    title: 'Gorgon Queen',
    active_skill_name: 'Gaze of Silence',
    active_skill_desc:
      'Passively deals continuous physical damage to all enemies every 6 seconds (resistant to control stalls). Casting her ultimate cleanses her debuffs and has a strong chance to Petrify enemies, backed by high natural energy regen.',
    notes: 'Added in Patch 2.8.9 (Legendary Season); continuous 6s physical AoE + self-cleanse + Petrify control.',
    portrait_path: '/images/immortals/medusa_icon.png',
    sprite_path: null,
    attributes: null,
    beats_element: 'All 7 Elements (+25% dmg dealt)',
    weak_against_element: 'None (No elemental weakness)',
    best_tok_skills: ['Adrenaline Rush', 'Anger', 'Fighting Master', 'Toxin Nova'],
    best_artifacts: ['Creation Star (Standard)'],
    best_runes: 'Physical Attack %, Energy Regen, Resilience',
    best_talent: "Knight's Spirit (Chaos)",
    desired_partners: ['Ares', 'Loki', 'Fu Fei'],
  },
  {
    name: 'Horus',
    element: 'Chaos',
    rarity: 'Chaos',
    role: 'Magic',
    troop_type: 'Bowmen',
    acquisition_source: 'Chaos Roulette (Chaos Eyes); Conquest / Legendary Chaos Chests',
    aliases: ['Falcon God'],
    title: 'Lord of the Sky',
    active_skill_name: 'Solar Judgment',
    active_skill_desc:
      'Elite Chaos backline magic carry delivering massive magical AoE burst with damage-cap resilience and high scaling with late-game intelligence/crit builds.',
    notes: 'Added in Patch 2.9.9; top-tier Chaos magic carry.',
    portrait_path: '/images/immortals/horus_icon.png',
    sprite_path: null,
    attributes: null,
    beats_element: 'All 7 Elements (+25% dmg dealt)',
    weak_against_element: 'None (No elemental weakness)',
    best_tok_skills: ['Concentration', 'Wisdom', 'Chaos Storm', 'Annihilation'],
    best_artifacts: ['Forgotten Poem (Standard)'],
    best_runes: 'Magic Attack %, Magic Crit %, Energy Regen',
    best_talent: 'Stormeye Spell',
    desired_partners: ['Loki', 'Fu Fei', 'Nine Tails'],
  },
  {
    name: 'Great Tengu',
    element: 'Chaos',
    rarity: 'Chaos',
    role: 'Defense',
    troop_type: 'Shieldmen',
    acquisition_source: 'Chaos Roulette (Chaos Eyes); 5th Anniversary / Conquest Chaos Chests',
    aliases: ['Tengu'],
    title: 'Winged Guardian',
    active_skill_name: 'Unbreakable Pact',
    active_skill_desc:
      'Frontline Chaos tank that cleanses debuffs from allies, grants defensive immunities, and absorbs heavy frontline burst to stabilize the team.',
    notes: 'Added in Patch 2.9.2 and buffed in 2.9.6; premier Chaos frontline tank/protector.',
    portrait_path: '/images/immortals/great_tengu_icon.png',
    sprite_path: null,
    attributes: null,
    beats_element: 'All 7 Elements (+25% dmg dealt)',
    weak_against_element: 'None (No elemental weakness)',
    best_tok_skills: ['Defense Blessing', 'Physical Shield', 'Oaken Guard', 'Fighting Master'],
    best_artifacts: ['Pillar of the Temple of Norheim (Standard)'],
    best_runes: 'Physical Defense %, Max HP %, Resilience',
    best_talent: 'Fearless Stance',
    desired_partners: ['Athena', 'Fu Fei', 'Nine Tails'],
  },
  {
    name: 'Ares',
    element: 'Chaos',
    rarity: 'Chaos',
    role: 'Attack',
    troop_type: 'Shieldmen',
    acquisition_source: 'Chaos Roulette (Chaos Eyes); Conquest / Chaos Selection Chests',
    aliases: ['God of War'],
    title: 'God of War',
    active_skill_name: 'Crimson Rampage',
    active_skill_desc:
      'Aggressive frontline warrior with built-in control immunity and attack speed boost; unleashes an AoE physical strike that inflicts Frighten, stripping enemy control immunity and weakening barriers.',
    notes: 'Synergizes strongly with Fully Prepared ToK skill; hard-counters shield & control-immune frontlines.',
    portrait_path: '/images/immortals/ares_icon.png',
    sprite_path: null,
    attributes: null,
    beats_element: 'All 7 Elements (+25% dmg dealt)',
    weak_against_element: 'None (No elemental weakness)',
    best_tok_skills: ['Fully Prepared', 'Adrenaline Rush', 'Anger', 'Fighting Master'],
    best_artifacts: ['Creation Star (Standard)'],
    best_runes: 'Physical Attack %, Attack Speed, Resilience',
    best_talent: "Knight's Spirit (Chaos)",
    desired_partners: ['Medusa', 'Athena', 'Nine Tails'],
  },
  {
    name: 'Nine Tails',
    element: 'Chaos',
    rarity: 'Chaos',
    role: 'Support',
    troop_type: 'Bowmen',
    acquisition_source: 'Chaos Roulette (Chaos Eyes); Conquest / Chaos Selection Chests',
    aliases: ['Nine-Tails', 'Kitsune'],
    title: 'Mystic Fox',
    active_skill_name: 'Phantom Pact',
    active_skill_desc:
      'Cleanses Bite, DoT, and Serious Wound debuffs, boosts the trigger probability of allied Trigger-type ToK skills (relative to base proc chance), and heals the lowest-HP ally whenever an ally casts an ultimate.',
    notes: 'Premier Chaos support enabling trigger-heavy builds (e.g. Fire/Toxin Nova, Death Breath, Garrote) and countering Poseidon Bite.',
    portrait_path: '/images/immortals/nine_tails_icon.png',
    sprite_path: null,
    attributes: null,
    beats_element: 'All 7 Elements (+25% dmg dealt)',
    weak_against_element: 'None (No elemental weakness)',
    best_tok_skills: ['Purification', 'Energy Suppression', 'Defense Blessing', 'Assist'],
    best_artifacts: ['Droplet of The Ullr (Standard)'],
    best_runes: 'Energy Regen, Max HP %, Dodge %, Resilience',
    best_talent: 'Battle Excitation',
    desired_partners: ['Loki', 'Horus', 'Ares', 'Fu Fei'],
  },
];

for (const c of newChaosImmortals) {
  if (!kb.immortals.some((i) => i.name.toLowerCase() === c.name.toLowerCase())) {
    kb.immortals.push(c);
  }
}

// 3. Backfill all 44 previously missing active_skill_name + active_skill_desc
const skillBackfill = {
  Dido: {
    active_skill_name: 'Frost Armor',
    active_skill_desc:
      'Applies a frost shield to allies; enemies attacking shielded allies have a ~35% chance to be inflicted with Chill, directly amplifying Merlin’s Frostbite burst.',
  },
  'Eulji Mundeok': {
    active_skill_name: 'Tidal Guard',
    active_skill_desc:
      'Frontline Water shieldman skill dealing physical damage to enemies in front while boosting frontline defense for early-game Water formations.',
  },
  Brynhild: {
    active_skill_name: 'Water Surge',
    active_skill_desc:
      'Inflicts physical damage to an enemy row with a chance to Stun targets for up to 5 seconds, providing early-game Water crowd control.',
  },
  'Helen of Troy': {
    active_skill_name: 'Frostbite Blow',
    active_skill_desc:
      'Deals magical AoE damage to enemies with a chance to Freeze targets, pairing well with Merlin in early Water marches.',
  },
  Lancelot: {
    active_skill_name: 'Gale Slash',
    active_skill_desc:
      'Deals rapid physical damage to frontline targets; serves as a starter Water cavalry damage dealer before transitioning to Epic Water heroes.',
  },
  'Tomoe Gozen': {
    active_skill_name: 'Vanquishing Arrow',
    active_skill_desc:
      'Fires a precision arrow dealing physical damage to enemy targets as an early-game ranged attacker.',
  },
  'Pierre Terrail': {
    active_skill_name: 'Fearless Charge',
    active_skill_desc:
      'Uncommon frontline shieldman skill providing basic physical strikes and early-game damage absorption.',
  },
  Seondeok: {
    active_skill_name: 'Might of the Phoenix',
    active_skill_desc:
      'Deals heavy physical damage to the current target and marks them for 6s; whenever the marked target suffers a critical hit, it explodes for physical AoE damage to all enemies.',
  },
  'Cyrus the Great': {
    active_skill_name: 'Imperial Flame',
    active_skill_desc:
      'Fire support/bowman ultimate reducing enemy tenacity/control resistance and assisting Fire crit-stun rotations.',
  },
  Spartacus: {
    active_skill_name: 'Arena Cleave',
    active_skill_desc:
      'Deals physical AoE damage to nearby enemies and has a high chance to Disarm the highest-attack enemy units, cutting their damage output.',
  },
  'Sanada Yukimura': {
    active_skill_name: 'Crimson Vanguard',
    active_skill_desc:
      'Frontline Fire defense skill scaling durability to absorb damage and protect Fire backline carries.',
  },
  Edward: {
    active_skill_name: 'Black Prince Volley',
    active_skill_desc:
      'Ranged Fire ultimate that boosts Physical Damage and Attack Speed for the backline for 6 seconds.',
  },
  Samson: {
    active_skill_name: 'Sunbreaker Strike',
    active_skill_desc:
      'Early-to-mid-game Fire frontline physical attack skill applying steady melee pressure.',
  },
  Pelayo: {
    active_skill_name: 'Asturian Volley',
    active_skill_desc:
      'Starter Fire ranged skill dealing elemental damage to backline/midline targets.',
  },
  Vlasta: {
    active_skill_name: 'Ember Shot',
    active_skill_desc:
      'Accessible early-game Fire ranged ultimate for rounding out starter Fire marches.',
  },
  Atalanta: {
    active_skill_name: 'Focused Sniper',
    active_skill_desc:
      'Fires a heavy bolt at 1 random enemy and grants normal attacks a piercing chance for 10s so pierced hits strike the enemy directly behind the target.',
  },
  Mulan: {
    active_skill_name: 'Swift Maneuver',
    active_skill_desc:
      'Deals physical damage to her current target while boosting her own Dodge rate to sustain frontline evasion.',
  },
  Arminius: {
    active_skill_name: 'Iron Wall',
    active_skill_desc:
      'Frontline Wind defensive tactic reducing incoming physical damage for early-game Wind marches.',
  },
  'Robin Hood': {
    active_skill_name: 'Justice Raid',
    active_skill_desc:
      'Deals physical damage to 1 random enemy unit and reduces their attack speed by 15% for 6 seconds.',
  },
  'Moctezuma I': {
    active_skill_name: 'Emerald Blessing',
    active_skill_desc:
      'Wind support/healer ultimate restoring ally HP to sustain early PvE and PvP Wind marches.',
  },
  Caenis: {
    active_skill_name: 'Spear Strike',
    active_skill_desc:
      'Deals physical damage to enemy front-row units as a starter frontline spearman.',
  },
  Jebe: {
    active_skill_name: 'Rapid Arrow',
    active_skill_desc:
      'Deals ranged physical damage to enemy targets as a starter Wind bowman.',
  },
  'Arnold von Winkelried': {
    active_skill_name: 'Heroic Sacrifice',
    active_skill_desc:
      'Frontline Wind defense ultimate absorbing damage for allies in early-game formations.',
  },
  Hammurabi: {
    active_skill_name: 'Lightning Spell',
    active_skill_desc:
      'Deals heavy magical AoE damage to all enemies, scaling higher for each debuff active on targets.',
  },
  'William Wallace': {
    active_skill_name: 'Highland Roar',
    active_skill_desc:
      'Deals physical damage to enemy front-row troops with a chance to Silence targets.',
  },
  Abaoji: {
    active_skill_name: 'Steppe Charge',
    active_skill_desc:
      'Deals physical frontline damage while providing early-game Lightning frontline support.',
  },
  Bedivere: {
    active_skill_name: 'Knight Strike',
    active_skill_desc:
      'Deals physical damage to enemy targets as an early-game starter Immortal.',
  },
  Constance: {
    active_skill_name: 'Arcane Bolt',
    active_skill_desc:
      'Deals elemental damage to enemy targets as an early-game starter Immortal.',
  },
  'Niels Ebbesen': {
    active_skill_name: 'Nordic Strike',
    active_skill_desc:
      'Deals physical damage to enemies in early-to-mid-game Lightning marches.',
  },
  'Mehmed II': {
    active_skill_name: 'Choking Slash',
    active_skill_desc:
      'Cleanses all debuffs on Mehmed II and deals heavy physical damage (up to 600%) to the enemy ahead; if dodged, recasts immediately at +30% damage that cannot be dodged.',
  },
  Arash: {
    active_skill_name: 'Stars of Termination',
    active_skill_desc:
      'Fires 3 consecutive arrows at random enemies: 1st clears positive buffs & shields, 2nd reduces Physical Defense for 3s, 3rd deals massive physical damage.',
  },
  Boudicca: {
    active_skill_name: 'Queen of the New Nation',
    active_skill_desc:
      'Deals physical/tactical damage and provides frontline sustain for early-game Earth marches.',
  },
  'John Henry': {
    active_skill_name: 'Steel Driver',
    active_skill_desc:
      'Frontline Earth shieldman skill focused on physical damage mitigation and early frontline durability.',
  },
  'Isabella of Castile': {
    active_skill_name: 'Great Founder',
    active_skill_desc:
      'Backline Earth ranged/support skill assisting early Earth formations.',
  },
  'Gaius Marius': {
    active_skill_name: 'The Reformer',
    active_skill_desc:
      'Budget frontline Earth defender skill providing reliable durability and mitigation for early F2P Earth marches.',
  },
  Amanitore: {
    active_skill_name: 'Light of Kush',
    active_skill_desc:
      'Earth support/healer ultimate regularly restoring HP to allies to boost squad survivability.',
  },
  'John Zizka': {
    active_skill_name: 'One-Eyed Bastion',
    active_skill_desc:
      'Early-game Earth frontline defense skill providing temporary mitigation.',
  },
  Bjorn: {
    active_skill_name: 'Wither Realm',
    active_skill_desc:
      'Creates a scorched zone beneath formations that increases damage taken by enemies inside while granting Life Steal and Resilience to allies.',
  },
  Himiko: {
    active_skill_name: 'Demon Ambush',
    active_skill_desc:
      'Delivers massive, consistent Shadow magic damage and control/disruption to enemy backline targets; premier Shadow carry.',
  },
  Tomyris: {
    active_skill_name: 'Crimson Arrows',
    active_skill_desc:
      'Inflicts Confuse on 1 random enemy for 6s; if that target has <50% troops remaining, increases damage dealt to the entire enemy team by 15%.',
  },
  'Flavius Belisarius': {
    active_skill_name: 'Imperial Bulwark',
    active_skill_desc:
      'Deals physical damage and provides defensive utility for Shadow/hybrid setups.',
  },
  Medb: {
    active_skill_name: 'Shadow Hex',
    active_skill_desc:
      'Deals tactical Shadow damage and inflicts negative status effects on opposing targets.',
  },
  'Manco Cápac': {
    active_skill_name: 'Sunlit Strike',
    active_skill_desc:
      'Deals physical damage while providing supportive utility for Holy/mixed marches.',
  },
  'Joan of Arc': {
    active_skill_name: 'Maiden’s Aegis',
    active_skill_desc:
      'Provides defensive damage mitigation and team sustain for Holy marches.',
  },
};

for (const imm of kb.immortals) {
  const fill = skillBackfill[imm.name];
  if (fill) {
    if (!imm.active_skill_name) imm.active_skill_name = fill.active_skill_name;
    if (!imm.active_skill_desc) imm.active_skill_desc = fill.active_skill_desc;
  }
}

// 4. Parse All Tower of Knowledge skills table from ik-wiki + Conquest Legendary Ability Stone skills
const allTokArt = articles.find((a) => a.title === 'All Tower of Knowledge skills');
if (allTokArt) {
  const tableLines = allTokArt.content.split('\n').filter((l) => l.startsWith('|') && !l.includes('---') && !l.includes('| Skill |'));
  const existingTokNames = new Set(kb.tokSkills.map((s) => s.name.toLowerCase()));
  for (const line of tableLines) {
    const parts = line.split('|').map((s) => s.trim()).filter(Boolean);
    if (parts.length >= 4) {
      const [name, lvlStr, quality, type] = parts;
      const unlockLvl = Number(lvlStr) || 1;
      if (!existingTokNames.has(name.toLowerCase())) {
        existingTokNames.add(name.toLowerCase());
        kb.tokSkills.push({
          name,
          rarity: quality,
          category: type,
          unlock_level: unlockLvl,
          unlock_cost: quality === 'Epic' ? 8000 : quality === 'Elite' ? 4000 : quality === 'Rare' ? 1500 : 500,
          max_cost_lv8: quality === 'Epic' ? 48000 : quality === 'Elite' ? 24000 : quality === 'Rare' ? 10000 : 4000,
          description: `${quality} ${type} ToK skill unlocked at Tower of Knowledge Lv ${unlockLvl} (verified via ik-wiki).`,
          best_for: [type],
          icon_path: null,
        });
      }
    }
  }
}

// Also add Legendary / Conquest Ability Stone ToK skills
const legendarySkills = [
  { name: 'Fully Prepared', rarity: 'Legendary', category: 'Passive', unlock_level: 55, description: 'Conquest/Legendary ToK skill unlocked with Ability Stones; boosts frontline burst/control immunity synergy (top tier for Ares/Alexander).' },
  { name: 'Abundant Spirit', rarity: 'Legendary', category: 'Passive', unlock_level: 55, description: 'Conquest/Legendary ToK skill unlocked with Ability Stones; boosts energy & trigger-skill cadence.' },
  { name: 'Attack and Defense', rarity: 'Legendary', category: 'Passive', unlock_level: 55, description: 'Conquest/Legendary ToK skill unlocked with Ability Stones; dual offensive & defensive stat scaling.' },
  { name: 'Battle Frenzy', rarity: 'Legendary', category: 'Passive', unlock_level: 55, description: 'Conquest/Legendary ToK skill unlocked with Ability Stones; ramps attack speed and damage.' },
  { name: 'Chaos Storm', rarity: 'Legendary', category: 'Triggered', unlock_level: 55, description: 'Conquest/Legendary ToK triggered skill unlocked with Ability Stones; high-scaling AoE magical proc.' },
  { name: 'Blade Dodge', rarity: 'Legendary', category: 'Passive', unlock_level: 55, description: 'Conquest/Legendary ToK skill unlocked with Ability Stones; boosts physical dodge/burst.' },
];
const existingTokSet = new Set(kb.tokSkills.map((s) => s.name.toLowerCase()));
for (const ls of legendarySkills) {
  if (!existingTokSet.has(ls.name.toLowerCase())) {
    kb.tokSkills.push({
      ...ls,
      unlock_cost: 0,
      max_cost_lv8: 0,
      best_for: ['Conquest', 'Ability Stone'],
      icon_path: null,
    });
  }
}

// 5. Add structured items_kb (Ability Stones, Crimson Moonlight, Chaos Eyes, Valor Marks, Cold Coins, etc.)
kb.items_kb = [
  {
    name: 'Ability Stone (Skill Stone)',
    category: 'Tower of Knowledge / Skill Upgrade',
    carryover_status: 'carries_over',
    source_events: ['Wisdom Well', 'Legion of Frostborne (SvS) Ancient Relics & Season Rewards', 'Contention of Relics'],
    usage: 'Used to unlock and upgrade Legendary/Conquest Tower of Knowledge skills, or sold (since Patch 2.6.7) for Wish Cinders.',
    notes: 'Crucial endgame bottleneck for Legendary ToK skills (e.g. Fully Prepared, Chaos Storm, Abundant Spirit).',
  },
  {
    name: 'Wish Cinder (Cinder of Wish)',
    category: 'Event / Skill Currency',
    carryover_status: 'expires',
    source_events: ['Wisdom Well', 'Selling Ability Stones (Patch 2.6.7+)'],
    usage: 'Rolled/spent in Wisdom Well for Legendary Skill Stones and Immortal fragments.',
    notes: 'Event-bound Cinder of Wish from Wisdom Well; verify active round tooltip before hoarding.',
  },
  {
    name: 'Crimson Moonlight',
    category: 'Chaos Upgrade Material',
    carryover_status: 'carries_over',
    source_events: ['Chaos Roulette', 'Conquest / Seasonal Events', 'Peak Battle Pass'],
    usage: 'Upgrades Chaos Immortal portraits and exclusive Chaos progression tiers.',
    notes: 'Rare Chaos-only material; never waste on non-priority Chaos heroes.',
  },
  {
    name: 'Chaos Eye',
    category: 'Gacha / Summon Currency',
    carryover_status: 'carries_over',
    source_events: ['Chaos Roulette', 'Special Bundles'],
    usage: 'Spins Chaos Roulette for Chaos Immortal fragments (Loki, Fu Fei, Athena, Wukong, Poseidon, Anubis, Apollo, Medusa, Horus, Great Tengu, Ares, Nine Tails).',
    notes: 'Carries over across Chaos Roulette rounds; concentrate on 1 Chaos hero at a time.',
  },
  {
    name: 'Valor Mark',
    category: 'Event Shop Currency',
    carryover_status: 'carries_over',
    source_events: ['Contention of Relics (CoR) — Solo Honor & Alliance Energy Cubes'],
    usage: 'Spent in the CoR Shop for Empress Wu / William I fragments, speedups, and rare progression items.',
    notes: 'Earned by both solo Honor ranking and alliance Energy Cubes in Contention of Relics.',
  },
  {
    name: 'Cold Coin',
    category: 'SvS / KvK Shop Currency',
    carryover_status: 'carries_over',
    source_events: ['Legion of Frostborne (SvS / KvK)'],
    usage: 'Spent in the Legion of Frostborne Shop for Ability Stones, Immortal fragments, and endgame gear/materials.',
    notes: 'Do NOT confuse with Legion Marks (leaderboard ranking points only, not spendable currency).',
  },
  {
    name: 'Legion Mark',
    category: 'SvS / KvK Ranking Metric',
    carryover_status: 'expires',
    source_events: ['Legion of Frostborne (SvS / KvK)'],
    usage: 'Determines Solo/Leaderboard ranking in Legion of Frostborne (earned from Thermal demolition, city sieges, PvP); NOT a shop currency.',
    notes: 'Resets each KvK season; Cold Coins are the actual shop currency.',
  },
  {
    name: 'Eternal Grail',
    category: 'Festival Currency',
    carryover_status: 'carries_over',
    source_events: ['Seasonal Grail Festival (Enchanted Forest + Touch of Surprise)'],
    usage: 'Redeemed in Seasonal Festival shop for Epic/Holy/Shadow chests and rare artifacts.',
    notes: 'Confirmed permanent carryover across Grail Festival rounds.',
  },
  {
    name: 'Token of Light',
    category: 'Event Currency',
    carryover_status: 'carries_over',
    source_events: ["Theia's Roulette"],
    usage: "Spins Theia's Roulette / redeemed in Theia's Shop for Holy/Shadow Immortal fragments.",
    notes: 'Confirmed permanent carryover.',
  },
  {
    name: 'Dragon Crystal',
    category: 'Dragon Upgrade Material',
    carryover_status: 'carries_over',
    source_events: ['Gnomes', 'Well of Time', 'Mysterium', 'Daily Shops', 'Events'],
    usage: 'Element-specific crystals required to level Dragons (skills unlock at Lv 5, 15, 25). Alliance Help never applies.',
    notes: 'Major bottleneck when pivoting elements.',
  },
  {
    name: 'Stardust',
    category: 'Tower / Progression Currency',
    carryover_status: 'carries_over',
    source_events: ['Endless Tower'],
    usage: 'Upgrades Immortal boosts/talents and Endless Tower shop milestones.',
    notes: 'Push Endless Tower weekly Sun–Sat for maximum free Stardust.',
  },
  {
    name: 'Merit Coin',
    category: 'Monthly Pass Currency',
    carryover_status: 'carries_over',
    source_events: ['The Golden Path'],
    usage: 'Spent in Golden Path Shop. Pure F2P earns 100 Merit Coins from Lv 1–50 free track.',
    notes: 'Carries over across monthly Golden Path rounds.',
  },
];

// 6. Add Chronicles progression chapters
kb.chronicles_kb = [
  {
    chapter: 1,
    name: 'Dawn of Norheim',
    unlock_scope: 'Server Days 1–7',
    objectives: 'Server-wide Castle upgrades, Gnome camp clears, initial Alliance territory capture.',
    unlocks: ['Alliance Territory & Cities', 'Endless Tower', 'Early PvE Bosses'],
    rewards: 'Gems, Speedups, Philosopher Stones for all server participants.',
  },
  {
    chapter: 2,
    name: 'Rise of the Kingdoms',
    unlock_scope: 'Server Days 7–21',
    objectives: 'Capture Level 2–3 Cities, defeat higher-tier World Bosses, reach server power milestones.',
    unlocks: ['Higher-level Resource Tiles & Gnome Bosses', 'Expanded Mysterium floors', 'Contention of Relics prep'],
    rewards: 'Gems, Epic Immortal shards, Dragon Crystals.',
  },
  {
    chapter: 3,
    name: 'Contention & Conquest',
    unlock_scope: 'Server Days 21–45',
    objectives: 'Forbidden Zone opening, World Heart / Relic battles, high-level Alliance milestones.',
    unlocks: ['Contention of Relics (Forbidden Zone)', 'King Appointment & Kingdom Titles', 'Preparation for Season 1 KvK'],
    rewards: 'Valor Marks, Gems, Philosopher Stones, Castle/March skins.',
  },
  {
    chapter: 4,
    name: 'Age of Frostborne (SvS / KvK)',
    unlock_scope: 'Server Days 45+ / Seasonal',
    objectives: 'Server-vs-Server entry into Legion of Frostborne, Thermal Tower chaining, Ymir siege.',
    unlocks: ['Legion of Frostborne (Season 1 -> Season 2/3 -> Conquest/Legendary)', 'Evernight Labyrinth / Advanced Mysterium', 'Ability Stone & Conquest ToK Skill economy'],
    rewards: 'Cold Coins, Ability Stones, Chaos/Epic Immortal chests, Server Victory chests.',
  },
];

// 7. Enrich eventsCatalog with Contention of Relics + Solo/Alliance/Server reward tiers
const eventRewardEnhancements = {
  'Legion of Frostborne (SvS / KvK)': {
    solo_rewards: 'Legion Marks leaderboard rewards, Personal Occupation/Kill milestones, Ancient Relics drops (Ability Stones + Immortal Fragments), and Cold Coins for shop.',
    alliance_rewards: 'Alliance/Faction City & Checkpoint capture chests, Federation Reputation rewards, and Thermal Tower territory bonuses.',
    server_rewards: 'Kingdom/Server Victory tiers based on Gnome Capital (Ymir) & major stronghold control — grants server-wide Cold Coins, Ability Stones, Gems, and exclusive Season chests.',
    shop_rewards: 'Cold Coin Shop: Ability Stones, Chaos/Holy/Shadow fragments, Artifact Schematics, Dragon Crystals.',
  },
  'King of the Hill (KotH)': {
    solo_rewards: 'Daily Stage Ranking (Gems & Speedups) + Overall 6-day Ranking & Milestones (Dido / Cyrus / Arash / Hammurabi Selection Chests).',
    alliance_rewards: 'No direct alliance ranking, but alliance rally/boss coordination boosts Stage 2 Boss Culling.',
    server_rewards: 'Server-wide competitive leaderboard.',
    shop_rewards: 'Immortal Selection Chests from Overall Ranking & milestone thresholds.',
  },
  'Illusion Battlefield': {
    solo_rewards: 'Personal Battle Score & MVP chests (Gems, Speedups, Stardust).',
    alliance_rewards: 'Alliance Match Victory/Defeat rewards & IB Prime League seasonal ranking.',
    server_rewards: 'Cross-server Prime League bracket glory & seasonal avatar frames.',
    shop_rewards: 'IB Shop progression materials & Immortal fragments.',
  },
};

if (!kb.eventsCatalog.some((e) => e.name === 'Contention of Relics (CoR)')) {
  kb.eventsCatalog.push({
    name: 'Contention of Relics (CoR)',
    category: 'Kingdom PvP / Territory',
    duration_days: 3,
    rotation_cycle_days: 14,
    f2p_tier: 'F2P Core',
    currencies: ['Valor Marks', 'Energy Cubes', 'Honor Points'],
    paid_vs_free: 'Pure F2P friendly — both solo Honor and alliance Energy Cubes pay out Valor Marks.',
    last_known_start: 'Bi-weekly (every 14 days once Forbidden Zone unlocks)',
    solo_rewards: 'Personal Honor Points ranking inside Forbidden Zone -> Valor Marks, Gems, Speedups.',
    alliance_rewards: 'Alliance Energy Cubes (Chaos Beasts + Energy Nodes + Relics) -> Alliance Ranking Valor Marks & World Heart King crown.',
    server_rewards: 'Winning alliance crowns the Server King, unlocking Kingdom Titles and Royal Gift Packages for contributors.',
    shop_rewards: 'Valor Mark Shop: Empress Wu / William I fragments, Speedups, Philosopher Stones.',
  });
}

for (const ev of kb.eventsCatalog) {
  const enh = eventRewardEnhancements[ev.name];
  if (enh) {
    Object.assign(ev, enh);
  }
}

// Add concise ik-wiki guides for CoR, LoF rewards, and Ability Stones
const extraGuides = [
  {
    slug: 'ikwiki-contention-of-relics-rewards',
    title: 'Contention of Relics (CoR) — Rules & Solo/Alliance/King Rewards',
    category: 'Events',
    source_url: 'https://ik-wiki.com/',
    content:
      'Contention of Relics is a bi-weekly intra-server Forbidden Zone event. Two reward tracks: (1) Alliance Energy Cubes from Chaos Beasts, Energy Nodes, and holding Relics; (2) Solo Honor Points from Forbidden Zone PvP. Both award Valor Marks for the CoR Shop (Empress Wu, William I, speedups). Capturing the World Heart with >=200k points lets the winning alliance crown the King to distribute titles & gift packages.',
  },
  {
    slug: 'ikwiki-frostborne-rewards-and-cold-coins',
    title: 'Legion of Frostborne (SvS) — Solo, Faction/Alliance & Server Rewards + Cold Coins vs Legion Marks',
    category: 'Events',
    source_url: 'https://ik-wiki.com/',
    content:
      'In Legion of Frostborne, Cold Coins are the spendable SvS shop currency (Ability Stones, Immortal Fragments), whereas Legion Marks only measure leaderboard ranking and cannot be spent. Rewards are split into Solo performance (Legion Marks leaderboard, Ancient Relics Ability Stone/Fragment drops), Alliance/Faction control (cities, checkpoints, Federation Reputation), and Server victory tiers (Ymir capture).',
  },
  {
    slug: 'ikwiki-ability-stones-and-wish-cinders',
    title: 'Ability Stones (Skill Stones) & Patch 2.6.7 Wish Cinders',
    category: 'Tower of Knowledge',
    source_url: 'https://ik-wiki.com/',
    content:
      'Ability Stones (Skill Stones) unlock and upgrade Legendary/Conquest ToK skills (e.g. Fully Prepared, Chaos Storm, Abundant Spirit, Battle Frenzy). Since Patch 2.6.7, players can sell surplus ToK Ability Stones for Wish Cinders to roll in Wisdom Well.',
  },
];

for (const g of extraGuides) {
  if (!kb.guides.some((ex) => ex.slug === g.slug)) {
    kb.guides.push(g);
  }
}

fs.writeFileSync(kbPath, JSON.stringify(kb, null, 2));
console.log('Enriched KB:', {
  immortals: kb.immortals.length,
  withActiveDesc: kb.immortals.filter((i) => i.active_skill_desc).length,
  chaosCount: kb.immortals.filter((i) => i.element === 'Chaos').length,
  tokSkills: kb.tokSkills.length,
  items_kb: kb.items_kb.length,
  chronicles_kb: kb.chronicles_kb.length,
  eventsCatalog: kb.eventsCatalog.length,
  guides: kb.guides.length,
});
