# IK-Assistant — Project Brief & Handoff Spec

> **Purpose:** Mobile-first, zero-hallucination **Infinity Kingdom F2P Progression Assistant** built as a standalone app in `c:\Production Ready Projects\IK-Assistant`.

---

## 1. Core Problem to Solve
- Generic AI chatbots (like standard Gemini chat) forget the player's current marches, skills, and artifacts mid-conversation.
- Generic AI hallucinates critical rules—most painfully **event currency expiration/carryover**, causing wasted resources for an F2P player.
- The user wants a **purpose-built, game-authentic assistant app** used primarily on **mobile** that tracks **3 accounts**, remembers every decision and build change, reads **in-game screenshots**, displays **exact Immortal images**, and runs on the **Gemini API**.

---

## 2. Verified Game Data & Research Sources
No official public Infinity Kingdom REST API exists from Yoozoo/GTarcade. Concrete data and portraits must be scraped/verified and stored locally from:
1. **IK Wiki (`https://ik-wiki.com/`)**: Immortals, elemental builds (Water, Fire, Earth, Lightning, Wind, Holy, Shadow), Tower of Knowledge (ToK) skills, Artifacts & Unique/Exclusive Artifacts, event guides (Golden Path, Blessings of Triss, Theia's Roulette / Lucky Spin, Legion of Frostborne / SvS, Throne of the Supreme, Chaos Roulette), calculators, and server-jump rules.
2. **Infinity Kingdom Fandom Wiki (`https://infinitykingdom.fandom.com/`)**: Encyclopedic pages and MediaWiki-hosted Immortal/item images.
3. **Official GTarcade Site & Forum (`https://infinitykingdom.gtarcade.com/`, `https://forum.gtarcade.com/?gid=153`)**: Official patch notes, event announcements, and currency carryover rules (e.g., persistent currencies like *Tokens of Light* and *Eternal Grails* vs. expiring temporary minigame/shop tokens).
4. **Community Guides & Schemas (`r/InfinityKingdom`, *Zelus' Ultimate IK Guide*, GitHub repos like `iViscosity/Infinity-Kingdom-Bot` and `MHK-BOT/infinity-bot`)**: F2P progression math and structured Immortal/skill layouts.

---

## 3. Product & Architectural Requirements

### A. Multi-Account Support (3 Characters)
- Support **3 separate characters/accounts** (e.g., 1 Main + 2 Support/Partner/Farm accounts).
- Instant **Account Switcher** in the mobile UI.
- Each account tracks its own:
  - Role (`Main`, `Event Partner`, `Loot Farm`)
  - Marches & Immortals (star level, boost/grade, level)
  - Dragons & Dragon talents
  - Equipped Tower of Knowledge (ToK) skills
  - Equipped Artifacts & Unique Artifacts
  - Key currencies, speedups, Philosopher's Stones, Gems, Castle/Chronicle stage
- Cross-account awareness (coordinating partner events and farm looting).

### B. Persistent Memory & "Unconfirmed Old Chat" Safety
- All account state lives in a persistent local database (SQLite), updated automatically via structured Gemini tool calls whenever the user reports a change in chat or uploads a screenshot.
- **Handling Historical Gemini Chat Import:**
  - The user's past Gemini chat is used as **historical context + a benchmark of past mistakes to outperform**, NOT as guaranteed current truth (the user made unreported in-game changes, and old Gemini hallucinated).
  - Unverified items inferred from old chat must be tagged `unconfirmed_from_history` so the user can confirm/overwrite them via UI or fresh screenshots.

### C. Zero-Hallucination Currency & Event Rules
- Maintain a **Verified Event Currency Registry** (`carries_over` / `expires` / `unverified`) sourced from GTarcade/IK-Wiki guides plus user confirmations.
- **Strict Rule:** If a currency's carryover rule is not verified in the DB, the assistant MUST NOT guess "it expires" or "it carries over"—it must state it is unverified and ask for a screenshot of the in-game `(i)` info tooltip (or run a live verified lookup).

### D. Multimodal Screenshot Input
- Upload/paste in-game screenshots directly from mobile (camera/gallery): march screens, Immortal builds, ToK skills, Artifact rolls, Event Shops, inventory, battle reports.
- Gemini Vision extracts structured data, compares against the active account's DB state, and proposes/applies updates.

### E. UI & Aesthetic ("Built for Infinity Kingdom", Mobile-First)
- **No generic dark neon AI aesthetic.**
- Design around a **Norheim War-Room / Royal Strategy Tome** theme:
  - Deep obsidian-slate & warm parchment/stone surfaces with burnished antique gold borders.
  - Jewel-toned elemental accents (Sapphire Water, Crimson Fire, Amber Earth, Storm Teal Lightning, Emerald Wind, Ivory/Gold Holy, Royal Violet Shadow).
  - Classic display serif headers paired with crisp mobile-readable UI typography.
  - Framed Immortal cards displaying **exact scraped Immortal portraits** from the local image cache.
- **Mobile-First Layout & App Feel:**
  - Installable PWA + responsive bottom navigation / swipeable drawers (Chat + Screenshot Drop, My Marches & Builds, Event & Currency Tracker, Account Switcher).
  - One-click local launcher + Cloudflare Quick Tunnel support for live mobile access.

---

## 4. Overnight Build, Benchmark & Iterative Testing Loop
Once the user supplies:
1. **Gemini API key** (`.env.local`, gitignored)
2. **Old Gemini chat export**
3. **Details for their 3 accounts**

Execute the following loop autonomously:
1. **Scrape & Seed Knowledge Base:** Build scraper to cache Immortal portraits, stats, ToK skills, Artifacts, and event/currency rules locally.
2. **Build App & Multi-Account State Engine:** Next.js (React + Tailwind) + SQLite + Gemini API (vision + structured tool calling).
3. **Seed Benchmark Suite from Old Gemini Chat:** Extract real user questions, march-memory failures, mid-chat build swaps, and currency-carryover traps from the user's old chat.
4. **Iterative Evaluation & Tuning Loop:**
   - Run automated queries against the app's Gemini pipeline.
   - Check: memory retention, correct state updates, zero currency hallucinations, citation/grounding accuracy, F2P strategic quality, and response formatting.
   - Tune **model temperature**, system prompt, RAG retrieval, and tool-calling schemas across iterations until every benchmark case passes and clearly beats the old Gemini responses.
5. **Pre-Commit Verification Gate:** Run `npx tsc --noEmit`, unit/integration tests, and `npm run build` cleanly.
