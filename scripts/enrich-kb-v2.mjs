import fs from 'fs';
import path from 'path';

const kbPath = path.resolve(process.cwd(), 'data', 'verified-ik-kb.json');
const kb = JSON.parse(fs.readFileSync(kbPath, 'utf8'));

// 1. Enrich ToK skills with exact mechanics, percentages, and eligibility tags
const TOK_ENRICHMENTS = {
  'Adrenaline Rush': {
    description: '50% chance on each Normal Attack to grant +100 extra Energy (post-2.8.1). Core energy accelerator on normal-attack carries.',
    eligible_troops: ['All'],
    eligible_roles: ['Attack', 'Defense', 'Range'],
    damage_type: 'Utility',
  },
  'Oaken Guard': {
    description: 'For the first 18s of battle, reduces Physical Damage received by 3 random allied Immortals by 50% (at Lv 8).',
    eligible_troops: ['All'],
    eligible_roles: ['All'],
    damage_type: 'Defensive',
  },
  'Defense Blessing': {
    description: 'For the first 12s of battle, reduces all damage received by the entire march. Strong F2P opening mitigation before Oaken Guard.',
    eligible_troops: ['All'],
    eligible_roles: ['All'],
    damage_type: 'Defensive',
  },
  Cleave: {
    description: '75% chance on each Normal Attack to deal 75% Physical Damage (at Lv 8) to 2 nearby enemy units.',
    eligible_troops: ['All'],
    eligible_roles: ['Attack', 'Defense', 'Range'],
    damage_type: 'Physical',
  },
  'Fighting Master': {
    description: 'Grants permanent Control Immunity (stuns, silences, roots) and reduces incoming Ultimate Skill damage by up to 40% (at Lv 8).',
    eligible_troops: ['All'],
    eligible_roles: ['All'],
    damage_type: 'Defensive',
  },
  Concentration: {
    description: 'Increases Magical Damage dealt by the equipped Immortal by +30% (at Lv 8). Direct damage multiplier; core on Mages.',
    eligible_troops: ['All'],
    eligible_roles: ['Magic'],
    damage_type: 'Magical',
  },
  Anger: {
    description: 'Increases Physical Damage dealt by the equipped Immortal by +30% (at Lv 8). Direct damage multiplier; core on physical carries.',
    eligible_troops: ['All'],
    eligible_roles: ['Attack', 'Range', 'Defense'],
    damage_type: 'Physical',
  },
  Dominate: {
    description: 'Increases Physical Attack for Shieldmen & Spearmen ONLY (NOT Cavalry or Bowmen).',
    eligible_troops: ['Shieldmen', 'Spearmen'],
    eligible_roles: ['Attack', 'Defense'],
    damage_type: 'Physical',
  },
  Ignite: {
    description: 'Increases Magical Attack for Magic-class Immortals ONLY.',
    eligible_troops: ['All'],
    eligible_roles: ['Magic'],
    damage_type: 'Magical',
  },
  'Energy Suppression': {
    description: 'Reduces Energy Regeneration Speed of the entire enemy team by 50% for the first 12s of battle (at Lv 8).',
    eligible_troops: ['All'],
    eligible_roles: ['All'],
    damage_type: 'Utility',
  },
  Weakness: {
    description: 'Aura (max 1 Aura per Immortal): Reduces enemy army Resilience by 20% (at Lv 8), boosting your march Crit Rate.',
    eligible_troops: ['All'],
    eligible_roles: ['All'],
    damage_type: 'Utility',
  },
  Misleading: {
    description: 'Aura (max 1 Aura per Immortal): Reduces enemy army Accuracy by 20% (at Lv 8), effectively granting +20% Dodge.',
    eligible_troops: ['All'],
    eligible_roles: ['All'],
    damage_type: 'Defensive',
  },
  Coercion: {
    description: 'Aura (max 1 Aura per Immortal): Reduces enemy army Dodge Rate by 20% (at Lv 8); counters Wind/Holy dodge comps.',
    eligible_troops: ['All'],
    eligible_roles: ['All'],
    damage_type: 'Utility',
  },
  Shelter: {
    description: 'Aura (max 1 Aura per Immortal): Gives allies a 50% chance to recover HP when taking damage (countered by Wound/anti-heal).',
    eligible_troops: ['All'],
    eligible_roles: ['All'],
    damage_type: 'Support',
  },
  Malice: {
    description: 'Aura (max 1 Aura per Immortal): Reduces all enemies Critical Strike Rate; strong PvP defensive aura.',
    eligible_troops: ['All'],
    eligible_roles: ['All'],
    damage_type: 'Defensive',
  },
  'Life Link': {
    description: 'Redirects/shares a portion of damage taken by your highest-attack ally onto the tank.',
    eligible_troops: ['All'],
    eligible_roles: ['Defense'],
    damage_type: 'Defensive',
  },
  Combo: {
    description: 'Grants a chance after each Normal Attack to trigger an extra normal physical strike. Strong with Attack Speed buffs.',
    eligible_troops: ['All'],
    eligible_roles: ['Attack', 'Defense', 'Range'],
    damage_type: 'Physical',
  },
};

