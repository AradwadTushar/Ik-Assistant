import fs from 'fs';
import path from 'path';

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

async function main() {
  const fImgRes = await fetch('https://infinity-kingdom.fandom.com/api.php?action=query&list=allimages&ailimit=500&format=json', {
    headers: { 'User-Agent': UA },
  });
  const fImgJson = await fImgRes.json();
  const fImages = fImgJson.query?.allimages || [];

  const wanted = new Set([
    'Gem.png',
    'Gold.png',
    'Holy_Dragon_Crystal.png',
    'Shadow_Dragon_Crystal.png',
    'Market_Order.png',
    'Merit_Coin.png',
    'Mystery_Pearl.png',
    "Philosopher's_Stone.png",
    'SP.png',
    'Soul_Crystal.png',
    'VIP_Point.png',
    'Valor_Mark.png',
    'Events.png',
  ]);

  let count = 0;
  for (const img of fImages) {
    if (!wanted.has(img.name)) continue;
    const safe = img.name.toLowerCase().replace(/[^a-z0-9._-]/g, '_');
    const outPath = path.join('public/images/icons', safe);
    const r = await fetch(img.url, {
      headers: { 'User-Agent': UA, Referer: 'https://infinity-kingdom.fandom.com/' },
    });
    if (r.ok) {
      fs.writeFileSync(outPath, Buffer.from(await r.arrayBuffer()));
      count++;
      console.log('Downloaded:', safe);
    }
  }
  console.log('Total currency/UI icons downloaded:', count);
}

main();
