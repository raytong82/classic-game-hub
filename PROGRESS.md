# Progress Tracker / 進度追蹤

## Current Release: `v0.4.0`

**Last Updated**: 2026-12-27

### Completed Milestones (`v0.4.0`)
- [x] **Zero-Billing Firebase Spark Online 2P Infrastructure (`classic-game-hub-7fa8f`)**:
  - Bound `.firebaserc` to unbilled Spark project `classic-game-hub-7fa8f` (`billingEnabled: false`); left billed project `project-for-ray` untouched.
  - Enabled `firestore.googleapis.com`, registered Firebase Web App (`1:393117603283:web:738d4ca4308fe176d9cb26`), saved `firebase-applet-config.json`.
  - Created Firestore Native `(default)` database in `asia-east2` (Hong Kong, `freeTier: true`, `REALTIME_UPDATES_MODE_ENABLED`).
  - Enabled Firebase Auth **Google Sign-In** with authorized domains: `classic-game-hub-7fa8f.firebaseapp.com`, `classic-game-hub-7fa8f.web.app`, `localhost`, `classic-game-hub.vercel.app`.
  - Installed `firebase@^11` (zero `EBADENGINE` warnings on Node 22) and isolated all Firebase imports inside `src/platform/online/` + lazy `*OnlineView.tsx` chunks.
- [x] **Shared Online Room Layer (`src/platform/online/`)**:
  - `roomCode.ts` + `roomCode.test.ts`: pure 6-char room code generator/validator (`^[ABCDEFGHJKLMNPQRSTUVWXYZ2-9]{6}$`), invite URLs (`?room=`), Gomoku board flat codec, nickname sanitization.
  - `firebaseClient.ts`: Firebase App/Auth/Firestore initialization with `127.0.0.1` → `localhost` redirect guard and PII-safe thrown errors.
  - `OnlineAuthCard.tsx`: Bilingual Google Sign-In prompt with embedded-preview external browser fallback link (`signInWithPopup`).
  - `gomokuService.ts` & `llkService.ts`: Atomic batched writes, collision retries on `permission-denied`, two-party `pending_outcome` verification helpers, and waiting-room cleanup.
- [x] **Online 2-Player Game Modes**:
  - **QQ 風格連連看（模式 A 同種子競速）** (`src/games/lianliankan/online/LianliankanOnlineView.tsx`): Mirrored-seed boards, spaced (`>= 260ms`) progress sync with immutable `/clears/{uid}_{clearIndex}` logs, freeze/shuffle disrupt items (3 pairs/charge, 1s cooldown, max 10), expiry guards at `180s`, retryable finish claim, opponent auto-verification on `pending_outcome`, resign & timeout settlement.
  - **經典五子棋線上對弈** (`src/games/gomoku/online/GomokuOnlineView.tsx`): Turn-based `15×15` online board, black/white/random seat assignment, single-stone atomic move + immutable `/moves/{moveIndex}` log, `pending_outcome` auto-verification, draw offer/accept/decline, and resign error surfacing.
- [x] **Audited Firestore Security Rules (`firestore.rules` + `firebase-blueprint.json`)**:
  - Three independent read-only audits (`firebase-rules-auditor`): R1 (`2/5`) → R2 (`2/5`) → **R3 (`4/5`, 0 Critical / 0 Major, Minor only)**.
  - Released to `cloud.firestore/(default)` and verified active ruleset: `projects/classic-game-hub-7fa8f/rulesets/70ea7131-55fd-4a1e-95d3-e7b993cf97e6` (`2026-12-27T01:09:49.968424Z`).
- [x] **Documentation Sync**: Updated `README.md`, `PROGRESS.md`, `AGENTS.md`, `CONTRIBUTING.md`, `docs/ARCHITECTURE.md`, and `docs/MULTIPLAYER_FEASIBILITY.md`.

### Prior Release (`v0.3.0`)
- [x] Added 5 classic offline games (`othello`, `solitaire`, `freecell`, `spider`, `hearts`), shared card deck (`src/platform/cards/`), Gem Swap FX overhaul (`炫彩特效 / 精簡特效`), `createSeededRng`, `navigateFallbackDenylist: [/^\/__/]`, and `微軟經典` lobby filter (12 playable games total).

### Prior Release (`v0.2.0`)
- [x] Full Offline PWA (`vite-plugin-pwa` + Workbox), branded PNG icons, header `可離線` / `離線模式` badges, `安裝 App` prompt.
- [x] Added 6 classic offline games (`gomoku`, `memory`, `minesweeper`, `game2048`, `gemswap`, `sudoku`) + `docs/MULTIPLAYER_FEASIBILITY.md`.

