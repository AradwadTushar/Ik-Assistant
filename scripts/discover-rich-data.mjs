const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

async function check(url) {
  try {
    const r = await fetch(url, { headers: { 'User-Agent': UA } });
    const text = await r.text();
    console.log(url, '->', r.status, text.length);
    return { ok: r.ok, text };
  } catch (e) {
    console.log(url, '-> ERR', e.message);
    return { ok: false, text: '' };
  }
}

async function main() {
  // 1. Check GitHub repos mentioned in PROJECT_BRIEF.md
  await check('https://api.github.com/repos/iViscosity/Infinity-Kingdom-Bot/contents');
  await check('https://api.github.com/repos/MHK-BOT/infinity-bot/contents');

  // 2. Check ik-wiki immortal deepdives & builds
  const dd = await check('https://ik-wiki.com/category/immortal-deepdives');
  if (dd.ok) {
    console.log('ik-wiki deepdives:', [...new Set([...dd.text.matchAll(/href="(\/posts\/[^"]+)"/g)].map(m => m[1]))]);
  }
  const np = await check('https://ik-wiki.com/category/progression-builds-for-non-c50-players');
  if (np.ok) {
    console.log('ik-wiki non-c50 builds:', [...new Set([...np.text.matchAll(/href="(\/posts\/[^"]+)"/g)].map(m => m[1]))]);
  }

  // 3. Check Fandom individual Immortal pages & allimages continuation
  const fImg2 = await check('https://infinity-kingdom.fandom.com/api.php?action=query&list=allimages&ailimit=500&aifrom=Z&format=json');
  const fImmortals = await check('https://infinity-kingdom.fandom.com/api.php?action=parse&page=Merlin&prop=wikitext|images&format=json');
  if (fImmortals.ok) console.log('Fandom Merlin:', fImmortals.text.slice(0, 1200));
  const fTok = await check('https://infinity-kingdom.fandom.com/api.php?action=parse&page=Tower_of_Knowledge&prop=images&format=json');
  if (fTok.ok) console.log('Fandom ToK images:', fTok.text.slice(0, 1200));
}

main();
