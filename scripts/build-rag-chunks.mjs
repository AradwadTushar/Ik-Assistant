import fs from 'fs';
import path from 'path';

const kbPath = path.resolve(process.cwd(), 'data', 'verified-ik-kb.json');
const kb = JSON.parse(fs.readFileSync(kbPath, 'utf8'));

function detectTopic(slug, title, text) {
  const s = `${slug} ${title}`.toLowerCase();
  if (/tok|tower-of-knowledge|skill|passive|aura/.test(s)) return 'tok_skills';
  if (/castle|wall|forge|barracks|building|tier-upgrade|academy|hospital|warehouse/.test(s)) return 'buildings';
  if (/koth|king-of-the-hill|golden-path|roulette|frostborne|svs|kvk|relic|pearl|event|harbour|harbor|ruin|bounty|deep-sea|wonderful-journey/.test(s)) return 'events';
  if (/migration|portal|merge/.test(s)) return 'migration';
  if (/dragon/.test(s)) return 'dragons';
  if (/build|counter|loki|mage|affinity|talent|boost|star-upgrade|artifact|insignia/.test(s)) return 'march_builds';
  if (/immortal|reborn|morgan/.test(s)) return 'immortals';
  if (/troop/.test(s)) return 'troops';
  return 'general';
}

function detectElement(slug, title, text) {
  const s = `${slug} ${title}`.toLowerCase();
  for (const el of ['Water', 'Fire', 'Wind', 'Earth', 'Lightning', 'Holy', 'Shadow', 'Chaos']) {
    if (s.includes(el.toLowerCase())) return el;
  }
  return null;
}

function chunkGuide(guide) {
  const raw = String(guide.content || '').replace(/\r\n/g, '\n').trim();
  if (!raw) return [];
  const topic = detectTopic(guide.slug, guide.title, raw);
  const element = detectElement(guide.slug, guide.title, raw);

  // Split by headings or double newlines, then pack into ~950 char chunks with overlap
  const blocks = raw
    .split(/\n(?=#{1,3}\s|==[^=]+==|\n)/)
    .map((b) => b.trim())
    .filter((b) => b.length > 20);

  const chunks = [];
  let buf = '';
  let idx = 0;

  const flush = () => {
    if (!buf.trim()) return;
    chunks.push({
      id: `${guide.slug}#${idx++}`,
      slug: guide.slug,
      title: guide.title,
      topic,
      element,
      source_url: guide.source_url || '',
      content: buf.trim(),
    });
    buf = '';
  };

  for (const block of blocks) {
    if (block.length > 1000) {
      flush();
      const lines = block.split('\n');
      let sub = '';
      for (const line of lines) {
        if (sub.length + line.length + 1 > 950 && sub.length > 100) {
          chunks.push({
            id: `${guide.slug}#${idx++}`,
            slug: guide.slug,
            title: guide.title,
            topic,
            element,
            source_url: guide.source_url || '',
            content: sub.trim(),
          });
          sub = line;
        } else {
          sub = sub ? `${sub}\n${line}` : line;
        }
      }
      if (sub.trim()) {
        chunks.push({
          id: `${guide.slug}#${idx++}`,
          slug: guide.slug,
          title: guide.title,
          topic,
          element,
          source_url: guide.source_url || '',
          content: sub.trim(),
        });
      }
      continue;
    }

    if (buf.length + block.length + 2 > 950 && buf.length > 150) {
      flush();
    }
    buf = buf ? `${buf}\n\n${block}` : block;
  }
  flush();
  return chunks;
}

const allChunks = [];
for (const g of kb.guides || []) {
  allChunks.push(...chunkGuide(g));
}

kb.guideChunks = allChunks;
fs.writeFileSync(kbPath, JSON.stringify(kb, null, 2), 'utf8');
console.log(`Built ${allChunks.length} section chunks from ${(kb.guides || []).length} guides.`);
