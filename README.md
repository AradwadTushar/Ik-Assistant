# Norheim Chronicle — IK-Assistant (Web & API)

> Zero-hallucination **Infinity Kingdom** F2P progression strategist & multi-account War-Room built with **Next.js 15**, **SQLite (`better-sqlite3`)**, **Tailwind CSS**, and **Gemini API** (multimodal Vision, structured tool calling, and Hybrid RAG).

## Features
- **Verified Local Knowledge Base (`data/verified-ik-kb.json`)**:
  - **102 Immortals** with verified elements, rarities/colors (`Uncommon=Green`, `Rare=Blue`, `Elite=Purple`, `Epic=Orange/Gold`, `Chaos=Red`), roles, troop types, active skills, and acquisition pools.
  - **117 Tower of Knowledge (ToK) Skills** with exact unlock levels (Lv 1–55), troop/role restrictions, and Soul Crystal costs.
  - **55 Exclusive & Standard Artifacts**, **7 Dragons**, **29 Events**, **23 Event Currencies**, **7 March Archetypes**, and **626 Section-Chunked Hybrid RAG Guide Chunks**.
- **Deterministic Zero-Hallucination Guards**:
  - Verifies mono-element rosters, ToK skill unlock levels/caps, Immortal rarity-color labels, and unverified event currencies before returning a response.
- **Multi-Account War-Room (`SQLite`)**:
  - Tracks multiple accounts, marches, ToK skills, artifacts, strategy plans, live server event clocks, and persistent FTS5 + semantic memories.
- **Multimodal Screenshot Vision**:
  - Upload or paste in-game screenshots in Chat to extract Immortal stats or verify `(i)` event currency tooltips.

## Quick Start
```bash
npm install
# Add GEMINI_API_KEY=... to .env.local
npm run dev
```

Open `http://localhost:3000`.

### Production + Mobile Cloudflare Tunnel
```powershell
.\start-ik-assistant.ps1 -Tunnel
```

## Verification & Accuracy Suite
```bash
npx tsc --noEmit
npm test
npm run build
node --env-file=.env.local scripts/run-accuracy-suite.mjs
```

## License
[MIT](LICENSE)
