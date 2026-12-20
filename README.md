# Norheim Chronicle — Infinity Kingdom F2P Assistant

Mobile-first, zero-hallucination **Infinity Kingdom** progression strategist built with **Next.js 15**, **SQLite (`better-sqlite3`)**, **Tailwind CSS**, and **Gemini API** (multimodal Vision + structured tool calling).

## Key Features
- **3-Account War-Room State Engine (`SQLite`)**: Tracks **Oshawa** (`Main #590`), **Antibody** (`Event Partner #590`), and **Engine** (`Loot Farm #591`, Castle `<= 8` Novice Space Portal safety lock) with live audit logging and `unconfirmed_from_history` vs `confirmed` state tracking.
- **Zero-Hallucination Event Currency Registry**: Verifies carryover vs expiration rules against GTarcade/IK-Wiki & user tooltips. Any currency not verified in the registry explicitly reports `UNVERIFIED` and requests a screenshot of the in-game `(i)` tooltip instead of guessing.
- **Verified Local Knowledge Base & Portrait Cache**: Scraped from `ik-wiki.com` and `infinity-kingdom.fandom.com` (`84` Immortals, `63` Tower of Knowledge skills with exact Lv 1–40 unlock levels & Soul Crystal costs, `13` Artifacts, `101` guide chunks, plus local Immortal/Dragon/Element PNG portraits).
- **Multimodal Screenshot Vision**: Upload or paste mobile screenshots directly in War-Room Chat to identify Immortals, inspect ToK screens, or verify event tooltips.
- **Installable PWA & Quick Tunnel**: Responsive bottom navigation for mobile + `start-ik-assistant.ps1 -Tunnel` for live mobile access via Cloudflare Quick Tunnel.

## Quick Start
```bash
npm install
npm run seed    # optional: DB also auto-seeds on first request
npm run dev     # development server on http://localhost:3000
```

### Production + Mobile Tunnel
```powershell
.\start-ik-assistant.ps1 -Tunnel
```

## Verification & Benchmarks
```bash
npx tsc --noEmit
npm test
npm run build
npm run benchmark
```
