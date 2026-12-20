import fs from 'fs';
import path from 'path';

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

async function main() {
  fs.mkdirSync('public/images/sprites', { recursive: true });
  fs.mkdirSync('public/images/icons', { recursive: true });

  // 1. Fetch full tree of iViscosity/Infinity-Kingdom-Bot
  const treeRes = await fetch('https://api.github.com/repos/iViscosity/Infinity-Kingdom-Bot/git/trees/main?recursive=1', {
    headers: { 'User-Agent': UA },
  });
  const treeJson = await treeRes.json();
  const paths = (treeJson.tree || []).map((t) => t.path);
  const infoPaths = paths.filter((p) => p.startsWith('immortal_data/') && p.endsWith('/info.json'));
  const spritePaths = paths.filter((p) => p.startsWith('immortal_data/') && p.endsWith('/sprite.png'));

  console.log('Bot info.json count:', infoPaths.length, 'sprite.png count:', spritePaths.length);

  const botImmortals = {};
  for (const p of infoPaths) {
    const slug = p.split('/')[1];
    try {
      const r = await fetch(`https://raw.githubusercontent.com/iViscosity/Infinity-Kingdom-Bot/main/${p}`);
      if (r.ok) {
        const json = await r.json();
        const inner = json[Object.keys(json)[0]];
        botImmortals[slug] = inner;
      }
    } catch (e) {
      console.log('ERR info:', p, e.message);
    }
  }

  for (const p of spritePaths) {
    const slug = p.split('/')[1];
    const outPath = path.join('public/images/sprites', `${slug}.png`);
    try {
      if (!fs.existsSync(outPath) || fs.statSync(outPath).size === 0) {
        const r = await fetch(`https://raw.githubusercontent.com/iViscosity/Infinity-Kingdom-Bot/main/${p}`);
        if (r.ok) {
          fs.writeFileSync(outPath, Buffer.from(await r.arrayBuffer()));
        }
      }
      if (botImmortals[slug]) {
        botImmortals[slug].sprite_path = `/images/sprites/${slug}.png`;
      }
    } catch (e) {
      console.log('ERR sprite:', p, e.message);
    }
  }

  // 2. Also download Fandom role/troop/UI icons into public/images/icons
  const fImgRes = await fetch('https://infinity-kingdom.fandom.com/api.php?action=query&list=allimages&ailimit=500&format=json', {
    headers: { 'User-Agent': UA },
  });
  const fImgJson = await fImgRes.json();
  const fImages = fImgJson.query?.allimages || [];
  let extraIcons = 0;
  for (const img of fImages) {
    if (/^(Attack|Defense|Bowmen|Cavalry|Shieldmen|Spearmen|Support|Mage|Arena_Ticket|Soul_Crystal|Philosopher|Gem|Mystery_Pearl|Golden_Path|King_of_the_Hill|Theia|Insignia|Events|Alliance|Honor|Harbor|Market)/i.test(img.name)) {
      const safe = img.name.toLowerCase().replace(/[^a-z0-9._-]/g, '_');
      const outPath = path.join('public/images/icons', safe);
      if (!fs.existsSync(outPath)) {
        try {
          const r = await fetch(img.url, {
            headers: { 'User-Agent': UA, Referer: 'https://infinity-kingdom.fandom.com/' },
          });
          if (r.ok) {
            fs.writeFileSync(outPath, Buffer.from(await r.arrayBuffer()));
            extraIcons++;
          }
        } catch {}
      }
    }
  }

  fs.writeFileSync('data/bot-immortals.json', JSON.stringify(botImmortals, null, 2));
  console.log('Saved data/bot-immortals.json:', Object.keys(botImmortals).length, 'heroes | extra Fandom icons:', extraIcons);
  console.log('All Fandom image names:', fImages.filter(i => !i.name.endsWith('_icon.png') || /^(Gem|Philosopher|Soul|Mystery|Arena|Attack|Defense|Bowmen|Cavalry|Shieldmen|Spearmen|Support|Mage)/i.test(i.name)).map(i => i.name));
}

main();
