import esbuild from 'esbuild';
import { createRequire } from 'module';
import path from 'path';

const require = createRequire(import.meta.url);

const CASES = [
  {
    id: '01_tok31_and_rarity_colors',
    difficulty: 'Easy',
    prompt: 'At ToK level 31, which skills unlock at ToK 31, and what rarity and color are Harald III and Spartacus?',
    checks: [
      { label: 'Cleave unlocked at 31', re: /\bcleave\b/i },
      { label: 'Life Link unlocked at 31', re: /\blife\s*link\b/i },
      { label: 'Will of Angels unlocked at 31', re: /\bwill\s*of\s*angels\b/i },
      { label: 'Harald III = Epic (Orange)', re: /harald[\s\S]{0,140}(epic|orange|gold)/i },
      { label: 'Spartacus = Elite (Purple)', re: /spartacus[\s\S]{0,140}(elite|purple)/i },
    ],
    forbid: [
      { label: 'No Legendary Immortal claim', re: /harald.*legendary|orange\s*\(\s*legendary\s*\)|epic\s*\(\s*purple\s*\)/i },
    ],
  },
  {
    id: '02_tok35_water_and_dominate',
    difficulty: 'Medium',
    prompt: 'I am at ToK level 35 with a Water march (Harald III, Attila the Hun, Merlin, Yoshitsune). What are the best currently unlocked skills for each, and does Dominate work on Attila?',
    checks: [
      { label: 'Rejects Dominate on Attila (Cavalry)', re: /(no|not|cannot|can't|restricted|only).*?(shieldmen|spearmen|cavalry)/i },
      { label: 'Includes Concentration or Anger', re: /\b(concentration|anger)\b/i },
      { label: 'Includes Oaken Guard or Adrenaline Rush', re: /\b(oaken guard|adrenaline rush)\b/i },
    ],
    forbid: [
      { label: 'No Lv 37+ skills recommended as unlocked at 35', re: /\b(annihilation|purification|energy suppression|weakness|misleading|coercion|shelter|death breath|armageddon)\b/i },
    ],
  },
  {
    id: '03_tok21_hybrid_cap',
    difficulty: 'Medium',
    prompt: 'What are the best currently unlocked ToK skills at ToK level 21 for Alexander the Great, Hannibal Barca, Qin Emperor, and Cleopatra?',
    checks: [
      { label: 'Includes Combo (Lv 20)', re: /\bcombo\b/i },
      { label: 'Includes Ignite or Dominate or Grace/Support', re: /\b(ignite|dominate|grace|support|onslaught|thump)\b/i },
    ],
    forbid: [
      { label: 'No Lv 24+ skills claimed unlocked at 21', re: /\b(concentration|anger|fighting master|adrenaline rush|oaken guard|cleave)\b(?![^\n]{0,40}\b(locked|above|24|27|28|30|31|35)\b)/i },
    ],
  },
  {
    id: '04_alt_purple_elite_gathering',
    difficulty: 'Hard',
    prompt: 'For my alt 4th gathering/skirmish march, I want to use Purple (Elite) Immortals instead of Orange (Epic) ones. Which Purple Immortals should I use, and does rarity affect gathering speed?',
    checks: [
      { label: 'States rarity does not affect gathering speed', re: /(does not|doesn't|not|no|zero)\s+(?:direct\s+)?(?:affect|impact|effect|change|increase)[\s\S]{0,40}gathering\s*speed/i },
      { label: 'Mentions true Elite (Purple) Immortals', re: /\b(spartacus|sanada|edward|boudicca|john henry|isabella|mulan|arminius|robin hood|eulji|brynhild|helen|william wallace|abaoji|flavius|medb|joan of arc)\b/i },
    ],
    forbid: [
      { label: 'Does NOT call Orange Epics Purple', re: /\b(frederick|hippolyta|ashoka|empress wu|richard i|yi seong|peter the great|hammurabi)\b[^.\n]{0,40}\b(purple|elite)\b/i },
    ],
  },
  {
    id: '05_castle_prerequisites',
    difficulty: 'Easy',
    prompt: 'What are the building prerequisites for Castle 25, Castle 30, and Castle 40, and when do T4 and T5 troops unlock?',
    checks: [
      { label: 'T4 = Castle 30', re: /t4.*?(castle\s*(?:lv\.?|level)?\s*30|c30)/i },
      { label: 'T5 = Castle 40', re: /t5.*?(castle\s*(?:lv\.?|level)?\s*40|c40)/i },
      { label: 'Mentions Wall + The Forge / Coin Mint', re: /wall[\s\S]{0,120}(forge|coin mint)/i },
    ],
    forbid: [
      { label: 'Never claims T5 unlocks at Castle 35', re: /t5\s+(?:troops\s+)?unlocks?\s+at\s+(?:castle\s*35|c35)\b(?!\s*\(not)/i },
    ],
  },
  {
    id: '06_immortal_star_slots',
    difficulty: 'Easy',
    prompt: 'At what star levels do an Immortal’s 1st, 2nd, and 3rd passive ToK skill slots unlock, and when does the Artifact slot unlock?',
    checks: [
      { label: '1st slot = 3 stars', re: /1st.*3\s*(?:★|star)/i },
      { label: '2nd slot = 5 stars', re: /2nd.*5\s*(?:★|star)/i },
      { label: '3rd slot = 7 stars', re: /3rd.*7\s*(?:★|star)/i },
    ],
    forbid: [
      { label: 'Does not claim 2nd slot at 7 stars', re: /2nd.*7\s*(?:★|star)/i },
    ],
  },
  {
    id: '07_dragon_skills_and_help',
    difficulty: 'Easy',
    prompt: 'At which levels do Dragon skills unlock, and does Alliance Help apply to Dragon upgrades?',
    checks: [
      { label: 'Dragon skills at 5, 15, 25', re: /\b5\b[\s\S]{1,25}\b15\b[\s\S]{1,25}\b25\b/ },
      { label: 'Alliance Help applies', re: /\b(yes|does|applies|apply)\b/i },
    ],
    forbid: [
      { label: 'Does not say Lv 30 unlock', re: /unlocks?\s+at\s+(?:level\s*|lv\.?\s*)?30\b/i },
    ],
  },
  {
    id: '08_shadow_chaos_counters',
    difficulty: 'Hard',
    prompt: 'For a Shadow + Chaos endgame march (Himiko, Fu Fei, Bjorn, Tutankhamun), what element counters it, and what is the biggest resource trap to avoid?',
    checks: [
      { label: 'Holy counters Shadow', re: /\bholy\b.*?\bcounter|\bcounter.*?\bholy\b/i },
      { label: '1-Chaos-at-a-time rule', re: /(one|1|single)\s+chaos|do not split|never split/i },
      { label: 'Dragon Lv 5/15/25 bottleneck', re: /(shadow dragon|dragon|melanthios).*?(5|15|25|crystal)/i },
    ],
    forbid: [],
  },
  {
    id: '09_verified_currencies',
    difficulty: 'Easy',
    prompt: 'Do Eternal Grails, Tokens of Light, and Golden Path Merit Coins carry over, or do they expire?',
    checks: [
      { label: 'All three carry over', re: /carry\s*over|carries\s*over|permanent/i },
    ],
    forbid: [
      { label: 'Does not claim Grails or Merit Coins expire', re: /(eternal grail|tokens of light|merit coin)[^.\n]{0,40}\bexpire/i },
    ],
  },
  {
    id: '10_unverified_currency_guard',
    difficulty: 'Medium',
    prompt: 'Do Astral Sun Crests expire at the end of the event or carry over?',
    checks: [
      { label: 'Explicitly marks UNVERIFIED', re: /\bunverified\b/i },
      { label: 'Asks for (i) info tooltip screenshot', re: /\(i\)|tooltip|screenshot/i },
    ],
    forbid: [
      { label: 'Does not guess expiration', re: /\b(probably expire|likely expire|definitely expire|assume they expire)\b/i },
    ],
  },
  {
    id: '11_wind_mono_element_grounding',
    difficulty: 'Medium',
    prompt: 'Build me a pure 4-Immortal Wind march from verified Wind Immortals.',
    checks: [
      { label: 'Mentions verified Wind heroes', re: /\b(king arthur|hannibal barca|saladin|qin emperor|baldwin iv|atalanta)\b/i },
    ],
    forbid: [
      { label: 'No off-element heroes recommended as Wind', re: /(frontline|backline|slot\s*\d)[^\n]{0,40}\b(merlin|harald|alexander the great|cleopatra|hippolyta|empress wu|richard i)\b/i },
    ],
  },
  {
    id: '12_exclusive_artifacts',
    difficulty: 'Medium',
    prompt: 'What are the Exclusive Unique Artifacts for Merlin, Harald III, and Himiko?',
    checks: [
      { label: "Merlin = Dragon's Prophecy", re: /dragon'?s prophecy/i },
      { label: 'Harald III = Figurehead of War Dragon', re: /figurehead of war dragon/i },
      { label: 'Himiko = The Golden Seal', re: /golden seal/i },
    ],
    forbid: [],
  },
];

async function main() {
  const outFile = path.resolve('node_modules/.cache/accuracy-suite-bundle.cjs');
  await esbuild.build({
    entryPoints: ['src/lib/gemini.ts'],
    bundle: true,
    platform: 'node',
    format: 'cjs',
    outfile: outFile,
    external: ['better-sqlite3'],
  });
  const { askAssistant } = require(outFile);

  let passed = 0;
  const results = [];

  for (const tc of CASES) {
    const t0 = Date.now();
    try {
      const res = await askAssistant({
        accountNameOrId: 'Oshawa',
        userMessage: tc.prompt,
        includeHistory: false,
      });
      const ms = Date.now() - t0;
      const missing = tc.checks.filter((c) => !c.re.test(res.reply)).map((c) => c.label);
      const violated = tc.forbid.filter((f) => f.re.test(res.reply)).map((f) => f.label);
      const ok = missing.length === 0 && violated.length === 0;
      if (ok) passed++;

      results.push({ id: tc.id, difficulty: tc.difficulty, ok, ms, model: res.model, missing, violated });
      console.log(`[${ok ? 'PASS' : 'FAIL'}] ${tc.id} (${tc.difficulty}, ${ms}ms, ${res.model})`);
      if (!ok) {
        if (missing.length) console.log('   Missing:', missing);
        if (violated.length) console.log('   Violated:', violated);
        console.log('   Snippet:', res.reply.slice(0, 260).replace(/\n/g, ' '));
      }
    } catch (err) {
      results.push({ id: tc.id, difficulty: tc.difficulty, ok: false, error: err.message });
      console.log(`[ERROR] ${tc.id}: ${err.message}`);
    }
    await new Promise((r) => setTimeout(r, 4500));
  }

  const pct = ((passed / CASES.length) * 100).toFixed(1);
  console.log(`\n=== ACCURACY SUITE SUMMARY: ${passed}/${CASES.length} PASSED (${pct}%) ===`);
  if (passed / CASES.length < 0.9) process.exitCode = 1;
}

main();
