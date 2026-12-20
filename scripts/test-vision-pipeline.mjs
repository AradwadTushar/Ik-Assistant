import { spawn } from 'child_process';
import fs from 'fs';
import path from 'path';

const PORT = 3098;
const BASE_URL = `http://127.0.0.1:${PORT}`;
const TEST_DB = path.resolve(process.cwd(), 'data', 'vision-test.db');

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
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error('Timed out waiting for vision test server');
}

async function main() {
  cleanupDb();
  const server = spawn(
    process.execPath,
    [path.resolve(process.cwd(), 'node_modules/next/dist/bin/next'), 'start', '-p', String(PORT)],
    { env: { ...process.env, IK_DB_PATH: TEST_DB }, stdio: ['ignore', 'pipe', 'pipe'] }
  );

  try {
    await waitForServer();
    const imgPath = path.resolve(process.cwd(), 'public/images/immortals/merlin_icon.png');
    const b64 = fs.readFileSync(imgPath).toString('base64');
    const res = await fetch(`${BASE_URL}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        account: 'Oshawa',
        message: 'Identify this Immortal icon I uploaded and summarize my current Merlin setup + how to get more Merlin shards F2P.',
        imageDataUrl: `data:image/png;base64,${b64}`,
      }),
    });
    const data = await res.json();
    console.log('Vision HTTP status:', res.status, 'Error:', data.error);
    console.log('Model reply snippet:', data.assistantMessage?.content?.slice(0, 400));
    console.log('Mentioned cards:', (data.mentionedCards || []).map((c) => c.name));
    if (!res.ok || !data.assistantMessage?.content?.toLowerCase().includes('merlin')) {
      process.exitCode = 1;
    }
  } finally {
    server.kill();
    await new Promise((r) => setTimeout(r, 400));
    cleanupDb();
  }
}

main();