for (const sk of kb.tokSkills || []) {
  const enr = TOK_ENRICHMENTS[sk.name];
  if (enr) {
    sk.description = enr.description;
    sk.eligible_troops = enr.eligible_troops;
    sk.eligible_roles = enr.eligible_roles;
    sk.damage_type = enr.damage_type;
  } else {
    sk.eligible_troops = sk.eligible_troops || ['All'];
    sk.eligible_roles = sk.eligible_roles || ['All'];
    sk.damage_type =
      sk.damage_type ||
      (/magic/i.test(sk.description)
        ? 'Magical'
        : /physical/i.test(sk.description)
        ? 'Physical'
        : /hp|heal|recover/i.test(sk.description)
        ? 'Support'
        : /shield|damage taken|dodge|defense|immunity/i.test(sk.description)
        ? 'Defensive'
        : 'Utility');
  }
  sk.stacking_rule =
    sk.category === 'Aura'
      ? 'Max 1 Aura per Immortal; same Aura does not stack across march.'
      : 'Identical ToK skills do not stack on the same march.';
}

// 2. Expand Unique / Exclusive Artifacts across verified Immortals
const UNIQUE_ARTIFACTS = [
  ['Harald III', 'Figurehead of War Dragon', 'Attack'],
  ['Attila the Hun', "Celestial's Blade", 'Attack'],
  ['Merlin', "Dragon's Prophecy", 'Magic'],
  ['Yoshitsune', 'Scroll of the Tiger', 'Range'],
  ['Ramesses II', "The Sun's Gift", 'Attack'],
  ['Ragnar', 'War Helm', 'Defense'],
  ['Margaret I', 'Alliance Seal', 'Range'],
  ['Alexander the Great', "Homer's Epic", 'Attack'],
  ['Charles the Great', 'Grasps of Glory', 'Defense'],
  ['Leonidas', "Titan's Prove", 'Defense'],
  ['Cleopatra', 'The Eternal Serpent', 'Magic'],
  ['Arash', "Champion's Arrow", 'Range'],
  ['Mehmed II', 'Code of Order', 'Attack'],
  ['Yi Sun-Shin', 'Spear Ship', 'Defense'],
  ['Hannibal Barca', 'The War Colossus', 'Attack'],
  ['Saladin', 'Wings of War', 'Attack'],
  ['King Arthur', 'Scabbard of Avalon', 'Defense'],
  ['Atalanta', 'Protection of the Moon', 'Range'],
  ['Baldwin IV', 'The Silver Mask of Baldwin', 'Magic'],
  ['Matilda of Flanders', 'Bayeux Tapestry', 'Support'],
  ['Toyotomi Hideyoshi', 'Order of Peace', 'Defense'],
  ['Hippolyta', "Goddesses' Waist Belt", 'Attack'],
  ['Frederick I', 'Crown of Flame', 'Attack'],
  ['William I', 'The Domesday Book', 'Attack'],
  ['Ashoka', 'The Legendary Pillar', 'Range'],
  ['Seondeok', 'Endless Artwork', 'Range'],
  ['Empress Wu', 'Locana Buddha', 'Magic'],
  ['Trajan', "Trajan's Column", 'Defense'],
  ['Richard I', 'Death and Glory', 'Defense'],
  ['Peter the Great', 'Justice Grasp', 'Attack'],
  ['El Cid', 'The Song of the Cid', 'Defense'],
  ['Yi Seong-gye', 'The Code of Gyeongguk', 'Range'],
  ['Genghis Khan', 'Great Code of Genghis Khan', 'Range'],
  ['Hammurabi', 'The Totem of Order', 'Magic'],
  ['Tokugawa Ieyasu', 'Golden Blunderbuss', 'Defense'],
  ['Louis IX', 'Justice Grasp', 'Attack'],
  ['Bjorn', 'Source of Terror', 'Defense'],
  ['Siegfried', "Dark Dragon's Blood", 'Attack'],
  ['Elizabeth Báthory', "Vampire's Glass", 'Range'],
  ['Himiko', 'The Golden Seal', 'Magic'],
  ['Tutankhamun', 'Meteoric Dagger', 'Attack'],
  ['Julius Caesar', 'Julian Calendar', 'Defense'],
  ['Gilgamesh', 'Uluk Relief', 'Range'],
  ['Manco Cápac', 'Barricade of Light', 'Attack'],
  ['Nebuchadnezzar II', 'The Ishtar Gate', 'Range'],
  ['Khubilai Khan', 'The Code of Yuan', 'Attack'],
  ['Wukong', 'Heart of Spiritual Stone', 'Attack'],
  ['Loki', 'Inferno Crown', 'Magic'],
];

