import fs from 'fs';
import path from 'path';

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

async function main() {
  fs.mkdirSync('public/images/immortals', { recursive: true });
  fs.mkdirSync('public/images/elements', { recursive: true });

  const imgResp = await fetch('https://infinity-kingdom.fandom.com/api.php?action=query&list=allimages&ailimit=500&format=json', {
    headers: { 'User-Agent': UA },
  });
  const json = await imgResp.json();
  const allImages = json.query?.allimages || [];

  let okCount = 0;
  let failCount = 0;
  const manifest = {};

  for (const img of allImages) {
    const name = img.name;
    const isElementOrDragon = /^(Fire|Water|Earth|Lightning|Wind|Holy|Shadow)_?(dragon)?_icon\.png$/i.test(name);
    const isSkipIcon = /^(Attack|Defense|Bowmen|Cavalry|Shieldmen|Spearmen|Support|Mage|Alliance|Arena|Calliope|Clio|Commons|Edit|Events|.*_ruins|Soul_Crystal|Philosopher|Gem)/i.test(name);
    const isImmortalIcon = name.endsWith('_icon.png') && !isElementOrDragon && !isSkipIcon;

    if (!isImmortalIcon && !isElementOrDragon) continue;

    const targetDir = isElementOrDragon ? 'public/images/elements' : 'public/images/immortals';
    const safeFile = name.toLowerCase().replace(/[^a-z0-9._-]/g, '_');
    const outPath = path.join(targetDir, safeFile);

    try {
      const res = await fetch(img.url, {
        headers: {
          'User-Agent': UA,
          'Referer': 'https://infinity-kingdom.fandom.com/',
        },
      });
      if (!res.ok) {
        console.log('FAIL HTTP', res.status, name);
        failCount++;
        continue;
      }
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length < 100) {
        console.log('FAIL TINY', buf.length, name);
        failCount++;
        continue;
      }
      fs.writeFileSync(outPath, buf);
      okCount++;
      manifest[name] = '/' + outPath.replace(/\\/g, '/').replace(/^public\//, '');
    } catch (e) {
      console.log('FAIL ERR', name, e.message);
      failCount++;
    }
  }

  fs.writeFileSync('data/portrait-manifest.json', JSON.stringify(manifest, null, 2));
  console.log(`Done: ${okCount} downloaded, ${failCount} failed`);
}

main();
