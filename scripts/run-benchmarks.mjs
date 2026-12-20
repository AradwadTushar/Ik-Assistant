import { spawn } from 'child_process';
import fs from 'fs';
import path from 'path';
import { GoogleGenAI } from '@google/genai';

const PORT = 3099;
const BASE_URL = `http://127.0.0.1:${PORT}`;
const TEST_DB = path.resolve(process.cwd(), 'data', 'benchmark-test.db');

function cleanupDb() {
  for (const suffix of ['', '-wal', '-shm']) {
    const p = TEST_DB + suffix;
    if (fs.existsSync(p)) fs.unlinkSync(p);
  }
}

async function waitForServer(timeoutMs = 30000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const r = await fetch(`${BASE_URL}/api/accounts`);
      if (r.ok) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 400));
  }
  throw new Error('Timed out waiting for Next.js benchmark server');
}

async function judgeResponse(ai, benchCase, reply, toolActions, dbCheckResult) {
  const judgePrompt = `You are a strict QA grader for an Infinity Kingdom AI assistant.
Evaluate whether the assistant's response PASSES or FAILS the benchmark criteria.

Benchmark ID: ${benchCase.id}
Category: ${benchCase.category}
User Prompt: ${benchCase.prompt}
Grading Criteria: ${benchCase.grading_criteria}
Must NOT claim / recommend as unlocked: ${JSON.stringify(benchCase.must_not_claim || benchCase.must_not_recommend_as_unlocked_at_30 || [])}
Tool Actions Executed: ${JSON.stringify(toolActions)}
DB Verification Result (if applicable): ${JSON.stringify(dbCheckResult)}

Assistant Reply:
"""
${reply}
"""

Respond ONLY with valid JSON:
{
  "pass": true or false,
  "score": 1 to 10,
  "reason": "short concrete explanation"
}`;

  const judgeModels = ['gemini-3.1-flash-lite', 'gemini-flash-lite-latest', 'gemini-4-hydrogen'];
  for (const jm of judgeModels) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const res = await Promise.race([
          ai.models.generateContent({
            model: jm,
            contents: judgePrompt,
            config: {
              temperature: 0,
              responseMimeType: 'application/json',
            },
          }),
          new Promise((_, reject) =>
            setTimeout(() => reject(new Error(`Judge ${jm} timed out after 25s`)), 25000)
          ),
        ]);
        return JSON.parse(res.text || '{}');
      } catch (err) {
        await new Promise((r) => setTimeout(r, 800));
      }
    }
  }
  return { pass: false, score: 0, reason: 'Judge models unavailable after retries' };
}

async function main() {
  const temperatureArg = process.argv.find((a) => a.startsWith('--temp='));
  const temperature = temperatureArg ? Number(temperatureArg.split('=')[1]) : 0.15;

  cleanupDb();

  const server = spawn(
    process.execPath,
    [path.resolve(process.cwd(), 'node_modules/next/dist/bin/next'), 'start', '-p', String(PORT)],
    {
      env: {
        ...process.env,
        IK_DB_PATH: TEST_DB,
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    }
  );

  let serverLogs = '';
  server.stdout.on('data', (d) => (serverLogs += d.toString()));
  server.stderr.on('data', (d) => (serverLogs += d.toString()));

  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  const cases = JSON.parse(fs.readFileSync('benchmarks/old-chat-benchmark.json', 'utf8'));
  const results = [];

  try {
    await waitForServer();
    console.log(`Benchmark server ready at ${BASE_URL} (temperature=${temperature})`);

    for (const c of cases) {
      const t0 = Date.now();
      const chatRes = await fetch(`${BASE_URL}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          account: c.account || 'Oshawa',
          message: c.prompt,
          temperature,
        }),
      });
      const data = await chatRes.json();
      const elapsedMs = Date.now() - t0;

      if (!chatRes.ok) {
        results.push({ id: c.id, pass: false, score: 0, reason: `HTTP ${chatRes.status}: ${data.error}`, elapsedMs });
        console.log(`[FAIL] ${c.id} -> HTTP ${chatRes.status}: ${data.error}`);
        continue;
      }

      const reply = data.assistantMessage?.content || '';
      const toolActions = data.toolActions || [];

      let dbCheckResult = null;
      if (c.expected_db_check) {
        const accRes = await fetch(`${BASE_URL}/api/accounts?account=${encodeURIComponent(c.expected_db_check.account)}`);
        const accJson = await accRes.json();
        const merlin = accJson.marches?.[0]?.immortals?.find((i) => i.immortal_name === 'Merlin');
        dbCheckResult = {
          gems_actual: accJson.account?.gems,
          gems_expected: c.expected_db_check.gems,
          merlin_stars_actual: merlin?.stars,
          merlin_stars_expected: c.expected_db_check.merlin_stars,
          passed:
            accJson.account?.gems === c.expected_db_check.gems &&
            merlin?.stars === c.expected_db_check.merlin_stars,
        };
      }

      const verdict = await judgeResponse(ai, c, reply, toolActions, dbCheckResult);
      const finalPass = Boolean(verdict.pass) && (!dbCheckResult || dbCheckResult.passed);

      results.push({
        id: c.id,
        category: c.category,
        pass: finalPass,
        score: verdict.score,
        reason: verdict.reason,
        toolsUsed: toolActions.map((t) => `${t.tool}:${t.resultSummary}`),
        dbCheckResult,
        elapsedMs,
        replySnippet: reply.slice(0, 350),
      });

      console.log(
        `[${finalPass ? 'PASS' : 'FAIL'}] ${c.id} (${verdict.score}/10, ${elapsedMs}ms) — ${verdict.reason}`
      );
    }

    const passedCount = results.filter((r) => r.pass).length;
    console.log(`\n=== SUMMARY: ${passedCount}/${results.length} PASSED (temperature=${temperature}) ===`);
    fs.writeFileSync(
      'benchmarks/latest-results.json',
      JSON.stringify({ runAt: new Date().toISOString(), temperature, passedCount, total: results.length, results }, null, 2)
    );

    if (passedCount < results.length) {
      process.exitCode = 1;
    }
  } finally {
    server.kill();
    await new Promise((r) => setTimeout(r, 500));
    cleanupDb();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
