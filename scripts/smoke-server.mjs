import { spawn } from 'child_process';
import path from 'path';

const PORT = 3097;
const BASE_URL = `http://127.0.0.1:${PORT}`;

async function waitReady() {
  for (let i = 0; i < 40; i++) {
    try {
      const r = await fetch(`${BASE_URL}/api/accounts`);
      if (r.ok) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error('Server did not become ready');
}

async function main() {
  const server = spawn(
    process.execPath,
    [path.resolve(process.cwd(), 'node_modules/next/dist/bin/next'), 'start', '-p', String(PORT)],
    { env: process.env, stdio: ['ignore', 'pipe', 'pipe'] }
  );

  try {
    await waitReady();
    const endpoints = [
      '/',
      '/api/accounts',
      '/api/currencies',
      '/api/kb',
      '/images/immortals/merlin_icon.png',
      '/images/elements/water_dragon_icon.png',
      '/manifest.json',
    ];
    for (const ep of endpoints) {
      const r = await fetch(`${BASE_URL}${ep}`);
      console.log(ep, '->', r.status);
      if (!r.ok) process.exitCode = 1;
    }
  } finally {
    server.kill();
  }
}

main();
