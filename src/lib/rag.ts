import fs from 'fs';
import path from 'path';

export type QueryIntent =
  | 'tok'
  | 'march'
  | 'event'
  | 'currency'
  | 'building'
  | 'dragon'
  | 'migration'
  | 'general';

export interface GuideChunkItem {
  id: string;
  slug: string;
  title: string;
  topic: string;
  element: string | null;
  source_url: string;
  content: string;
}

export interface MarchArchetypeItem {
  name: string;
  element: string;
  tier: string;
  lineup: string[];
  dragon: string;
  core_tok_skills: string[];
  strengths: string;
  weaknesses: string;
  notes: string;
}

interface KbRagSlice {
  guideChunks?: GuideChunkItem[];
  marchArchetypes?: MarchArchetypeItem[];
  elementCounters?: {
    cycle: string;
    special: string[];
    aura_rules: string[];
  };
}

let cachedSlice: KbRagSlice | null = null;

function loadRagSlice(): KbRagSlice {
  if (cachedSlice) return cachedSlice;
  const kbPath = path.resolve(process.cwd(), 'data', 'verified-ik-kb.json');
  cachedSlice = JSON.parse(fs.readFileSync(kbPath, 'utf8')) as KbRagSlice;
  return cachedSlice;
}

export function classifyQueryIntent(userMessage: string): {
  intents: Set<QueryIntent>;
  targetElement: string | null;
} {
  const s = userMessage.toLowerCase();
  const intents = new Set<QueryIntent>();

  if (/\b(tok|tower of knowledge|skill|skills|passive|aura|blessing|triggered|grace|slot)\b/.test(s)) {
    intents.add('tok');
  }
  if (/\b(march|lineup|team|comp|composition|counter|immortal|purple|epic|orange|elite|rare|chaos|hybrid|gather|swap|artifact|exclusive)\b/.test(s)) {
    intents.add('march');
  }
  if (/\b(event|koth|king of the hill|golden path|roulette|frostborne|svs|kvk|relic|cor|asteria|deepsea|wisdom well|stellar|trionfi|spider|bounty|schedule)\b/.test(s)) {
    intents.add('event');
  }
  if (/\b(currency|coin|coins|token|tokens|grail|grails|pearl|pearls|cinder|expire|carry|carryover|hoard|save|spend)\b/.test(s)) {
    intents.add('currency');
  }
  if (/\b(castle|wall|forge|barracks|building|prereq|prerequisite|troop|t2|t3|t4|t5|academy|hospital|warehouse|mint)\b/.test(s)) {
    intents.add('building');
  }
  if (/\b(dragon|glyndwr|ignis|gaia|talents?|crystal)\b/.test(s)) {
    intents.add('dragon');
  }
  if (/\b(migrat|portal|server|season|merge)\b/.test(s)) {
    intents.add('migration');
  }
  if (intents.size === 0) {
    intents.add('general');
  }

  let targetElement: string | null = null;
  const em = s.match(/\b(water|fire|wind|earth|lightning|electric|holy|light|shadow|dark|chaos)\b/);
  if (em) {
    const raw = em[1];
    targetElement =
      raw === 'electric' ? 'Lightning' : raw === 'light' ? 'Holy' : raw === 'dark' ? 'Shadow' : raw.charAt(0).toUpperCase() + raw.slice(1);
  }

  return { intents, targetElement };
}

export function searchGuideChunks(
  query: string,
  opts: { topics?: string[]; element?: string | null; limit?: number } = {}
): GuideChunkItem[] {
  const chunks = loadRagSlice().guideChunks || [];
  const limit = opts.limit ?? 4;
  const words = query
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 3);

  const topicSet = opts.topics && opts.topics.length > 0 ? new Set(opts.topics) : null;
  const targetElem = opts.element ? opts.element.toLowerCase() : null;

  const scored = chunks
    .map((ch) => {
      const titleLower = ch.title.toLowerCase();
      const bodyLower = ch.content.toLowerCase();
      let score = 0;

      for (const w of words) {
        if (titleLower.includes(w)) score += 4;
        if (bodyLower.includes(w)) score += 1.5;
      }
      if (topicSet && topicSet.has(ch.topic)) score += 2.5;
      if (targetElem && ch.element && ch.element.toLowerCase() === targetElem) score += 2.5;
      if (ch.slug === 'verified-core-mechanics') score += 1.5;

      return { ch, score };
    })
    .filter((x) => x.score > 1.5)
    .sort((a, b) => b.score - a.score);

  // Deduplicate by slug+id and cap at max 2 chunks per guide for diversity
  const out: GuideChunkItem[] = [];
  const perSlug = new Map<string, number>();
  for (const item of scored) {
    const cnt = perSlug.get(item.ch.slug) || 0;
    if (cnt >= 2) continue;
    perSlug.set(item.ch.slug, cnt + 1);
    out.push(item.ch);
    if (out.length >= limit) break;
  }
  return out;
}

export function getMarchArchetypes(element?: string | null): MarchArchetypeItem[] {
  const list = loadRagSlice().marchArchetypes || [];
  if (!element) return list;
  const el = element.toLowerCase();
  const matched = list.filter((m) => m.element.toLowerCase().includes(el));
  return matched.length > 0 ? matched : list.slice(0, 4);
}

export function getElementCounters() {
  return loadRagSlice().elementCounters || null;
}
