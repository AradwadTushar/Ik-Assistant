import fs from 'fs';
import path from 'path';

const rawPath = path.resolve(process.cwd(), 'data', 'raw-scrape.json');
const raw = JSON.parse(fs.readFileSync(rawPath, 'utf8'));
const botPath = path.resolve(process.cwd(), 'data', 'bot-immortals.json');
const botImmortals = fs.existsSync(botPath) ? JSON.parse(fs.readFileSync(botPath, 'utf8')) : {};
const portraitFiles = new Set(fs.readdirSync(path.resolve(process.cwd(), 'public', 'images', 'immortals')));
const portraitsFullDir = path.resolve(process.cwd(), 'public', 'images', 'portraits');
const fullPortraitFiles = new Set(fs.existsSync(portraitsFullDir) ? fs.readdirSync(portraitsFullDir) : []);
const tokIconDir = path.resolve(process.cwd(), 'public', 'images', 'tok');
const tokIconFiles = new Set(fs.existsSync(tokIconDir) ? fs.readdirSync(tokIconDir) : []);
const artifactIconDir = path.resolve(process.cwd(), 'public', 'images', 'artifacts');
const artifactIconFiles = new Set(fs.existsSync(artifactIconDir) ? fs.readdirSync(artifactIconDir) : []);
const miscIconDir = path.resolve(process.cwd(), 'public', 'images', 'icons');
const miscIconFiles = new Set(fs.existsSync(miscIconDir) ? fs.readdirSync(miscIconDir) : []);