const existingArtNames = new Set((kb.artifacts || []).map((a) => a.name.toLowerCase()));
for (const [immName, artName, role] of UNIQUE_ARTIFACTS) {
  if (!existingArtNames.has(artName.toLowerCase())) {
    kb.artifacts.push({
      name: artName,
      immortal_name: immName,
      class_role: role,
      is_exclusive: true,
      effect: `Exclusive Unique Artifact for ${immName} (${role}). Upgrades ${immName}'s signature skill and primary combat stats.`,
      materials_required: 'Artifact Schematic + Gold + Forge Materials (Blessings of Triss / Throne / Stellar Compass / Pinball)',
      icon_path: null,
    });
    existingArtNames.add(artName.toLowerCase());
  }
}

// 3. Structured Element Counter Matrix & March Archetypes
kb.elementCounters = {
  cycle: 'Fire > Wind > Lightning > Earth > Water > Fire',
  special: [
    'Shadow counters all 5 core elements (Water, Fire, Wind, Earth, Lightning).',
    'Holy counters Shadow exclusively.',
    'Chaos deals +25% bonus damage against all 7 non-Chaos elements and has no elemental weakness.',
  ],
  aura_rules: [
    '4 same-element Immortals (or 3 + 1 Chaos) = Full 4-unit Elemental Aura.',
    '2 + 2 element split = Hybrid Aura (valid, e.g. 2 Earth + 2 Wind).',
    'Random 1+1+1+1 or 3+1 non-Chaos mixes lose the 4-unit aura and underperform.',
  ],
};

kb.marchArchetypes = [
  {
    name: 'F2P Core Water March',
    element: 'Water',
    tier: 'Best F2P Main (Early–Mid)',
    lineup: ['Harald III', 'Attila the Hun', 'Merlin', 'Yoshitsune'],
    dragon: 'Glyndwr (Water Dragon)',
    core_tok_skills: ['Concentration', 'Anger', 'Adrenaline Rush', 'Fighting Master', 'Oaken Guard', 'Cleave'],
    strengths: 'Accessible shards, strong Gnome/Boss PvE, reliable Silence + AoE Chill burst; beats Fire.',
    weaknesses: 'Countered by Earth marches (Charles/Alexander/Zenobia/Cleopatra).',
    notes: 'Swap Yoshitsune for Dido or Ragnar later only when 3–4★+.',
  },
  {
    name: 'Earth Counter / Physical Wall',
    element: 'Earth',
    tier: 'Strong Anti-Water / Mid–Late',
    lineup: ['Charles the Great', 'Alexander the Great', 'Zenobia', 'Cleopatra'],
    dragon: 'Gaia (Earth Dragon)',
    core_tok_skills: ['Oaken Guard', 'Defense Blessing', 'Anger', 'Adrenaline Rush', 'Concentration', 'Life Link'],
    strengths: 'Massive shield sustain and physical tankiness; hard-counters Water mains.',
    weaknesses: 'Countered by Lightning burst and Fire/Shadow magic.',
    notes: 'Zenobia requires VIP Exalted chests or random Earth/Market shards.',
  },
  {
    name: 'Earth-Wind Normal Attack Hybrid (2+2)',
    element: 'Earth/Wind',
    tier: 'Strong Mid-Game Hybrid',
    lineup: ['Alexander the Great', 'Hannibal Barca', 'Qin Emperor', 'Cleopatra'],
    dragon: 'Gaia or Wind Dragon',
    core_tok_skills: ['Combo', 'Anger', 'Adrenaline Rush', 'Fighting Master', 'Concentration', 'Cleave'],
    strengths: '2+2 Elemental Aura + Qin Attack Speed buff supercharges Alexander & Hannibal normal attacks.',
    weaknesses: 'Slower dragon crystal progression if Wind Dragon is low level; weaker vs heavy Fire burst.',
    notes: 'King Arthur can sub for Hannibal Barca temporarily.',
  },
  {
    name: 'Fire Dual-Mage / Burn Burst',
    element: 'Fire',
    tier: 'Anti-Wind Burst',
    lineup: ['Hippolyta', 'William I', 'Empress Wu', 'Ashoka'],
    dragon: 'Ignis (Fire Dragon)',
    core_tok_skills: ['Concentration', 'Fire Nova', 'Weakness', 'Adrenaline Rush', 'Anger'],
    strengths: 'Melts Wind dodge marches; high crit and AoE burn output.',
    weaknesses: 'Countered by Water marches.',
    notes: 'All 4 heroes are Epic (Orange)—do NOT confuse them with Purple (Elite) heroes.',
  },
  {
    name: 'Wind Dodge / Physical Control',
    element: 'Wind',
    tier: 'Anti-Earth & Anti-Holy',
    lineup: ['King Arthur', 'Hannibal Barca', 'Baldwin IV', 'Qin Emperor'],
    dragon: 'Wind Dragon',
    core_tok_skills: ['Misleading', 'Afterimage', 'Adrenaline Rush', 'Fighting Master', 'Cleave'],
    strengths: 'High dodge + speed counters physical Earth/Holy marches.',
    weaknesses: 'Hard-countered by Fire dual-mage and Coercion (-20% dodge). Wind Dragon shards are scarce for F2P.',
    notes: 'Not F2P-friendly early due to Wind Dragon unlock/crystal scarcity.',
  },
  {
    name: 'Shadow + Chaos F2P Endgame Pivot',
    element: 'Shadow',
    tier: 'Long-Term Endgame Goal',
    lineup: ['Bjorn', 'Tutankhamun', 'Himiko', 'Fu Fei'],
    dragon: 'Shadow Dragon',
    core_tok_skills: ['Concentration', 'Oaken Guard', 'Malice', 'Fighting Master', 'Energy Suppression', 'Annihilation'],
    strengths: 'Shadow counters all 5 core elements; Fu Fei (Chaos) preserves the 4-Shadow aura and adds +25% Chaos synergy.',
    weaknesses: 'Slow F2P star-up (Grails/Roulette/Chaos Eyes) and countered by Holy.',
    notes: 'Keep Water Main active until Shadow/Chaos reaches 4★+ and Shadow Dragon reaches Lv 15–25.',
  },
  {
    name: 'Alt Account Purple (Elite) Gathering / Skirmish March',
    element: 'Fire or Earth (Elite)',
    tier: 'Alt / Farm Gathering March',
    lineup: ['Spartacus', 'Sanada Yukimura', 'Edward', 'Boudicca'],
    dragon: 'Any',
    core_tok_skills: ['Onslaught', 'Hold Fast', 'Support', 'Grace'],
    strengths: 'Uses true Purple (Elite) / Blue (Rare) Immortals whose shards are abundant, saving Orange Epic shards for your main.',
    weaknesses: 'Cannot beat full Orange (Epic) PvP marches on castle walls.',
    notes: 'Gathering speed comes from Academy tech, VIP, and Castle skins—NOT Immortal rarity; high stars increase troop load.',
  },
];

