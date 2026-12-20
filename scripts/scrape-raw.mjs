import fs from 'fs';
import path from 'path';

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

async function fetchJson(url) {
  const res = await fetch(url, { headers: { 'User-Agent': UA } });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res.json();
}

async function fetchText(url) {
  const res = await fetch(url, { headers: { 'User-Agent': UA } });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res.text();
}

function htmlToCleanText(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|h1|h2|h3|h4|li|tr)>/gi, '\n')
    .replace(/<\/(td|th)>/gi, ' | ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n\s*\n+/g, '\n')
    .trim();
}

async function main() {
  fs.mkdirSync('data', { recursive: true });
  fs.mkdirSync('public/images/immortals', { recursive: true });
  fs.mkdirSync('public/images/elements', { recursive: true });

  // 1. Scrape Fandom pages via MediaWiki API
  const fandomTitles = [
    'Immortals',
    'Tower of Knowledge',
    'Dragons',
    'Dragon',
    'Artifacts',
    'Castle',
    'Events',
    'King of the Hill',
    "Theia's Roulette",
    'Mysterious Pearl Shop',
    'VIP',
    'VIP Points Shop',
    'Harbor',
    'Ruins',
    'Honor',
    'Market',
    'The Forge',
  ];

  const fandomData = {};
  for (const title of fandomTitles) {
    try {
      const url = `https://infinity-kingdom.fandom.com/api.php?action=parse&page=${encodeURIComponent(title)}&prop=wikitext&format=json`;
      const json = await fetchJson(url);
      if (json.parse?.wikitext?.['*']) {
        fandomData[title] = json.parse.wikitext['*'];
        console.log('Fandom OK:', title, fandomData[title].length, 'chars');
      } else {
        console.log('Fandom MISS:', title);
      }
    } catch (e) {
      console.log('Fandom ERR:', title, e.message);
    }
  }

  // 2. Scrape Fandom images list & download Immortal/Element/Dragon icons locally
  const imgResp = await fetchJson('https://infinity-kingdom.fandom.com/api.php?action=query&list=allimages&ailimit=500&format=json');
  const allImages = imgResp.query?.allimages || [];
  const downloadedImages = {};

  for (const img of allImages) {
    const name = img.name;
    const isImmortalIcon = name.endsWith('_icon.png') && !/^(Attack|Defense|Bowmen|Cavalry|Shieldmen|Spearmen|Support|Mage|Fire|Water|Earth|Lightning|Wind|Holy|Shadow|Chaos|.*_dragon|.*_ruins|Arena_Ticket|Soul_Crystal|Philosopher|Gem)/i.test(name);
    const isElementOrDragon = /^(Fire|Water|Earth|Lightning|Wind|Holy|Shadow)_?(dragon)?_icon\.png$/i.test(name);

    if (isImmortalIcon || isElementOrDragon) {
      const targetDir = isElementOrDragon ? 'public/images/elements' : 'public/images/immortals';
      const safeFile = name.toLowerCase().replace(/[^a-z0-9._-]/g, '_');
      const outPath = path.join(targetDir, safeFile);
      try {
        if (!fs.existsSync(outPath) || fs.statSync(outPath).size === 0) {
          const res = await fetch(img.url, { headers: { 'User-Agent': UA } });
          if (res.ok) {
            const buf = Buffer.from(await res.arrayBuffer());
            fs.writeFileSync(outPath, buf);
          }
        }
        downloadedImages[name] = '/' + outPath.replace(/\\/g, '/').replace(/^public\//, '');
      } catch (e) {
        console.log('Img ERR:', name, e.message);
      }
    }
  }
  console.log('Downloaded local icons:', Object.keys(downloadedImages).length);

  // 3. Scrape ik-wiki.com posts across key categories
  const ikCategories = [
    '/category/events',
    '/category/immortals',
    '/category/dragon',
    '/category/buildings',
    '/category/server-migration',
    '/category/battle-passes',
    '/category/shops',
    '/category/builds-all-elements',
    '/category/new-player-guides',
    '/category/progression-builds-for-non-c50-players',
    '/category/legion-of-frostborne-svs',
    '/category/lord-lady-talents-and-honor',
    '/category/ruins',
    '/category/harbour',
    '/category/troops',
  ];

  const postUrls = new Set();
  for (const cat of ikCategories) {
    try {
      const html = await fetchText('https://ik-wiki.com' + cat);
      for (const m of html.matchAll(/href="(\/posts\/[^"]+)"/g)) {
        postUrls.add(m[1]);
      }
    } catch (e) {
      console.log('ik-wiki cat ERR:', cat, e.message);
    }
  }
  console.log('ik-wiki unique posts found:', postUrls.size);

  const ikPosts = {};
  for (const postPath of postUrls) {
    try {
      const html = await fetchText('https://ik-wiki.com' + postPath);
      const title = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i)?.[1]?.replace(/<[^>]+>/g, '').trim()
        || html.match(/<title>(.*?)<\/title>/i)?.[1]
        || postPath;
      // Extract main article if present
      const mainMatch = html.match(/<main[\s\S]*?<\/main>/i)?.[0] || html.match(/<article[\s\S]*?<\/article>/i)?.[0] || html;
      const text = htmlToCleanText(mainMatch);
      ikPosts[postPath] = { title, url: 'https://ik-wiki.com' + postPath, text: text.slice(0, 25000) };
    } catch (e) {
      console.log('ik-wiki post ERR:', postPath, e.message);
    }
  }
  console.log('ik-wiki posts scraped:', Object.keys(ikPosts).length);

  fs.writeFileSync('data/raw-scrape.json', JSON.stringify({
    scrapedAt: new Date().toISOString(),
    fandomData,
    downloadedImages,
    ikPosts,
  }, null, 2));
  console.log('Saved data/raw-scrape.json');
}

main();