### Prior Release (`v0.1.0`)
- [x] Project scaffold, React 19 + Vite 6 + Tailwind CSS 3 + TypeScript 5.8 + Vitest.
- [x] QQ-style Lianliankan engine (`<= 2`-turn outer wrap pathfinder, deadlock-free shuffle, 7 QQ shift rules) + 3 × 20 = 60 flat SVG icons.
- [x] GitHub repo created (`raytong82/classic-game-hub`), CI/CD workflows (`ci.yml`, `deploy-vercel.yml`), Vercel project created.

### Verification & QA Status (`v0.4.0`)
- [x] **Unit & Component Tests (`npm test`)**: **18 test files, 61/61 tests passed**.
- [x] **Type-check, Build & SW Precache (`npm run build`)**: Passed cleanly; `dist/sw.js` precaches all **42** built assets (`1207.70 KiB`) including all 12 games + online lazy chunks (`denylist:[/^\/__/]` confirmed). Verified `dist/assets/index-*.js` (`306.48 kB` / `93.22 kB` gzip) contains **zero Firebase code** (Firebase SDK isolated in lazy `OnlineAuthCard-*.js` `472.19 kB` / `113.60 kB` gzip).
- [x] **Firestore Security Rules Release**: Independently audited **4/5** (R3), released and verified active on `classic-game-hub-7fa8f` (`(default)`).
- [x] **Live Browser QA (`vite preview` @ `http://127.0.0.1:4173`, `1280×800` & `390×844`)**:
  - **0 console errors** across every visited view and interaction.
  - Desktop Lobby rendered all **12** playable games and activated **`可離線`** badge after SW reload.
  - Lianliankan → `線上雙人` rendered Google Sign-In card cleanly; returning via `返回單機` resumed solo board (Hint highlighted a pair and matched adjacent tiles: score `100`, `23` pairs left).
  - Gomoku → `線上雙人` tab rendered Google Sign-In card cleanly; switching back to `人機對弈` allowed placing a stone with immediate AI response.
  - Mobile (`390×844`) confirmed **zero horizontal overflow** (`x: 0 → 0`, width `<= viewport`) on Lobby, Lianliankan `線上雙人`, and Gomoku `線上雙人`.
  - **Note on Interactive Google Sign-In**: The remote sandbox cannot complete interactive Google Sign-In popups; test live Google Sign-In and 2-player rooms in a regular browser tab or on the deployed Vercel URL.

---

## Deployment Metadata

- **GitHub Repository**: https://github.com/raytong82/classic-game-hub
- **Firebase Spark Project**: `classic-game-hub-7fa8f` (`billingEnabled: false`, Firestore `(default)` in `asia-east2`, [Firebase Console](https://console.firebase.google.com/project/classic-game-hub-7fa8f/overview?utm_source=antigravity))
- **Active Firestore Ruleset**: `70ea7131-55fd-4a1e-95d3-e7b993cf97e6` (R3 audit: `4/5`)
- **Vercel Team / Org ID**: `team_hKPV9aEpAmj6TKXDz9sng5ji` (`raytong82-2221`)
- **Vercel Project ID**: `prj_xLCiK5tooDyMetXE8dOJ6rHuy9Cs` (`classic-game-hub`)
- **Production URL**: `https://classic-game-hub.vercel.app` (already added to Firebase Auth authorized domains; configure GitHub Secrets below if deploying via `deploy-vercel.yml`)

### GitHub Actions Secrets Required for `deploy-vercel.yml`
1. `VERCEL_TOKEN` — Create in Vercel Account Settings → Tokens
2. `VERCEL_ORG_ID` — `team_hKPV9aEpAmj6TKXDz9sng5ji`
3. `VERCEL_PROJECT_ID` — `prj_xLCiK5tooDyMetXE8dOJ6rHuy9Cs`

---

## Roadmap / Next Steps
- [ ] Optional: Verify end-to-end 2-account Google Sign-In rooms on the deployed Vercel URL (`https://classic-game-hub.vercel.app`); add any custom domain to Firebase Auth authorized domains.
- [ ] Optional hardening (from R3 Minor findings): track `bombsUsed <= 1` and `lastRejectedClaimBy` in Lianliankan rules/services, tighten `maxCombo` coupling, and move Lianliankan adjudication/seed generation to a backend (Cloud Functions or Cloudflare Durable Objects) before broad public ranked launch.
- [ ] Add **黑白棋 (Othello) 線上雙人對弈** reusing `src/platform/online/`.
- [ ] Add **經典俄羅斯方塊 (Falling Blocks)** module.
- [ ] Optional: add deterministic seed / daily challenge mode to Lianliankan & Sudoku.