function normalizeAscii(str) {
  return String(str || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

function findFullPortrait(name, botSpritePath) {
  const ascii = normalizeAscii(name);
  const candidates = [
    `${ascii.replace(/[^a-z0-9]+/g, '_')}.png`,
    `${ascii.replace(/[^a-z0-9]+/g, '-')}.png`,
  ];
  for (const c of candidates) {
    if (fullPortraitFiles.has(c)) return `/images/portraits/${c}`;
  }
  const norm = ascii.replace(/[^a-z0-9]/g, '');
  for (const f of fullPortraitFiles) {
    const fNorm = normalizeAscii(f.replace(/\.(png|jpg|webp)$/i, '')).replace(/[^a-z0-9]/g, '');
    if (fNorm === norm) return `/images/portraits/${f}`;
  }
  return botSpritePath || null;
}

function findAssetIcon(filesSet, webPrefix, name) {
  const slug = normalizeAscii(name).replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
  if (filesSet.has(`${slug}.png`)) return `${webPrefix}/${slug}.png`;
  const norm = normalizeAscii(name).replace(/[^a-z0-9]/g, '');
  for (const f of filesSet) {
    const fNorm = normalizeAscii(f.replace(/\.(png|jpg|webp)$/i, '')).replace(/[^a-z0-9]/g, '');
    if (fNorm === norm) return `${webPrefix}/${f}`;
  }
  return null;
}

function findPortrait(name) {
  const ascii = normalizeAscii(name);
  const candidates = [
    `${ascii.replace(/\s+/g, '_')}_icon.png`,
    `${ascii.replace(/[^a-z0-9]+/g, '_')}_icon.png`,
  ];
  for (const c of candidates) {
    if (portraitFiles.has(c)) return `/images/immortals/${c}`;
  }
  const norm = ascii.replace(/[^a-z0-9]/g, '');
  for (const f of portraitFiles) {
    const fNorm = normalizeAscii(f.replace(/_icon\.png$/, '')).replace(/[^a-z0-9]/g, '');
    if (fNorm === norm || fNorm.includes(norm) || norm.includes(fNorm)) {
      return `/images/immortals/${f}`;
    }
  }
  return null;
}

function findBotData(name) {
  const norm = name.toLowerCase().replace(/[^a-z0-9]/g, '');
  for (const [slug, val] of Object.entries(botImmortals)) {
    const vNorm = (val?.Name || slug).toLowerCase().replace(/[^a-z0-9]/g, '');
    if (vNorm === norm || slug.replace(/-/g, '') === norm || (norm.includes('attila') && vNorm === 'attila')) {
      return val;
    }
  }
  return null;
}

const ELEMENT_MATCHUPS = {
  Chaos: { beats: 'All 7 Elements (+25% dmg dealt)', weak: 'None (No elemental weakness)' },
  Water: { beats: 'Fire (+20% dmg / -20% taken)', weak: 'Lightning (-20% dmg / +20% taken)' },
  Fire: { beats: 'Wind (+20% dmg / -20% taken)', weak: 'Water (-20% dmg / +20% taken)' },
  Wind: { beats: 'Earth (+20% dmg / -20% taken)', weak: 'Fire (-20% dmg / +20% taken)' },
  Earth: { beats: 'Lightning (+20% dmg / -20% taken)', weak: 'Wind (-20% dmg / +20% taken)' },
  Lightning: { beats: 'Water (+20% dmg / -20% taken)', weak: 'Earth (-20% dmg / +20% taken)' },
  Holy: { beats: 'Shadow (Mutual Counter)', weak: 'Shadow (Mutual Counter)' },
  Shadow: { beats: 'Holy (Mutual Counter)', weak: 'Holy (Mutual Counter)' },
};

const CURATED_BUILDS = {
  Merlin: {
    title: 'The Great Wizard',
    best_tok_skills: ['Concentration', 'Annihilation', 'Toxin Nova', 'Fire Nova', 'Fighting Master'],
    best_artifacts: ["Dragon's Prophecy (Exclusive — Annihilation/Deadly)", 'Forgotten Poem (Standard)'],
    best_runes: 'Magic Attack %, Magic Crit Rate %, Energy Regen, Resilience',
    best_talent: 'Stormeye Spell (Soul Burst)',
    desired_partners: ['Harald III', 'Attila the Hun', 'Dido', 'Ragnar'],
  },
  'Harald III': {
    title: 'King of Norway',
    best_tok_skills: ['Oaken Guard', 'Life Link', 'Fighting Master', 'Defense Blessing', 'Physical Shield'],
    best_artifacts: ['Figurehead of War Dragon (Exclusive)', 'Pillar of the Temple of Norheim (Standard)'],
    best_runes: 'Physical Defense %, Max HP %, Resilience',
    best_talent: "Knight's Spirit (Tough Battle) / Fearless Stance",
    desired_partners: ['Merlin', 'Attila the Hun', 'Yoshitsune', 'Dido'],
  },
  'Attila the Hun': {
    title: 'Scourge of God',
    best_tok_skills: ['Adrenaline Rush', 'Fighting Master', 'Malice', 'Cleave', 'Weakness'],
    best_artifacts: ['Attila Exclusive Artifact', 'Creation Star (Standard)'],
    best_runes: 'Attack Speed, Physical Attack %, Energy Regen, Resilience',
    best_talent: "Knight's Spirit (Tough Battle)",
    desired_partners: ['Merlin', 'Harald III', 'Ragnar', 'Dido'],
  },
  Yoshitsune: {
    title: 'Young General of Minamoto',
    best_tok_skills: ['Anger', 'Chaotic Blade', 'Garrote', 'Combo', 'Cleave'],
    best_artifacts: ['Yoshitsune Exclusive', 'Wood of the Altar (Standard)'],
    best_runes: 'Physical Attack %, Crit Rate %, Attack Speed',
    best_talent: 'Deadly Aim (Gale Force)',
    desired_partners: ['Merlin', 'Harald III', 'Attila the Hun'],
  },
  Dido: {
    title: 'Queen of Carthage',
    best_tok_skills: ['Purification', 'Assist', 'Energy Suppression', 'Coercion', 'Sacrifice'],
    best_artifacts: ['Dido Exclusive Artifact', 'Droplet of The Ullr (Standard)'],
    best_runes: 'Energy Regen, Dodge %, HP %, Resilience',
    best_talent: 'Battle Excitation (Divine Blessing)',
    desired_partners: ['Merlin', 'Ragnar', 'Attila the Hun', 'Harald III'],
  },
  Ragnar: {
    title: 'Norse Sea-King',
    best_tok_skills: ['Oaken Guard', 'Life Link', 'Fighting Master', 'Weakness'],
    best_artifacts: ['Ragnar Exclusive Artifact', 'Pillar of the Temple of Norheim (Standard)'],
    best_runes: 'Physical Defense %, Max HP %, Resilience',
    best_talent: 'Fearless Stance (Iron Will)',
    desired_partners: ['Merlin', 'Dido', 'Attila the Hun'],
  },
  Himiko: {
    title: 'Shamaness-queen of Yamatai',
    best_tok_skills: ['Annihilation', 'Concentration', 'Energy Burst', 'Fighting Master'],
    best_artifacts: ['Himiko Exclusive Artifact', 'Forgotten Poem (Standard)'],
    best_runes: 'Magic Attack %, Magic Crit %, Energy Regen',
    best_talent: 'Stormeye Spell (Soul Burst)',
    desired_partners: ['Merlin', 'Dido', 'Siegfried', 'Elizabeth Bathory'],
  },
  'Genghis Khan': {
    title: 'Khan of the Steppe',
    best_tok_skills: ['Anger', 'Cleave', 'Chaotic Blade', 'Combo', 'Weakness'],
    best_artifacts: ['Great Code of Genghis Khan (Exclusive)', 'Wood of the Altar (Standard)'],
    best_runes: 'Physical Attack %, Crit Rate %, Energy Regen',
    best_talent: 'Deadly Aim (Gale Force)',
    desired_partners: ['Tokugawa Ieyasu', 'Richard I', 'Yi Seong-gye', 'Hammurabi'],
  },
  'Richard I': {
    title: 'The Lionheart',
    best_tok_skills: ['Oaken Guard', 'Defense Blessing', 'Physical Shield', 'Coercion', 'Fighting Master'],
    best_artifacts: ['Richard Exclusive Artifact', 'Pillar of the Temple of Norheim (Standard)'],
    best_runes: 'Physical Defense %, HP %, Resilience',
    best_talent: 'Fearless Stance (Iron Will)',
    desired_partners: ['Genghis Khan', 'Tokugawa Ieyasu', 'Yi Seong-gye', 'Peter the Great'],
  },
  'Tokugawa Ieyasu': {
    title: 'Founder of the Shogunate',
    best_tok_skills: ['Adrenaline Rush', 'Physical Shield', 'Oaken Guard', 'Fighting Master'],
    best_artifacts: ['Tokugawa Exclusive Artifact', 'Pillar of the Temple of Norheim (Standard)'],
    best_runes: 'Attack Speed, Physical Defense %, HP %',
    best_talent: 'Fearless Stance / Tough Battle',
    desired_partners: ['Genghis Khan', 'Richard I', 'Yi Seong-gye'],
  },
  'Yi Seong-gye': {
    title: 'Founder of Joseon',
    best_tok_skills: ['Assist', 'Weakness', 'Cleave', 'Anger'],
    best_artifacts: ['Yi Seong-gye Exclusive', 'Wood of the Altar (Standard)'],
    best_runes: 'Physical Attack %, Crit %, Attack Speed',
    best_talent: 'Deadly Aim (Gale Force)',
    desired_partners: ['Genghis Khan', 'Richard I', 'Tokugawa Ieyasu'],
  },
  'Charles the Great': {
    title: 'Father of Europe',
    best_tok_skills: ['Oaken Guard', 'Defense Blessing', 'Physical Shield', 'Fighting Master'],
    best_artifacts: ['Charles Exclusive Artifact', 'Pillar of the Temple of Norheim (Standard)'],
    best_runes: 'Physical Defense %, Max HP %, Resilience',
    best_talent: 'Fearless Stance (Iron Will)',
    desired_partners: ['Alexander the Great', 'Cleopatra', 'Zenobia'],
  },
  'Alexander the Great': {
    title: 'King of Macedon',
    best_tok_skills: ['Adrenaline Rush', 'Anger', 'Cleave', 'Fighting Master'],
    best_artifacts: ['Alexander Exclusive Artifact', 'Creation Star (Standard)'],
    best_runes: 'Physical Attack %, Attack Speed, Resilience',
    best_talent: "Knight's Spirit (Tough Battle)",
    desired_partners: ['Charles the Great', 'Cleopatra', 'Zenobia', 'Qin Emperor'],
  },
  Cleopatra: {
    title: 'Queen of the Nile',
    best_tok_skills: ['Concentration', 'Fire Nova', 'Toxin Nova', 'Annihilation'],
    best_artifacts: ['Cleopatra Exclusive Artifact', 'Forgotten Poem (Standard)'],
    best_runes: 'Magic Attack %, Magic Crit %, Energy Regen',
    best_talent: 'Stormeye Spell (Soul Burst)',
    desired_partners: ['Charles the Great', 'Alexander the Great', 'Zenobia'],
  },
  Zenobia: {
    title: 'Queen of Palmyra',
    best_tok_skills: ['Purification', 'Energy Suppression', 'Grace', 'Vitality Touch'],
    best_artifacts: ['Zenobia Exclusive Artifact', 'Droplet of The Ullr (Standard)'],
    best_runes: 'Healing Bonus, Energy Regen, HP %, Resilience',
    best_talent: 'Holy Prayer / Battle Excitation',
    desired_partners: ['Charles the Great', 'Alexander the Great', 'Cleopatra'],
  },
  'Empress Wu': {
    title: 'Only Female Emperor of China',
    best_tok_skills: ['Concentration', 'Annihilation', 'Fire Nova', 'Chase'],
    best_artifacts: ['Empress Wu Exclusive', 'Forgotten Poem (Standard)'],
    best_runes: 'Magic Attack %, Magic Crit %, Energy Regen',
    best_talent: 'Stormeye Spell (Soul Burst)',
    desired_partners: ['Hippolyta', 'William I', 'Frederick I', 'Cyrus the Great'],
  },
  Hippolyta: {
    title: 'Queen of the Amazons',
    best_tok_skills: ['Adrenaline Rush', 'Fighting Master', 'Oaken Guard', 'Malice'],
    best_artifacts: ["Godesses' Waist Belt (Exclusive)", 'Creation Star (Standard)'],
    best_runes: 'Attack Speed, Energy Regen, Physical Defense %',
    best_talent: "Knight's Spirit (Tough Battle)",
    desired_partners: ['Empress Wu', 'William I', 'Frederick I', 'Merlin'],
  },
};

function defaultBuildForRole(role, element) {
  if (role === 'Magic') {
    return {
      best_tok_skills: ['Concentration', 'Fire Nova', 'Toxin Nova', 'Annihilation'],
      best_artifacts: ['Forgotten Poem (Standard)'],
      best_runes: 'Magic Attack %, Magic Crit %, Energy Regen',
      best_talent: 'Stormeye Spell',
    };
  }
  if (role === 'Defense') {
    return {
      best_tok_skills: ['Defense Blessing', 'Physical Shield', 'Fighting Master', 'Oaken Guard'],
      best_artifacts: ['Pillar of the Temple of Norheim (Standard)'],
      best_runes: 'Physical Defense %, Max HP %, Resilience',
      best_talent: 'Fearless Stance',
    };
  }
  if (role === 'Support') {
    return {
      best_tok_skills: ['Purification', 'Energy Suppression', 'Defense Blessing', 'Assist'],
      best_artifacts: ['Droplet of The Ullr (Standard)'],
      best_runes: 'Energy Regen, Dodge %, HP %, Resilience',
      best_talent: 'Battle Excitation',
    };
  }
  if (role === 'Range') {
    return {
      best_tok_skills: ['Anger', 'Chaotic Blade', 'Combo', 'Cleave'],
      best_artifacts: ['Wood of the Altar (Standard)'],
      best_runes: 'Physical Attack %, Crit Rate %, Attack Speed',
      best_talent: 'Deadly Aim',
    };
  }
  return {
    best_tok_skills: ['Adrenaline Rush', 'Anger', 'Fighting Master', 'Cleave'],
    best_artifacts: ['Creation Star (Standard)'],
    best_runes: 'Physical Attack %, Attack Speed, Resilience',
    best_talent: `Knight's Spirit (${element})`,
  };
}

function parseImmortals() {
  const wikitext = raw.fandomData['Immortals'] || '';
  const rows = wikitext.split(/\n\|-\s*(?:id="[^"]*")?\n/);
  const list = [];
  const seen = new Set();
  let currentElem = '';
  let currentRarity = '';

  for (const row of rows) {
    const elemMatch = row.match(/\[\[File:(Water|Fire|Earth|Lightning|Wind|Holy|Shadow) icon\.png/i);
    if (elemMatch) currentElem = elemMatch[1];
    const rarMatch = row.match(/data-sort-value="\d+"\s*\|\s*(Epic|Elite|Rare|Uncommon|Common)/i);
    if (rarMatch) currentRarity = rarMatch[1];

    const iconMatch = row.match(/\[\[File:\s*([^|\]]+icon\.png)/i);
    if (!iconMatch) continue;
    const lines = row.split('\n').map((l) => l.trim());
    const name = lines[1]?.replace(/^\|/, '').replace(/\[\[([^|\]]+\|)?([^\]]+)\]\]/g, '$2').trim();
    if (!name || seen.has(name.toLowerCase())) continue;

    const posMatch = row.match(/\[\[File:(Attack|Defense|Range|Magic|Support) icon\.png/i);
    const troopMatch = row.match(/\[\[File:(Shieldmen|Spearmen|Cavalry|Bowmen) icon\.png/i);
    const obtainIdx = row.indexOf('*');
    const obtain = obtainIdx >= 0
      ? row
          .slice(obtainIdx)
          .replace(/\[\[File:[^\]]+\]\]/g, '')
          .replace(/\[\[([^|\]]+\|)?([^\]]+)\]\]/g, '$2')
          .replace(/'''?/g, '')
          .replace(/\n\*/g, '; ')
          .replace(/^\*/, '')
          .replace(/\s+/g, ' ')
          .trim()
      : 'Standard Pool / Events';

    seen.add(name.toLowerCase());
    const element = currentElem || 'Water';
    const role = posMatch ? posMatch[1] : 'Attack';
    const bot = findBotData(name);
    const curated = CURATED_BUILDS[name];
    const fallbackBuild = defaultBuildForRole(role, element);
    const matchup = ELEMENT_MATCHUPS[element] || { beats: 'Balanced', weak: 'Balanced' };

    list.push({
      name,
      element,
      rarity: currentRarity || 'Epic',
      role,
      troop_type: troopMatch ? troopMatch[1] : 'Shieldmen',
      acquisition_source: obtain,
      portrait_path: findPortrait(name),
      sprite_path: findFullPortrait(name, bot?.sprite_path || null),
      title: curated?.title || bot?.Description || `${element} ${role} Immortal`,
      active_skill_name: bot?.['Active Skill']?.Name || '',
      active_skill_desc: bot?.['Active Skill']?.Description || '',
      attributes: bot?.Attributes || null,
      beats_element: matchup.beats,
      weak_against_element: matchup.weak,
      best_tok_skills: curated?.best_tok_skills || fallbackBuild.best_tok_skills,
      best_artifacts: curated?.best_artifacts || fallbackBuild.best_artifacts,
      best_runes: curated?.best_runes || fallbackBuild.best_runes,
      best_talent: curated?.best_talent || fallbackBuild.best_talent,
      desired_partners: curated?.desired_partners || [],
      aliases: [],
      notes: '',
    });
  }

  const extraImmortals = [
    { name: 'Ragnar', element: 'Water', rarity: 'Epic', role: 'Defense', troop_type: 'Shieldmen', acquisition_source: 'Season 2 / Legion of Frostborne (SvS); Hall of Immortals (Season 2); Golden Path', aliases: ['Ragnak', 'Ragnar Lothbrok'], notes: 'Season 2 Water frontline tank; increases magic damage enemies take (+30%), strong synergy with Merlin.' },
    { name: 'Artemisia', element: 'Water', rarity: 'Epic', role: 'Support', troop_type: 'Bowmen', acquisition_source: 'Golden Path Shop; Seasonal Festival Selection Chests', aliases: ['Artemes'], notes: 'Applies AoE Chill and reduces enemy Physical Defense; Water backline support.' },
    { name: 'Margaret I', element: 'Water', rarity: 'Epic', role: 'Range', troop_type: 'Bowmen', acquisition_source: 'Golden Path Shop; Legion of Frostborne (SvS) / Seasonal Chests', aliases: ['Marhret', 'Margaret'], notes: 'Physical Water AoE carry scaling with Chill/Silence.' },
    { name: 'Yi Sun-Shin', element: 'Earth', rarity: 'Epic', role: 'Defense', troop_type: 'Shieldmen', acquisition_source: 'Golden Path Shop; Market (once unlocked)', aliases: ['YSS', 'Yi Sun-Sin'], notes: 'Earth shield tank available via Golden Path.' },
    { name: 'Tokugawa Ieyasu', element: 'Lightning', rarity: 'Epic', role: 'Defense', troop_type: 'Shieldmen', acquisition_source: 'Golden Path Shop; Seasonal Festival Selection Chests (Conquest/SvS)', aliases: ['Tokugawa'], notes: 'Lightning frontline support tank granting team-wide physical shield and debuffs (Crackling Thunder).' },
    { name: 'Louis IX', element: 'Lightning', rarity: 'Epic', role: 'Attack', troop_type: 'Cavalry', acquisition_source: 'Golden Path Shop; Seasonal Chests', aliases: [], notes: 'Lightning frontline cavalry carry pairing with Hammurabi.' },
    { name: 'Matilda of Flanders', element: 'Wind', rarity: 'Epic', role: 'Support', troop_type: 'Bowmen', acquisition_source: 'Golden Path Shop; Random Wind Fragment Summons', aliases: ['Matilda'], title: 'Duchess of Normandy & Queen of England', active_skill_name: 'Elegant and Magnificent', active_skill_desc: 'Increases Energy Regeneration speed by 20% for all allies for 9s and grants stacking ultimate damage boosts (+20% per stack, up to 3 stacks).', notes: 'Premier Wind energy-regeneration engine also prized in Season 2 Fire burst hybrids.' },
    { name: 'Toyotomi Hideyoshi', element: 'Wind', rarity: 'Epic', role: 'Defense', troop_type: 'Spearmen', acquisition_source: 'Golden Path Shop; Random Wind Fragment Summons; Seasonal Chests', aliases: ['Toyotomi', 'Hideyoshi'], title: 'Second Great Unifier of Japan', active_skill_name: 'Myojin Deterrence', active_skill_desc: "Grants General's Blessing to all allied units for 9s, increasing Dodge value; dodging enemy attacks boosts damage dealt and reduces damage taken.", notes: '16th-century unifier of Japan; Wind frontline Spearman dodge tank & team damage buffer.' },
    { name: 'Trajan', element: 'Fire', rarity: 'Epic', role: 'Defense', troop_type: 'Shieldmen', acquisition_source: 'Golden Path Shop; Legion of Frostborne', aliases: [], title: 'Optimus Princeps of Rome', active_skill_name: 'Rain of Fire', active_skill_desc: 'Boosts team Critical Damage by 30% and grants Fire Immortals +10% Crit Rate (stacking up to 5 times for 6s) whenever a Fire Immortal casts an ultimate.', notes: 'Roman Emperor Trajan (Marcus Ulpius Traianus), celebrated for Rome’s greatest territorial expansion; Fire frontline Shield tank & crit buffer.' },
    { name: 'Pakal', element: 'Earth', rarity: 'Epic', role: 'Magic', troop_type: 'Bowmen', acquisition_source: 'Golden Path Shop', aliases: ['Pakal the Great'], notes: 'K’inich Janaab Pakal, iconic ruler of the Maya city-state Palenque; Golden Path Earth/Magic Immortal.' },
    { name: 'Jadwiga', element: 'Earth', rarity: 'Epic', role: 'Support', troop_type: 'Bowmen', acquisition_source: 'Golden Path Shop; Seasonal / Conquest Selection Chests', aliases: [], title: 'Queen of Poland', active_skill_name: 'Twin Crowns', active_skill_desc: 'Buffs the ally with highest Physical Attack and highest Magical Attack simultaneously (+25% Attack Speed and +60% Damage dealt for 6s; 9s with Exclusive Artifact).', notes: 'Jadwiga of Poland, crowned King of Poland in 1384 and celebrated for diplomacy and patronage of learning; premier hybrid Earth support.' },
    { name: 'Cao Cao', element: 'Lightning', rarity: 'Epic', role: 'Support', troop_type: 'Bowmen', acquisition_source: 'Golden Path Shop; Seasonal / Conquest Selection Chests', aliases: [], title: 'Chancellor of Han & Founder of Wei', active_skill_name: 'Wei Tactical Aid', active_skill_desc: 'Reduces damage dealt by all enemies by 20% for 6s while healing frontline troops (170% recovery rate) whenever hit by normal attacks.', notes: 'Central statesperson, poet, and military strategist of China’s late Eastern Han / Three Kingdoms era; top Lightning counter to attack-speed teams.' },
    { name: 'Darius I', element: 'Lightning', rarity: 'Epic', role: 'Attack', troop_type: 'Spearmen', acquisition_source: 'Golden Path Shop; Seasonal / Conquest Selection Chests', aliases: ['Darius the Great', 'Darius'], title: 'King of Kings of Persia', active_skill_name: 'Lightning Spear', active_skill_desc: 'Deals heavy AoE Physical Damage (up to 360%) to all enemies with a chance to lower enemy Physical Damage dealt by 30% for 6s.', notes: 'Third King of Kings of the Achaemenid Persian Empire famed for administrative reform and royal roads; premier Lightning physical counter.' },
    { name: 'Loki', element: 'Chaos', rarity: 'Chaos', role: 'Magic', troop_type: 'Bowmen', acquisition_source: 'Chaos Roulette (Chaos Eyes); Seasonal Selection Chests; Harbor Exchange', aliases: ['Trickster'], title: 'God of Mischief', active_skill_name: 'Realm of Lies', active_skill_desc: 'Deals heavy AoE Magical Damage to all enemies and inflicts Confusion (higher chance vs Bleeding/Chill targets). Fits seamlessly into Water, Shadow, or Mixed endgame marches.', notes: 'First Chaos Immortal in Infinity Kingdom; deals +25% bonus damage vs all 7 non-Chaos elements; Portraits upgrade with Crimson Moonlight.' },
    { name: 'Wukong', element: 'Chaos', rarity: 'Chaos', role: 'Attack', troop_type: 'Spearmen', acquisition_source: 'Chaos Roulette (Chaos Eyes); Peak Battle Pass; Chaos Immortal Chests', aliases: ['Sun Wukong', 'Monkey King'], title: 'The Great Sage', active_skill_name: 'Heavenly Havoc', active_skill_desc: 'High-scaling AoE physical burst paired with self-sustain and clone/damage mitigation.', notes: 'In classical Chinese legend (Journey to the West), Sun Wukong is the Monkey King born from stone; Chaos frontline physical carry.' },
    { name: 'Athena', element: 'Chaos', rarity: 'Chaos', role: 'Defense', troop_type: 'Shieldmen', acquisition_source: 'Chaos Roulette (Chaos Eyes); Peak Battle Pass; Legendary Shop', aliases: [], title: 'Goddess of Wisdom & War', active_skill_name: 'Wisdom Aegis', active_skill_desc: 'Grants team-wide debuff dispels, immunity against Grievous Wounds/Serious Wounds, and high frontline defensive scaling.', notes: 'Exclusive Artifact: Aigis; Greek goddess of tactical warfare; premier defensive Chaos anchor.' },
    { name: 'Poseidon', element: 'Chaos', rarity: 'Chaos', role: 'Attack', troop_type: 'Spearmen', acquisition_source: 'Chaos Roulette; Harbor & Conquest Chaos Chests', aliases: [], title: 'Ruler of the Seas', active_skill_name: 'Tidal Wrath', active_skill_desc: 'Physical spearman AoE applying continuous water-surge damage while preventing enemy shield generation.', notes: 'Olympian god of the sea; hard-counters shield-heavy Earth/Holy marches.' },
    { name: 'Fu Fei', element: 'Chaos', rarity: 'Chaos', role: 'Support', troop_type: 'Bowmen', acquisition_source: 'Chaos Roulette; Peak Battle Pass; Chaos Selection Chests', aliases: ['Fufei'], title: 'Goddess of the Luo River', active_skill_name: 'Luo River Grace', active_skill_desc: 'Delivers massive team HP recovery, accelerated energy regeneration, and control-immunity windows tied to ultimate casts.', notes: 'From classical Chinese poetry (Rhapsody on the Goddess of the Luo); top-tier Chaos healer/battery.' },
    { name: 'Tutankhamun', element: 'Shadow', rarity: 'Epic', role: 'Attack', troop_type: 'Spearmen', acquisition_source: "Theia's Roulette; Random Shadow Fragment Pools; Seasonal Events", aliases: ['King Tut'], title: 'Pharaoh of the Eighteenth Dynasty', active_skill_name: 'Wrath of Horus', active_skill_desc: 'Unleashes 5 physical energy waves at random targets, doubling damage on repeat hits within 1.5s and restoring HP when striking targets afflicted with Bleed or Tear.', notes: 'Boy Pharaoh of Ancient Egypt’s 18th Dynasty; Shadow Spearmen physical burst carry thriving alongside Bleed/Tear applicators.' },
    { name: 'Nebuchadnezzar II', element: 'Holy', rarity: 'Epic', role: 'Range', troop_type: 'Bowmen', acquisition_source: "Theia's Roulette; Random Holy Fragment Pools; Seasonal Events", aliases: ['Nebuchadnezzar'], title: 'King of the Neo-Babylonian Empire', active_skill_name: 'Paradeisos', active_skill_desc: 'Grants +200 initial Energy at battle start, deals AoE physical damage to enemies, increases ally healing received, and boosts physical damage of wounded friendly squads.', notes: 'Architect of ancient Babylon and the Hanging Gardens; premier Holy Bowmen utility/energy enabler.' },
    { name: 'Khubilai Khan', element: 'Holy', rarity: 'Epic', role: 'Attack', troop_type: 'Cavalry', acquisition_source: "Theia's Roulette; Random Holy Fragment Pools; Conquest / Seasonal Chests", aliases: ['Kublai Khan', 'Khubilai'], title: 'Founder of the Yuan Dynasty', active_skill_name: 'Total Conquest', active_skill_desc: 'Strikes random enemy squads 5 times for physical damage with a high chance per hit to stack +physical damage taken vulnerability for 9s.', notes: 'Fifth Khagan of the Mongol Empire and founder of the Yuan Dynasty; frontline Holy Cavalry physical amplifier.' },
    { name: 'Anubis', element: 'Chaos', rarity: 'Chaos', role: 'Defense', troop_type: 'Shieldmen', acquisition_source: 'Chaos Roulette; Peak Battle Pass; Seasonal Chaos Events', aliases: [], title: 'Guardian of the Scales', active_skill_name: 'Underworld Judgment', active_skill_desc: 'Chaos tank/support flexing into mixed Fire-Earth-Shadow or Loki formations with strong team mitigation and disruption.', notes: 'Ancient Egyptian jackal-headed deity of the afterlife and judgment; pairs flexibly with Chaos/mixed lineups.' },
  ];

  for (const ex of extraImmortals) {
    if (!seen.has(ex.name.toLowerCase())) {
      seen.add(ex.name.toLowerCase());
      const curated = CURATED_BUILDS[ex.name];
      const fallbackBuild = defaultBuildForRole(ex.role, ex.element);
      const matchup = ELEMENT_MATCHUPS[ex.element] || { beats: 'Balanced', weak: 'Balanced' };
      list.push({
        ...ex,
        portrait_path: findPortrait(ex.name) || `/images/elements/${(ex.element === 'Chaos' ? 'shadow' : ex.element).toLowerCase()}_icon.png`,
        sprite_path: findFullPortrait(ex.name, null),
        title: ex.title || curated?.title || `${ex.element} ${ex.role} Immortal`,
        active_skill_name: ex.active_skill_name || '',
        active_skill_desc: ex.active_skill_desc || ex.notes,
        attributes: null,
        beats_element: matchup.beats,
        weak_against_element: matchup.weak,
        best_tok_skills: curated?.best_tok_skills || fallbackBuild.best_tok_skills,
        best_artifacts: curated?.best_artifacts || fallbackBuild.best_artifacts,
        best_runes: curated?.best_runes || fallbackBuild.best_runes,
        best_talent: curated?.best_talent || fallbackBuild.best_talent,
        desired_partners: curated?.desired_partners || [],
      });
    }
  }

  const overrides = {
    Merlin: {
      aliases: ['Merlin'],
      acquisition_source: "First IAP unlock; VIP 1-4 Exalted Chests (paid); Market (100 Soul Crystals per shard once unlocked); Water Random Epic Fragment Summon (2.6.8+). NOT in Philosopher's Stones or Theia's Roulette.",
      notes: "An important figure in English and Welsh mythology, first popularized in Geoffrey of Monmouth's Historia Regum Britanniae as prophet, wizard, and counselor to King Arthur. Main Water magic carry whose ultimate deals bonus damage to Chilled targets; Exclusive Artifact: Dragon's Prophecy.",
    },
    Dido: {
      aliases: ['Didi'],
      acquisition_source: 'King of the Hill (Milestones + Overall Ranking, NOT Stage Ranking); Trionfi of Fate; Mysterious Pearl Shop (5 Pearls = 5 shards once unlocked). Excluded from Universal Epic Fragments.',
      notes: 'Legendary founder and first Queen of Carthage in classical Greco-Roman tradition. Water support/control (Chill + Silence + Energy Battery with Battle Excitation); viable once 3-4+ stars.',
    },
    Zenobia: {
      aliases: [],
      acquisition_source: "VIP 5-9 Exalted Chests (PAID, not free); Random Earth/Epic Immortal Fragment packs (~low drop weight); Market (100 Soul Crystals once unlocked). NOT in Hall of Immortals Philosopher's Stone summon pool.",
      notes: '3rd-century Empress of the Palmyrene Empire who challenged Rome across Egypt and the Levant. Earth healer/support.',
    },
    'Attila the Hun': {
      aliases: ['Attila'],
      acquisition_source: 'Mysterious Pearl Shop; Market (Gems, once unlocked); Arena Season 2 Reward; Seasonal Selection Chests.',
      notes: '5th-century ruler of the Hunnic Empire renowned across Europe and Rome as the Scourge of God. Water frontline Cavalry silence disruptor.',
    },
    'Harald III': {
      aliases: ['Harald', 'Haraldv'],
      acquisition_source: "Philosopher's Stone (Hall of Immortals); Market (Soul Crystals once unlocked); Arena Insignia Shop.",
      notes: "Harald Sigurdsson (Harald Hardrada), King of Norway (1046-1066) and famed Varangian commander before Stamford Bridge. Water frontline Shield tank whose Glacier Incursion shreds physical defense; Exclusive Artifact: Figurehead of War Dragon (adds 35% magic defense shred at Bronze+).",
    },
    Yoshitsune: {
      aliases: ['Yoshi'],
      acquisition_source: "Philosopher's Stone; Market (Soul Crystals); Mysterium; Alliance Shop Level 9.",
      notes: 'Minamoto no Yoshitsune, famed 12th-century Japanese general of the Minamoto clan in the Genpei War. Water Bowmen physical DPS; strong early/mid F2P placeholder before Dido reaches 3-4 stars.',
    },
    Himiko: {
      aliases: [],
      acquisition_source: "Theia's Roulette; Eternal Grail Shop / Seasonal Festival Shadow & Light Selection Chests.",
      notes: '3rd-century Shamaness-queen of Yamatai recorded in ancient Chinese chronicles as a diplomatic ruler steeped in esoteric arts. Top F2P-accessible Shadow backline mage (AoE stun + burst).',
    },
    'Genghis Khan': {
      aliases: ['Khan'],
      notes: 'Founder and first Great Khan of the Mongol Empire (Temujin), uniting nomadic steppe tribes across Eurasia. Lightning backline physical AoE applying Wound via Stormy Arrow; ideal for Antibody softening Water Gnome Bosses.',
    },
    'Alexander the Great': {
      aliases: ['Alexander'],
      notes: 'King of Macedon who forged one of history’s largest empires from Greece to northwest India undefeated in battle. Earth frontline burst carry with control immunity.',
    },
    'Charles the Great': {
      aliases: ['Charlemagne', 'Charles'],
      notes: 'Charlemagne, King of the Franks and Lombards and first Holy Roman Emperor uniting much of Western Europe. Earth frontline team-shield tank.',
    },
    Cleopatra: {
      aliases: [],
      notes: 'Cleopatra VII, last active ruler of the Ptolemaic Kingdom of Egypt renowned for statecraft and scholarship. Earth backline AoE mage.',
    },
    'Empress Wu': {
      aliases: ['Wu Zetian'],
      notes: 'Wu Zetian, the only sovereign female Emperor in Chinese history during the Zhou/Tang era. Fire backline AoE magic carry.',
    },
    Hippolyta: {
      aliases: [],
      notes: 'Queen of the Amazons in Greek mythology, daughter of Ares and bearer of the enchanted girdle. Fire frontline attack/disruptor; Exclusive Artifact: Godesses\' Waist Belt.',
    },
  };

  for (const item of list) {
    if (overrides[item.name]) Object.assign(item, overrides[item.name]);
    // Re-check full portrait on every item in case portraits folder gained new hero images
    if (!item.sprite_path) {
      item.sprite_path = findFullPortrait(item.name, null);
    }
    if (!item.portrait_path && item.element) {
      item.portrait_path = `/images/elements/${(item.element === 'Chaos' ? 'shadow' : item.element).toLowerCase()}_icon.png`;
    }
  }

  return list;
}

function parseTokSkills() {
  const wikitext = raw.fandomData['Tower of Knowledge'] || '';
  const skillsSection = wikitext.split('==Skills==')[1] || wikitext;
  const blocks = skillsSection.split(/\n\|-\n/);

  const costByRarity = {
    Uncommon: { unlock: 500, max: 86540 },
    Rare: { unlock: 2000, max: 102380 },
    Elite: { unlock: 8000, max: 122720 },
    Epic: { unlock: 20000, max: 163400 },
  };

  const descriptions = {
    Onslaught: 'Single-target Physical Attack increase.',
    Wisdom: 'Single-target Magical Attack increase.',
    'Hold Fast': 'Single-target Physical Defense increase.',
    Fortify: 'Single-target Magical Defense increase.',
    Thump: 'Chance on normal attack to deal extra physical damage and Stun.',
    Meteor: 'Single-target Magical Damage trigger.',
    Instigation: 'Increases accuracy/control pressure.',
    Support: 'Single-target HP recovery trigger.',
    Grace: 'Group HP recovery trigger.',
    Silence: 'Single-target Physical Damage + Silence.',
    'Stray Arrow': 'Single-target Physical Damage trigger.',
    Combo: 'Chance after normal attack to deal extra physical damage.',
    Root: 'Single-target Magical Damage + Root.',
    Precision: 'Single-target Accuracy increase.',
    Penance: 'Single-target Resilience increase.',
    Rage: 'Single-target Crit Rate increase.',
    Concentration: 'Increases Magical Damage (+30% at max). Core on Merlin.',
    Agile: 'Single-target Dodge Rate increase.',
    Retaliate: 'Deals counter-damage when attacked.',
    Chase: 'Extra magical damage follow-up when landing critical hits.',
    'Magical Shield': 'Reduces Magical Damage taken.',
    'Chaotic Blade': 'Triggered AoE physical damage + Bleed DoT.',
    'Physical Shield': 'Reduces Physical Damage taken.',
    Anger: 'Increases Physical Damage (+30% at max).',
    Absorb: 'Life Steal on normal attacks.',
    'Heavenly Thunder': 'Triggered group Magical Damage.',
    'Fighting Master': 'Grants Control Immunity (stuns/silences) + damage reduction.',
    Afterimage: 'Group Dodge Rate increase for opening seconds.',
    'Toxin Nova': 'Triggered group Magical Damage + Poison DoT.',
    'Defense Blessing': 'Reduces damage taken for entire march in opening 12s.',
    'Adrenaline Rush': 'Restores extra Energy on normal attacks. Core on Attila/frontline.',
    Garrote: 'Triggered group Physical Damage + Tear DoT.',
    'Fire Nova': 'Triggered group Magical Damage + Burn DoT.',
    'Iron Will': 'Single-target Damage Taken reduction.',
    'Will of Angels': 'Single-target HP recovery.',
    'Life Link': 'Redirects/shares damage from highest-attack ally onto tank.',
    Cleave: 'Normal attacks splash AoE physical damage.',
    'War Blessing': 'Increases physical damage dealt in opening seconds.',
    'Demon Body': 'Increases max HP / survivability.',
    Sacrifice: 'Aura: sacrifices defense/HP for damage amplification.',
    'Duel Master': 'Boosts duel/1v1 physical output.',
    Berserk: 'Aura: increases attack speed and crit.',
    'Rage Blessing': 'Opening physical burst/crit blessing.',
    Resist: 'Blessing: reduces Magical Damage taken for 18s.',
    'Absolute Defense': 'Triggered defensive shield/mitigation.',
    Malice: 'Aura: lowers all enemies Critical Strike Rate.',
    'Oaken Guard': 'Blessing: reduces Physical Damage taken by entire march for 18s.',
    'Speed Blessing': 'Blessing: increases attack speed for opening seconds.',
    'Energy Suppression': 'Blessing: slows enemy energy recovery.',
    'Vitality Touch': 'Triggered healing/sustain.',
    Guard: 'Triggered damage mitigation.',
    'Fighting Will': 'Passive combat scaling.',
    Annihilation: 'Triggered massive AoE Magical Damage burst. Core on Merlin.',
    'Energy Burst': 'Triggered energy/burst skill.',
    Misleading: 'Aura: reduces enemy accuracy.',
    Weakness: 'Aura: increases team Critical Strike Rate.',
    Purification: 'Triggered: periodically cleanses negative debuffs (including Wound!).',
    'Jade Barrier': 'Passive shield/mitigation.',
    'Death Breath': 'Triggered AoE Magical Damage.',
    Coercion: 'Aura: reduces enemy Dodge Rate.',
    Assist: 'Redirects damage aimed at backline onto holder + reduces damage taken.',
    Shelter: 'Aura: team-wide defensive aura.',
    Paralysis: 'Aura: reduces enemy attack speed.',
  };

  const bestForMap = {
    Concentration: ['Merlin', 'Cleopatra', 'Empress Wu', 'Himiko'],
    Annihilation: ['Merlin', 'Himiko', 'Empress Wu', 'Cleopatra'],
    'Toxin Nova': ['Merlin', 'Cleopatra', 'Himiko'],
    'Fire Nova': ['Merlin', 'Empress Wu', 'Cleopatra'],
    'Adrenaline Rush': ['Attila the Hun', 'Tokugawa Ieyasu', 'Harald III', 'Alexander the Great'],
    'Fighting Master': ['Harald III', 'Attila the Hun', 'Alexander the Great', 'Richard I'],
    'Oaken Guard': ['Harald III', 'Charles the Great', 'Richard I', 'Ragnar'],
    'Life Link': ['Harald III', 'Ragnar', 'Charles the Great'],
    'Defense Blessing': ['Harald III', 'Richard I', 'Charles the Great'],
    'Physical Shield': ['Harald III', 'Richard I', 'Tokugawa Ieyasu'],
    Anger: ['Yoshitsune', 'Genghis Khan', 'Alexander the Great', 'Yi Seong-gye'],
    'Chaotic Blade': ['Yoshitsune', 'Genghis Khan', 'Hannibal Barca'],
    Garrote: ['Yoshitsune', 'Genghis Khan', 'Alexander the Great'],
    Cleave: ['Genghis Khan', 'Attila the Hun', 'Alexander the Great'],
    Purification: ['Dido', 'Zenobia', 'Theodora', 'Artemisia'],
    Assist: ['Dido', 'Yi Seong-gye', 'Harald III'],
    Coercion: ['Dido', 'Richard I', 'Harald III'],
    'Energy Suppression': ['Dido', 'Zenobia', 'Hippolyta'],
    Malice: ['Attila the Hun', 'Hippolyta', 'Harald III'],
    Weakness: ['Attila the Hun', 'Yi Seong-gye', 'Harald III'],
    'Death Breath': ['Merlin', 'Himiko', 'Cleopatra'],
  };

  const skills = [];
  let currentLevel = 1;

  for (const block of blocks) {
    const lines = block.split('\n').map((l) => l.trim()).filter(Boolean);
    if (lines.length < 3) continue;
    const nameLine = lines[0].replace(/^\|/, '').replace(/style="[^"]*"\s*\|/g, '').trim();
    if (!nameLine || nameLine.startsWith('!') || nameLine.startsWith('}')) continue;

    let idx = 1;
    let rarityLine = lines[idx] || '';
    if (/^\|\s*(?:rowspan="\d+"\s*\|)?\s*\d+\s*$/.test(rarityLine)) {
      const m = rarityLine.match(/(\d+)\s*$/);
      if (m) currentLevel = Number(m[1]);
      idx++;
      rarityLine = lines[idx] || '';
    }

    const rarMatch = rarityLine.match(/(Uncommon|Rare|Elite|Epic)/i);
    if (!rarMatch) continue;
    const rarity = rarMatch[1];
    const typeLine = (lines[idx + 1] || '').replace(/^\|/, '').replace(/'''/g, '').trim();
    const category = typeLine || 'Passive';
    const costs = costByRarity[rarity] || { unlock: 0, max: 0 };

    skills.push({
      name: nameLine,
      rarity,
      category,
      unlock_level: currentLevel,
      unlock_cost: costs.unlock,
      max_cost_lv8: costs.max,
      description: descriptions[nameLine] || `${rarity} ${category} skill unlocked at ToK Lv ${currentLevel}.`,
      best_for: bestForMap[nameLine] || [],
      icon_path: findAssetIcon(tokIconFiles, '/images/tok', nameLine),
    });
  }

  // Patch newer Lv 20 Elite skills verified in user screenshots if absent from Fandom table
  const seenSkill = new Set(skills.map((s) => s.name.toLowerCase()));
  const extraSkills = [
    {
      name: 'Dominate',
      rarity: 'Elite',
      category: 'Passive',
      unlock_level: 20,
      unlock_cost: costByRarity.Elite.unlock,
      max_cost_lv8: costByRarity.Elite.max,
      description: 'Single-target Physical Attack increase (Sword / Spear carriers).',
      best_for: ['Harald III', 'Attila the Hun', 'Yoshitsune'],
    },
    {
      name: 'Ignite',
      rarity: 'Elite',
      category: 'Passive',
      unlock_level: 20,
      unlock_cost: costByRarity.Elite.unlock,
      max_cost_lv8: costByRarity.Elite.max,
      description: 'Single-target Magical Attack increase (Magic carriers).',
      best_for: ['Merlin', 'Cleopatra', 'Empress Wu'],
    },
  ];
  for (const ex of extraSkills) {
    if (!seenSkill.has(ex.name.toLowerCase())) {
      skills.push({
        ...ex,
        icon_path: findAssetIcon(tokIconFiles, '/images/tok', ex.name),
      });
    }
  }

  return skills;
}

function buildArtifacts() {
  const list = [
    { name: 'Aigis', immortal_name: 'Athena', class_role: 'Defense', is_exclusive: true, effect: 'Exclusive Chaos Artifact for Athena; bolsters dispel uptime and shields allies against burst and Grievous Wounds.', materials_required: 'Chaos Artifact Chest / Peak Battle Pass (Forge Lv 35)' },
    { name: "Dragon's Prophecy", immortal_name: 'Merlin', class_role: 'Magic', is_exclusive: true, effect: 'Whenever Prophecy deals damage, restores 50 Energy and heals 2% max HP.', materials_required: '60 Schematics + 6x Epic Elemental + 6x Epic Powder (Forge Lv 35)' },
    { name: 'Figurehead of War Dragon', immortal_name: 'Harald III', class_role: 'Defense', is_exclusive: true, effect: 'Glacier Incursion reduces target physical defense while reducing magic defense by 35%.', materials_required: '60 Schematics + 6x Epic Oil + 6x Epic Potion (Forge Lv 35)' },
    { name: 'Attila Exclusive Artifact', immortal_name: 'Attila the Hun', class_role: 'Attack', is_exclusive: true, effect: 'Shreds target physical defense on hit and enhances frontline control pressure.', materials_required: '60 Schematics + 6x Epic Oil + 6x Epic Potion (Forge Lv 35)' },
    { name: 'Great Code of Genghis Khan', immortal_name: 'Genghis Khan', class_role: 'Range', is_exclusive: true, effect: 'Boosts energy regeneration (+15%) for faster Stormy Arrow (Wound) casts.', materials_required: '60 Schematics + 6x Epic Oil + 6x Epic Potion (Forge Lv 35)' },
    { name: 'The War Colossus', immortal_name: 'Hannibal Barca', class_role: 'Attack', is_exclusive: true, effect: 'Ultimate converts into passive: gain damage increase and Cleave for entire battle.', materials_required: '60 Schematics + 6x Epic Oil + 6x Epic Potion (Forge Lv 35)' },
    { name: "The Sun's Gift", immortal_name: 'Ramesses II', class_role: 'Attack', is_exclusive: true, effect: 'Disarm debuff applied by Ramesses II is 10% more effective.', materials_required: '60 Schematics + 6x Epic Oil + 6x Epic Potion (Forge Lv 35)' },
    { name: "Godesses' Waist Belt", immortal_name: 'Hippolyta', class_role: 'Attack', is_exclusive: true, effect: 'Unleashes 7 Heavenly Fires with her ultimate skill.', materials_required: '60 Schematics + 6x Epic Oil + 6x Epic Potion (Forge Lv 35)' },
    { name: "Dark Dragon's Blood", immortal_name: 'Siegfried', class_role: 'Attack', is_exclusive: true, effect: 'Dragon Strike deals 25% increased damage.', materials_required: '60 Schematics + 6x Epic Oil + 6x Epic Potion (Forge Lv 35)' },
    { name: 'Forgotten Poem', immortal_name: null, class_role: 'Magic', is_exclusive: false, effect: 'Standard Epic Mage artifact boosting Spell Damage & Magic Crit (Deadly / Annihilation).', materials_required: '60 Standard Epic Schematics + 6x Epic Elemental + 6x Epic Powder (Forge Lv 35)' },
    { name: 'Pillar of the Temple of Norheim', immortal_name: null, class_role: 'Defense', is_exclusive: false, effect: 'Standard Epic Shield/Defense artifact boosting Physical Damage Reduction & HP.', materials_required: '60 Standard Epic Schematics + 6x Epic Oil + 6x Epic Elemental (Forge Lv 35)' },
    { name: 'Creation Star', immortal_name: null, class_role: 'Attack', is_exclusive: false, effect: 'Standard Epic Melee Attack artifact boosting Physical Damage & Energy Regen.', materials_required: '60 Standard Epic Schematics + 6x Epic Oil + 6x Epic Potion (Forge Lv 35)' },
    { name: 'Wood of the Altar', immortal_name: null, class_role: 'Range', is_exclusive: false, effect: 'Standard Epic Ranged artifact boosting Physical Damage & Crit Damage.', materials_required: '60 Standard Epic Schematics + 6x Epic Potion + 6x Epic Powder (Forge Lv 35)' },
    { name: 'Droplet of The Ullr', immortal_name: null, class_role: 'Support', is_exclusive: false, effect: 'Standard Epic Support artifact boosting Healing Effect & Energy Regen.', materials_required: '60 Standard Epic Schematics + 6x Epic Elemental + 6x Epic Powder (Forge Lv 35)' },
  ];
  return list.map((a) => ({
    ...a,
    icon_path: findAssetIcon(artifactIconFiles, '/images/artifacts', a.name),
  }));
}

function buildDragons() {
  return [
    {
      name: 'Glyndwr',
      element: 'Water',
      icon_path: '/images/elements/water_dragon_icon.png',
      unlock_requirement: 'Complete Story Mission 4 (Castle 5+)',
      crystal_source: 'Kill Death Stingers (Water Gnome Bosses) & Mysterium',
      skills: [
        { level: 5, name: 'Frost Breath', role: 'AoE Magic Damage + Chill/Freeze (boosts Merlin ult from 520% to 780%)' },
        { level: 15, name: 'Source of Life', role: 'Continuous team healing & sustain (cleansable if Wound lands via Purification)' },
        { level: 25, name: 'Tidal Wave / Dragon Roar', role: 'Damage reduction & troop stat amplification' },
      ],
      notes: 'Max Level 40; all 3 skills unlock by Dragon Lv 25. Alliance Help does NOT apply to Dragon upgrades.',
    },
    {
      name: 'Demeter',
      element: 'Earth',
      icon_path: '/images/elements/earth_dragon_icon.png',
      unlock_requirement: 'Complete Story Mission 7',
      crystal_source: 'Kill Metallic Fortresses (Earth Gnome Bosses)',
      skills: [
        { level: 5, name: 'Rock Wall / Shielding', role: 'Team-wide physical/magic damage shield' },
        { level: 15, name: 'Earthquake', role: 'AoE physical damage & frontline disruption' },
        { level: 25, name: 'Gaia Blessing', role: 'Passive troop defense & mitigation scaling' },
      ],
      notes: 'Best secondary dragon for Earth Lightning-counter march.',
    },
    {
      name: 'Taranis',
      element: 'Lightning',
      icon_path: '/images/elements/lightning_dragon_icon.png',
      unlock_requirement: 'Complete Story Mission 10',
      crystal_source: 'Kill Giant Breakers (Lightning Gnome Bosses)',
      skills: [
        { level: 5, name: 'Thunder Roar / Lightning Breath', role: 'High burst crit damage on enemies' },
        { level: 15, name: 'Storm Surge', role: 'Boosts team crit rate & attack speed' },
        { level: 25, name: 'Conductive Field', role: 'Bonus damage against debuffed targets (pairs with Antibody boss softener)' },
      ],
      notes: 'Ideal for Antibody softening Water Gnome Bosses for Oshawa.',
    },
    {
      name: 'Zephyr',
      element: 'Wind',
      icon_path: '/images/elements/wind_dragon_icon.png',
      unlock_requirement: 'Complete Story Mission 13',
      crystal_source: 'Arena Insignia Shop',
      skills: [
        { level: 5, name: 'Gale Breath', role: 'AoE damage + Attack Speed boost' },
        { level: 15, name: 'Tailwind', role: 'Dodge & speed amplification' },
        { level: 25, name: 'Tempest Aura', role: 'Passive speed & physical scaling' },
      ],
      notes: 'Used in Wind dodge/cleave marches (Qin Emperor / Hannibal Barca).',
    },
    {
      name: 'Ignatius',
      element: 'Fire',
      icon_path: '/images/elements/fire_dragon_icon.png',
      unlock_requirement: 'Complete Story Mission 15',
      crystal_source: 'Kill Lava Lurkers (Fire Gnome Bosses)',
      skills: [
        { level: 5, name: 'Inferno Breath', role: 'Heavy AoE magic fire burst' },
        { level: 15, name: 'Blaze Aura', role: 'Crit & offensive damage scaling' },
        { level: 25, name: 'Ember Fury', role: 'Passive attack amplification' },
      ],
      notes: 'Strong offensive dragon for Empress Wu / Hippolyta.',
    },
    {
      name: 'Lucasta',
      element: 'Holy',
      icon_path: '/images/elements/holy_dragon_icon.png',
      unlock_requirement: 'VIP Points Shop (100,000 VIP pts after VIP 15)',
      crystal_source: "VIP Points Shop (20 for 3,000 pts) & Theia's Roulette",
      skills: [
        { level: 5, name: 'Sacred Breath', role: 'Holy damage + team cleanse/shield' },
        { level: 15, name: 'Divine Grace', role: 'Healing & energy acceleration' },
        { level: 25, name: 'Radiant Aegis', role: 'Late-game damage reduction' },
      ],
      notes: 'Spender/late-game dragon.',
    },
    {
      name: 'Melanthios',
      element: 'Shadow',
      icon_path: '/images/elements/shadow_dragon_icon.png',
      unlock_requirement: 'VIP 15 Chest (IAP)',
      crystal_source: "Mysterious Pearl Shop & Theia's Roulette",
      skills: [
        { level: 5, name: 'Abyssal Breath', role: 'AoE shadow burst + control' },
        { level: 15, name: 'Nightmare Aura', role: 'Enemy energy/stat suppression' },
        { level: 25, name: 'Shadow Mastery', role: 'Endgame shadow amplification' },
      ],
      notes: 'Spender dragon — F2P players splash 1 Shadow Immortal (Himiko) into 4/5 Water instead.',
    },
  ];
}

function buildEventsCatalog() {
  return [
    {
      name: 'King of the Hill (KotH)',
      category: 'Server Progression',
      duration_days: 6,
      rotation_cycle_days: 28,
      f2p_tier: 'F2P Core',
      currencies: ['Speedups', 'AP Potions', 'Troop Training'],
      paid_vs_free: 'Free to compete in all 5 stages (Troops, Gnomes, Gathering, Building/Tech/Dragon 480 pts/min, Kill Event 48h). Dido/Cyrus/Arash/Hammurabi Selection Chests come from daily milestones & Overall Ranking (NOT Stage Ranking).',
      last_known_start: '2026-11-08',
    },
    {
      name: 'The Golden Path',
      category: 'Monthly Battle Pass',
      duration_days: 30,
      rotation_cycle_days: 30,
      f2p_tier: 'Mixed (Free + Pass)',
      currencies: ['Golden Path Merit Coins (Free Lv1-50 = 100; Carries Over)', 'Medallion+ (Paid for Lv 50+ repeat)'],
      paid_vs_free: 'Free Lv 1-50 track gives 100 Merit Coins (Server 590 confirmed); Medallion+ / Premium unlocks Lv 50+ repeat coins. Merit Coins carry over across rounds.',
      last_known_start: '2026-11-18',
    },
    {
      name: 'Seasonal Grail Festival (Enchanted Forest + Touch of Surprise)',
      category: 'Seasonal Festival',
      duration_days: 7,
      rotation_cycle_days: 30,
      f2p_tier: 'F2P Jackpot',
      currencies: ['Eternal Grails (Carries Over)', 'Tokens of Light (Carries Over)', 'Candies / Festival Coins (Expires)'],
      paid_vs_free: 'Requires Castle Lv 20 for co-op & lottery sub-events. Grails & Tokens of Light carry over permanently; minigame candies & shop coins expire (shop stays open +24h).',
      last_known_start: '2026-11-18',
    },
    {
      name: 'Gilded Club (Max Bounty & Fortune Wheel)',
      category: 'Alliance Co-op Event',
      duration_days: 6,
      rotation_cycle_days: 28,
      f2p_tier: 'Mixed (Free + ₹550 Pass)',
      currencies: ['Tycoon Coins (Expires)', 'Purple Tokens (Expires)', 'VIP Pass (Paid)'],
      paid_vs_free: 'Only Rally Leader gets Bounty Stars—use 1-for-1 Bounty Swaps. Hoard Tycoon Coins for 1,200 single-day Limited-Time Reward (100 Purple Tokens). Shop stays open +24h.',
      last_known_start: '2026-11-26',
    },
    {
      name: "Theia's Roulette",
      category: 'Immortal Wheel',
      duration_days: 3,
      rotation_cycle_days: 14,
      f2p_tier: 'Gem / Spender',
      currencies: ['Gems', 'Roulette Tickets'],
      paid_vs_free: 'Features Holy/Shadow Immortals (Himiko, Siegfried, Theodora, Bjorn) & Dragon Crystals. Does NOT feature Merlin.',
      last_known_start: '',
    },
    {
      name: 'Trionfi of Fate',
      category: 'Immortal Wheel',
      duration_days: 3,
      rotation_cycle_days: 28,
      f2p_tier: 'Gem / Spender',
      currencies: ['Gems', 'Wheel Tokens'],
      paid_vs_free: 'Features KotH Immortals (Dido, Cyrus). Good for bulk gem dumps (20k-30k) if targeting Dido stars.',
      last_known_start: '',
    },
    {
      name: 'Deepsea Venture',
      category: 'Festival Minigame',
      duration_days: 3,
      rotation_cycle_days: 30,
      f2p_tier: 'Spender Heavy',
      currencies: ['Lustrous Pearls (Expires)', 'Scales (Expires)'],
      paid_vs_free: 'No gem pack for extra Lustrous Pearls—F2P collects daily/task pearls only.',
      last_known_start: '2026-11-24',
    },
    {
      name: 'Wisdom Well',
      category: 'Wishing Gacha',
      duration_days: 3,
      rotation_cycle_days: 30,
      f2p_tier: 'Spender Heavy',
      currencies: ['Divine Coins (Paid, 1 Free/Day)', 'Cinder of Wish (Expires)'],
      paid_vs_free: 'Paid Goddess Gift bundles for extra coins; F2P gets 1 free daily wish.',
      last_known_start: '2026-11-26',
    },
    {
      name: 'Legion of Frostborne (SvS / KvK)',
      category: 'Cross-Server War',
      duration_days: 42,
      rotation_cycle_days: 60,
      f2p_tier: 'F2P Core',
      currencies: ['Merit Coins (KvK)', 'Thermal/Honor Tokens'],
      paid_vs_free: 'Opens Season 1 (~Day 50 after Preparation Phase). Unlocks seasonal Immortals & F2P Castle Skins.',
      last_known_start: '',
    },
    {
      name: 'Endless Tower',
      category: 'PvE Progression',
      duration_days: 7,
      rotation_cycle_days: 7,
      f2p_tier: 'F2P Core',
      currencies: ['Stardust', 'Gems'],
      paid_vs_free: 'Weekly Sun–Sat progressive floor-clearing challenge testing single-march sustain and elemental counters.',
      last_known_start: '2026-11-29',
    },
    {
      name: 'Arms Race',
      category: 'Server Progression',
      duration_days: 3,
      rotation_cycle_days: 7,
      f2p_tier: 'F2P Core',
      currencies: ['Artifact Chests', 'Speedups'],
      paid_vs_free: 'Twice weekly (Sun–Mon 2d & Thu–Sat 3d): rewards building, tech research, troop training, and artifact crafts.',
      last_known_start: '2026-11-29',
    },
    {
      name: 'Operation Frontline',
      category: 'Alliance Co-op Event',
      duration_days: 4,
      rotation_cycle_days: 7,
      f2p_tier: 'F2P Core',
      currencies: ['Alliance War Points'],
      paid_vs_free: 'Weekly Mon–Thu alliance Escort & Interception convoy event earning Alliance War Points.',
      last_known_start: '2026-11-30',
    },
    {
      name: 'Elemental Bond',
      category: 'Server Progression',
      duration_days: 2,
      rotation_cycle_days: 2,
      f2p_tier: 'High Value',
      currencies: ['Philosopher Stones', 'Elemental Scrolls'],
      paid_vs_free: 'Continuous 2-day back-to-back elemental cycle rewarding summons & elemental growth.',
      last_known_start: '2026-11-29',
    },
    {
      name: 'Zuma Tower',
      category: 'Festival Minigame',
      duration_days: 3,
      rotation_cycle_days: 8,
      f2p_tier: 'Conditional',
      currencies: ['Visions of Zuma', 'Mystic Ancient Coins'],
      paid_vs_free: 'Tower-climb exploration; claiming a floor reward resets you to Floor 1. First step is safe/free.',
      last_known_start: '2026-11-29',
    },
    {
      name: 'Mercantile Path',
      category: 'Alliance Co-op Event',
      duration_days: 3,
      rotation_cycle_days: 14,
      f2p_tier: 'F2P Core',
      currencies: ['0 AP Cost'],
      paid_vs_free: '3-day caravan escort (0 AP). Use Refill -> Dispatch Now to skip 2-minute ambush cooldown for artifact chests.',
      last_known_start: '2026-11-29',
    },
    {
      name: "Malena's Ambition",
      category: 'Alliance Co-op Event',
      duration_days: 3,
      rotation_cycle_days: 14,
      f2p_tier: 'F2P Core',
      currencies: ['Alliance & Milestone Chests'],
      paid_vs_free: '3-day alliance city-wall defense vs Gnome waves scaling to the defended city base level.',
      last_known_start: '2026-11-29',
    },
    {
      name: 'Contention of Lords',
      category: 'PvP Event',
      duration_days: 2,
      rotation_cycle_days: 14,
      f2p_tier: 'Conditional',
      currencies: ['Kill Points'],
      paid_vs_free: '2-day recurring server Kill Event scoring points via PvP combat; honor server NAP rules.',
      last_known_start: '2026-12-01',
    },
    {
      name: 'Chaos Roulette',
      category: 'Immortal Wheel',
      duration_days: 3,
      rotation_cycle_days: 14,
      f2p_tier: 'High Value',
      currencies: ['Eyes of Chaos'],
      paid_vs_free: 'Spins Eyes of Chaos for Chaos Immortals (25-pull pity guarantee, efficiency stop at 200 spins).',
      last_known_start: '2026-12-07',
    },
    {
      name: 'Battle of Asteria',
      category: 'Alliance Co-op Event',
      duration_days: 3,
      rotation_cycle_days: 14,
      f2p_tier: 'F2P Core',
      currencies: ['Otherworld Crystals'],
      paid_vs_free: 'Biweekly Shadow Rogue camps (Lv 1–30) + Alliance Bosses rewarding Affinity & Otherworld Crystals (use 1-troop boss taps).',
      last_known_start: '2026-12-07',
    },
    {
      name: 'Infernal Assault',
      category: 'Alliance Co-op Event',
      duration_days: 3,
      rotation_cycle_days: 14,
      f2p_tier: 'F2P Core',
      currencies: ['Alliance War Points'],
      paid_vs_free: '3-day alliance boss waves paying activity chests & Alliance War Points.',
      last_known_start: '2026-12-06',
    },
    {
      name: 'Stellar Compass',
      category: 'Wishing Gacha',
      duration_days: 4,
      rotation_cycle_days: 14,
      f2p_tier: 'Conditional',
      currencies: ['Compass Tokens', 'Gems'],
      paid_vs_free: '4-day grid/compass draw event for Immortal fragments & speedups.',
      last_known_start: '2026-12-07',
    },
    {
      name: 'Lucky Spin',
      category: 'Immortal Wheel',
      duration_days: 3,
      rotation_cycle_days: 14,
      f2p_tier: 'High Value',
      currencies: ['Stardust', 'Crimson Moonlight', 'Gems'],
      paid_vs_free: '3-day cost-efficient spin wheel for Stardust, Crimson Moonlight & progression materials.',
      last_known_start: '2026-12-10',
    },
    {
      name: 'Illusion Battlefield',
      category: 'Alliance Co-op Event',
      duration_days: 2,
      rotation_cycle_days: 14,
      f2p_tier: 'F2P Core',
      currencies: ['Illusion Points'],
      paid_vs_free: 'Biweekly Regular/Prime Alliance League opening around Server Day 30 + Chronicle 21 Royal Ambition.',
      last_known_start: '',
    },
  ];
}

function buildEventCurrencies() {
  return [
    {
      currency_name: 'Eternal Grails',
      event_name: 'Seasonal Festivals / Grail Shop',
      carryover_status: 'carries_over',
      f2p_cap_notes: 'No cap; persists permanently across all seasonal festivals.',
      strategy_notes: 'Keep banked for Exclusive Artifact schematics (70-560 Grails) or Himiko/Shadow-Light chests; never waste on Dragon Crystal chests.',
      source_url: 'https://infinitykingdom.gtarcade.com/',
      verified_by_user: true,
    },
    {
      currency_name: 'Tokens of Light',
      event_name: 'Seasonal Festivals (Touch of Surprise / Wish Grail)',
      carryover_status: 'carries_over',
      f2p_cap_notes: 'Permanent festival gacha tickets; carry over between seasonal festivals.',
      strategy_notes: 'Board level resets each event, so either batch-scratch during an upgraded board or stockpile 300-500+ for Wish Grail / high-level Wonder Card pushes.',
      source_url: 'https://infinitykingdom.gtarcade.com/',
      verified_by_user: true,
    },
    {
      currency_name: 'Golden Path Merit Coins',
      event_name: 'The Golden Path (Monthly Battle Pass)',
      carryover_status: 'carries_over',
      f2p_cap_notes: 'Confirmed from Server 590 in-game screenshot: Merit Coins carry over across monthly rounds, and pure F2P players earn 100 Merit Coins on the Lv 1-50 free track (post-50 repeat rewards are locked behind paid Medallion+).',
      strategy_notes: 'Coins carry over across monthly rounds, though shop purchase limits reset every ~30 days. Prioritize AP Flasks (10 coins = 1,000 AP) or save across rounds for 200-coin Meta Immortal shards.',
      source_url: 'https://ik-wiki.com/posts/new-golden-path-2-8-5',
      verified_by_user: true,
    },
    {
      currency_name: 'Turkey / Feast Tokens / Days of Gratitude Coins',
      event_name: 'Thanksgiving / Days of Gratitude Festival',
      carryover_status: 'expires',
      f2p_cap_notes: 'Temporary seasonal challenge shop currency; expires when shop timer ends (24h after minigames close).',
      strategy_notes: 'Always spend 100% before the Challenge Shop timer expires—prioritize Tokens of Light, Stardust, and Superior Resource/Speedup Chests.',
      source_url: 'https://infinitykingdom.gtarcade.com/',
      verified_by_user: true,
    },
    {
      currency_name: 'Candies (Enchanted Forest)',
      event_name: 'Enchanted Forest Festival Minigame',
      carryover_status: 'expires',
      f2p_cap_notes: 'Event-specific casting currency; vanishes when Enchanted Forest timer ends.',
      strategy_notes: 'Cast on x1 or x5 multiplier to hit co-op milestones before the minigame closes.',
      source_url: 'https://infinitykingdom.gtarcade.com/',
      verified_by_user: true,
    },
    {
      currency_name: 'Tycoon Coins',
      event_name: 'Gilded Club / Fortune Wheel / Private Treasure Gallery',
      carryover_status: 'expires',
      f2p_cap_notes: '6-day event currency (~1,370 free coins from VIP Pass + dailies + 260-star Max Bounty). Wheel averages 8.98 return per 10 spent.',
      strategy_notes: 'Limited-Time Rewards reset daily at 00:00 UTC (1,200 / 3,600 / 7,200). Hoard coins and dump 1,200 in ONE day for 100 Purple Tokens, or spend directly in Gallery before 24h post-event shop closes.',
      source_url: 'https://infinitykingdom.gtarcade.com/',
      verified_by_user: true,
    },
    {
      currency_name: 'Purple Tokens / Purple Gems (Gilded Club)',
      event_name: 'Gilded Club / Private Treasure Gallery',
      carryover_status: 'expires',
      f2p_cap_notes: 'Event shop tokens used for Shadow & Light Selection Chest II (50 tokens = 30 shards).',
      strategy_notes: 'Spend before the Private Treasure Gallery closes (24h after wheel ends).',
      source_url: 'https://infinitykingdom.gtarcade.com/',
      verified_by_user: true,
    },
    {
      currency_name: 'Lustrous Pearls',
      event_name: 'Deepsea Venture',
      carryover_status: 'expires',
      f2p_cap_notes: '3-day event pachinko currency; no gem purchase pack (F2P uses daily/task pearls only).',
      strategy_notes: 'Drop all free pearls before the event closes.',
      source_url: 'https://ik-wiki.com/posts/first-look-at-deep-sea-venture-is-the-new-event-worth-your-resources',
      verified_by_user: true,
    },
    {
      currency_name: 'Divine Coins & Cinder of Wish',
      event_name: 'Wisdom Well',
      carryover_status: 'expires',
      f2p_cap_notes: '3-day wishing event; F2P gets 1 free wish/day.',
      strategy_notes: 'Claim daily free wish and spend Cinder of Wish before event ends.',
      source_url: 'https://infinitykingdom.gtarcade.com/',
      verified_by_user: true,
    },
    {
      currency_name: 'Mysterious Pearls',
      event_name: 'Mysterious Pearl Shop (Daily Deals)',
      carryover_status: 'carries_over',
      f2p_cap_notes: 'Permanent shop currency earned from Daily Deal chests.',
      strategy_notes: 'Never expires; save or spend on unlocked event Immortals (Dido/Attila) at 5 Pearls = 5 shards.',
      source_url: 'https://infinity-kingdom.fandom.com/wiki/Mysterious_Pearl_Shop',
      verified_by_user: true,
    },
    {
      currency_name: 'Purple Soul Crystals',
      event_name: 'Alchemy Lab / Market / Tower of Knowledge',
      carryover_status: 'carries_over',
      f2p_cap_notes: 'Permanent account currency (60 Epic shards melt = 6,000 Soul Crystals).',
      strategy_notes: 'Keep 100k+ reserve for Merlin Market stacks (100 crystals/shard) and ToK Lv 35+ Epic skills (20k unlock, 163.4k to Lv 8).',
      source_url: 'https://infinity-kingdom.fandom.com/wiki/Tower_of_Knowledge',
      verified_by_user: true,
    },
    {
      currency_name: 'Novice Space Portal (Purple)',
      event_name: 'Server Migration (Beginner)',
      carryover_status: 'carries_over',
      f2p_cap_notes: 'NO expiration timer (verified by user). Becomes unusable once Castle reaches Level 9+.',
      strategy_notes: 'Keep Engine strictly at Castle 8 on Server 591 until both 590 and 591 are in Season 1, then migrate free.',
      source_url: 'https://ik-wiki.com/posts/server-migration-post-patch-2-8-8-october-2025',
      verified_by_user: true,
    },
    {
      currency_name: 'Space Portal (Orange)',
      event_name: 'Server Migration (Castle 9+)',
      carryover_status: 'carries_over',
      f2p_cap_notes: 'Permanent bag item; 20,000 Alliance Coins each (1/day) or 50 Merit Coins.',
      strategy_notes: 'Portal cost scales with highest historical Lord Power; post-2.8.8 free migration applies if below target server Command Power.',
      source_url: 'https://ik-wiki.com/posts/server-migration-post-patch-2-8-8-october-2025',
      verified_by_user: true,
    },
    {
      currency_name: 'Stardust',
      event_name: 'Immortal Scroll — Portraits (Epic / Elite)',
      carryover_status: 'carries_over',
      f2p_cap_notes: 'Permanent progression currency used to infuse Epic/Elite Immortal Portraits up to Lv 50.',
      strategy_notes: 'Concentrate Stardust on your Main March carries & tanks (Harald III, Merlin, Dido) for Lv 10/20/30 class milestones.',
      source_url: 'https://infinitykingdom.gtarcade.com/',
      verified_by_user: true,
    },
    {
      currency_name: 'Crimson Moonlight',
      event_name: 'Immortal Scroll — Portraits (Chaos Immortals)',
      carryover_status: 'carries_over',
      f2p_cap_notes: 'Permanent endgame portrait currency specifically required to level Chaos Immortal portraits up to Lv 50.',
      strategy_notes: 'Bank exclusively for Chaos Immortals (Loki, Wukong, Athena, Poseidon, Fu Fei, Anubis).',
      source_url: 'https://infinitykingdom.gtarcade.com/',
      verified_by_user: true,
    },
    {
      currency_name: 'Vision of Zuma',
      event_name: 'Zuma Tower',
      carryover_status: 'unverified',
      f2p_cap_notes: 'Attempt token used for Safe Exploration in Zuma Tower (first step per run is free). Carryover not yet verified via (i) tooltip.',
      strategy_notes: 'Upload Zuma Tower (i) info tooltip before deciding whether to save across rounds or burn immediately.',
      source_url: 'https://infinitykingdom.gtarcade.com/',
      verified_by_user: false,
    },
    {
      currency_name: 'Purity Crystals',
      event_name: "Kingdom's Heart Event",
      carryover_status: 'unverified',
      f2p_cap_notes: "Currency used in Kingdom's Heart event. Carryover/expiration not yet verified via (i) tooltip.",
      strategy_notes: "Check Kingdom's Heart (i) info tooltip in-game and save rule once confirmed.",
      source_url: 'https://infinitykingdom.gtarcade.com/',
      verified_by_user: false,
    },
    {
      currency_name: 'Plum Revenge',
      event_name: 'PvP / Counter-Attack Event',
      carryover_status: 'unverified',
      f2p_cap_notes: 'Item/token used to counter-attack rival lords. Expiration rule not yet verified via (i) tooltip.',
      strategy_notes: 'Upload in-game item description tooltip to confirm whether unused charges expire or stay in Bag.',
      source_url: 'https://infinitykingdom.gtarcade.com/',
      verified_by_user: false,
    },
    {
      currency_name: 'Raffle Ticket',
      event_name: "Theia's Roulette",
      carryover_status: 'unverified',
      f2p_cap_notes: "Spin ticket used in Theia's Roulette. Check event (i) tooltip to verify whether tickets convert/expire or bank cleanly.",
      strategy_notes: "Use on Holy/Shadow Immortal wheels (Himiko, Siegfried, Theodora) once carryover rule is verified from tooltip.",
      source_url: 'https://ik-wiki.com/',
      verified_by_user: false,
    },
    {
      currency_name: 'Silver Coin',
      event_name: 'Redemption Events',
      carryover_status: 'unverified',
      f2p_cap_notes: 'Used in Redemption Events. Check exact shop expiration timer and Bag tooltip before hoarding.',
      strategy_notes: 'Confirm whether tied to seasonal Redemption Shop timer before letting event close.',
      source_url: 'https://infinitykingdom.gtarcade.com/',
      verified_by_user: false,
    },
    {
      currency_name: 'Magic Wand',
      event_name: 'Enchanted Forest Event',
      carryover_status: 'unverified',
      f2p_cap_notes: 'Casting item used in Enchanted Forest Event. Check in-game (i) tooltip before holding past event timer.',
      strategy_notes: 'Used to trigger Enchanted Forest spins/casts during Seasonal Grail Festivals.',
      source_url: 'https://infinitykingdom.gtarcade.com/',
      verified_by_user: false,
    },
    {
      currency_name: 'Glorious Challenge Credentials',
      event_name: 'Glorious Challenge Event',
      carryover_status: 'expires',
      f2p_cap_notes: 'Event-specific entry/ticket for Glorious Challenge Event; confirmed expiring at event end.',
      strategy_notes: 'Use all Glorious Challenge Credentials before the Glorious Challenge window closes.',
      source_url: 'https://infinitykingdom.gtarcade.com/',
      verified_by_user: true,
    },
    {
      currency_name: 'Crystal Ball',
      event_name: 'Stellar Compass Event',
      carryover_status: 'unverified',
      f2p_cap_notes: 'Divination token used to perform horoscopes in the Stellar Compass Event. Check (i) tooltip for carryover rules.',
      strategy_notes: 'Use for Stellar Compass horoscope pulls; verify whether unused Crystal Balls carry between rotations.',
      source_url: 'https://infinitykingdom.gtarcade.com/',
      verified_by_user: false,
    },
  ].map((c) => {
    const lower = c.currency_name.toLowerCase();
    let icon = findAssetIcon(miscIconFiles, '/images/icons', c.currency_name);
    if (!icon) {
      if (lower.includes('gratitude') || lower.includes('turkey') || lower.includes('feast')) icon = '/images/icons/days_of_gratitude_coin.png';
      else if (lower.includes('magic wand')) icon = '/images/icons/magic_wand.png';
      else if (lower.includes('glorious challenge')) icon = '/images/icons/glorious_challenge_credentials.png';
      else if (lower.includes('crystal ball')) icon = '/images/icons/crystal_ball.png';
      else if (lower.includes('zuma')) icon = '/images/icons/vision_of_zuma.png';
      else if (lower.includes('lustrous')) icon = '/images/icons/lustrous_pearl.png';
      else if (lower.includes('tycoon')) icon = '/images/icons/tycoon_coin.png';
      else if (lower.includes('divine') || lower.includes('cinder')) icon = '/images/icons/divine_coin.png';
      else if (lower.includes('purity')) icon = '/images/icons/purity_crystal.png';
      else if (lower.includes('plum')) icon = '/images/icons/plum_revenge.png';
      else if (lower.includes('raffle')) icon = '/images/icons/raffle_ticket.png';
      else if (lower.includes('silver')) icon = '/images/icons/silver_coin.png';
      else if (lower.includes('merit')) icon = '/images/icons/merit_coin.png';
      else if (lower.includes('grail')) icon = '/images/icons/eternal_grail.png';
      else if (lower.includes('pearl')) icon = '/images/icons/mystery_pearl.png';
      else if (lower.includes('soul crystal')) icon = '/images/icons/soul_crystal.png';
      else if (lower.includes('philosopher')) icon = '/images/icons/philosopher_s_stone.png';
      else if (lower.includes('gem')) icon = '/images/icons/gem.png';
      else if (lower.includes('light')) icon = '/images/icons/redeem_icon.png';
    }
    return { ...c, icon_path: icon };
  });
}

function buildGuides() {
  const guides = [];
  guides.push({
    slug: 'verified-core-mechanics',
    title: 'Verified Infinity Kingdom Core Mechanics & Anti-Hallucination Rules',
    category: 'Core Rules',
    source_url: 'https://ik-wiki.com/',
    content: [
      'TROOP TIERS (ik-wiki): Tier 2 unlocks at Castle 10; Tier 3 unlocks at Castle 20; Tier 4 unlocks at Castle 30 (and Bowmen/Shieldmen/Spearmen/Cavalry Barracks 30); Tier 5 unlocks at CASTLE 40 (Wall 39, Training Grounds 39, ToK 39, Forge 39, Barracks 40). NEVER claim T5 unlocks at Castle 35.',
      'DRAGONS (Fandom): Unlocked at Castle 5, max Level 40. The 3 Dragon skills unlock at Dragon Level 5, Level 15, and Level 25 (NOT Level 30). Max skill level is 10. Alliance Help does NOT apply to Dragon upgrades.',
      'RALLY & BOUNTY MECHANICS: Infinity Kingdom rallies fight as sequential 1v1 waves (not combined simultaneous march power). An 88k + 29k rally fights 88k alone first, then 29k against survivors. In Max Bounty, ONLY the rally leader/spawner earns Bounty Stars and quest progress; joiners do not get stars unless doing 1-for-1 Bounty Swaps.',
      'AP vs SP vs STAMINA: Action Points (AP, green vial) govern world map targets (Gnomes, Bosses, Ruins, player castles ~99 AP). Stamina (SP) is used in Well of Time.',
      'SPARRING vs HONOR: Clicking Spar on an alliance member does zero prosperity damage and awards ZERO Honor / KotH points. Kill Event Honor requires attacking non-allied targets.',
      'FESTIVAL SUB-EVENTS GATE: Sub-events like Enchanted Forest and Touch of Surprise require Castle Level 20 (on same server; sub-characters at Castle 20 DO unlock them).',
      'KOTH (KING OF THE HILL): 5 stages over 6 days: (1) Troop Training & Fortifications, (2) Defeat Gnomes & Bosses, (3) Resource Gathering (2 resources = 1 point), (4) Construction, Research & Dragon Upgrades (480 pts/min completed), (5) Kill Event / Honor (48h, ~25 pts/Honor, doubled by Rank Advancement). Stage ranking mail gives Philosopher Stones/gems—Epic Immortal Selection Chests (Dido) ONLY come from daily stage milestones and final Overall Ranking.',
      'SERVER MIGRATION (Patch 2.8.8): Requires target server in the SAME season and not in active SvS/LoF war. Novice Space Portal (Purple) has NO expiration timer, only restricted to Castle <= 8. Players below Command Power migrate freely (unless King locks borders); players >= Command Power need Special Migration Slots (3 in S1, 5 in S2, 8 in Conquest/Legendary).',
      'PORTAL & RAID SAFETY: City plundering has 0% tax and only steals unprotected resources above the Warehouse protection cap.',
    ].join('\n\n'),
  });

  for (const [title, text] of Object.entries(raw.fandomData)) {
    if (!text || text.length < 100 || title === 'Immortals') continue;
    guides.push({
      slug: `fandom-${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
      title: `Fandom Wiki: ${title}`,
      category: 'Fandom Wiki',
      source_url: `https://infinity-kingdom.fandom.com/wiki/${encodeURIComponent(title.replace(/\s+/g, '_'))}`,
      content: text.slice(0, 12000),
    });
  }

  for (const [postPath, post] of Object.entries(raw.ikPosts)) {
    if (!post?.text || post.text.length < 100) continue;
    const cat = postPath.split('/')[2] || 'IK Wiki';
    let content = post.text.slice(0, 12000);
    if (postPath.includes('golden-path')) {
      content =
        'VERIFIED USER SCREENSHOT OVERRIDE (Server 590): In the live Golden Path UI, post-Level 50 repeat Merit Coins require purchasing Medallion+, so pure F2P players earn 100 Merit Coins per round (carrying over between rounds).\n\n' +
        content.replace(/500[-–]600|550|630/g, '100 (F2P Lv 1-50 cap without Medallion+)');
    }
    guides.push({
      slug: postPath.replace(/^\/posts\//, ''),
      title: post.title,
      category: cat,
      source_url: post.url,
      content,
    });
  }

  return guides;
}

const kb = {
  generatedAt: new Date().toISOString(),
  immortals: parseImmortals(),
  tokSkills: parseTokSkills(),
  artifacts: buildArtifacts(),
  dragons: buildDragons(),
  eventsCatalog: buildEventsCatalog(),
  eventCurrencies: buildEventCurrencies(),
  guides: buildGuides(),
};

fs.writeFileSync(path.resolve(process.cwd(), 'data', 'verified-ik-kb.json'), JSON.stringify(kb, null, 2));
console.log('Generated enriched data/verified-ik-kb.json:');
console.log('  Immortals:', kb.immortals.length);
console.log('  With Bot Lore/Skill/Stats:', kb.immortals.filter((i) => i.active_skill_name).length);
console.log('  With Full Sprites:', kb.immortals.filter((i) => i.sprite_path).length);
console.log('  ToK Skills:', kb.tokSkills.length);
console.log('  Artifacts:', kb.artifacts.length);
console.log('  Dragons:', kb.dragons.length);
console.log('  Events Catalog:', kb.eventsCatalog.length);
console.log('  Event Currencies:', kb.eventCurrencies.length);
console.log('  Guides:', kb.guides.length);