// 4. Enrich eventsCatalog with unlock criteria & F2P scoring rules
const EVENT_RULES = {
  'King of the Hill (KotH)': {
    unlock_criteria: 'Server progression event (typically opens early Season 1).',
    scoring_rules: '5 stages over 6 days: (1) Troops/Fortification, (2) Gnomes/Bosses, (3) Gathering (2 RSS = 1 pt), (4) Building/Tech/Dragon (480 pts/min), (5) Kill Event (~25 pts/Honor).',
  },
  'The Golden Path': {
    unlock_criteria: 'Monthly 30-day cycle; pure F2P earns 100 Merit Coins on Lv 1–50 free track.',
    scoring_rules: 'Daily/weekly quests advance pass levels; post-50 repeat rewards require paid Medallion+.',
  },
  'Seasonal Grail Festival (Enchanted Forest + Touch of Surprise)': {
    unlock_criteria: 'Sub-events require Castle Lv 20 on the character.',
    scoring_rules: 'Festival tokens expire at event end; Eternal Grails earned carry over permanently.',
  },
  'Legion of Frostborne (SvS / KvK)': {
    unlock_criteria: 'Cross-server war season; Cold Coins spend in SvS shop, Legion Marks only track season ranking.',
    scoring_rules: 'Sieges, Thermal Tower construction/demolition, and KvK PvP earn Cold Coins & Legion Marks.',
  },
};

for (const ev of kb.eventsCatalog || []) {
  const er = EVENT_RULES[ev.name];
  if (er) {
    ev.unlock_criteria = er.unlock_criteria;
    ev.scoring_rules = er.scoring_rules;
  } else {
    ev.unlock_criteria = ev.unlock_criteria || 'Check in-game event banner for Castle/Season prerequisites.';
    ev.scoring_rules = ev.scoring_rules || ev.paid_vs_free || '';
  }
}

fs.writeFileSync(kbPath, JSON.stringify(kb, null, 2), 'utf8');
console.log(
  `Enriched KB: ${kb.tokSkills.length} ToK skills, ${kb.artifacts.length} artifacts, ${kb.marchArchetypes.length} march archetypes, ${kb.eventsCatalog.length} events.`
);
