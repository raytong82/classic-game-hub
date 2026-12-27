# Progress Tracker / 進度追蹤

## Current Release: `v0.5.0`

**Last Updated**: 2026-12-27

### Completed Milestones (`v0.5.0` — Wave 1 2P Expansion & Security Hardening)
- [x] **Wave 1 2-Player Modes** (reusing zero-billing Firebase Spark project `classic-game-hub-7fa8f`, `billingEnabled: false`):
  - **黑白棋 (Othello) Online 2P** (`src/platform/online/othelloService.ts`, `src/games/othello/online/OthelloOnlineView.tsx`): `8×8` turn-based rooms with auto-pass, draw offer/decline/accept, resign, `lastMoveBy` live move-log replay verification, `+20/-19` single-move flip bounds, and `pending_outcome` verification.
  - **記憶翻翻樂 (Memory Flip) Local 2P + Online 2P** (`src/platform/online/memoryService.ts`, `src/games/memory/online/MemoryOnlineView.tsx`, `MemoryGame.tsx`): Match = bonus turn across `3×4`/`4×4`/`4×6` reusing the 60 flat SVG icons, 0-read full `matchedMask` owner-pair + score invariant check, and `/turns` replay verification.
  - **掃雷搶旗 (Minesweeper Flags) Local 2P + Online 2P** (`src/games/minesweeper/engine/mineFlags.ts` + tests, `src/platform/online/mineFlagsService.ts`, `src/games/minesweeper/online/MineFlagsOnlineView.tsx`, `MinesweeperGame.tsx`): MSN-style duel (`compact` `10×10` 19 mines first to 10 / `classic` `16×16` 51 mines first to 26), hit mine = +1 & bonus turn, 0-read `revealedMask` cell + score check, and safe-move replay verification.
  - Updated `src/platform/registry.ts` so all 5 online-enabled games display the `線上雙人` / `Online 2P` tag.
- [x] **Unified Security Hardening & Deterministic LLK Replay (`firestore.rules` + `firebase-blueprint.json`)**:
  - **Unified terminal disputes (`void`/`disputed`)**: Rejecting invalid outcomes or disputing active tampering transitions **all 5 games** (including Gomoku) to terminal `completed` / `winner: 'void'` (or `winnerId: 'void'`) / `endReason: 'disputed'`, eliminating post-rejection deadlocks and win-erasure loops.
  - **Lianliankan full deterministic replay (`src/games/lianliankan/engine/onlineReplay.ts` + 7 unit tests)**: Seeded `deriveLlkShuffleRng` for manual shuffles, deadlock auto-shuffles, and incoming shuffle attacks (deferred cleanly during clear animation); required `shufflesBefore` (`0..12`) and `bombsUsed` (`0..1`); 10s server-clock combo continuity ceiling (clamped locally at 9s); shuffle attack timestamp ordering (`excess_shuffles_timing`); and two-party `pending_outcome` replay verification for **both** `'cleared'` and `'timeout'` claims (with 15s grace void if abandoned).
  - **Async race & hygiene fixes**: Added `liveVerifyPending` guards, primitive effect deps, and stale-read retries in `OthelloOnlineView` and `MineFlagsOnlineView`; active game-over check in Othello live replay; strict top-down helper ordering and paired sentinel coords across all 5 room schemas; CSPRNG `crypto.getRandomValues` default in `generateRoomCode`; removed email fields from `handleFirestoreError` console logs.
  - **Audited Firestore Security Rules (`v0.5.0`)**: Four independent read-only audits (`firebase-rules-auditor`): R1 (`3/5`) → R2 (`3/5`) → R3 (`3/5`) → **R4 (`4/5`, 0 Critical / 0 Major / 0 Moderate, Minor only)**.
  - Released to `cloud.firestore/(default)` on `classic-game-hub-7fa8f` and verified active ruleset: `projects/classic-game-hub-7fa8f/rulesets/b27a7f07-ce67-42c8-8a71-4130cfdc0b92` (`2026-12-27T05:31:10.384990Z`).
  - **Spark Client-Direct Prototype Disclosure**: Seed-based `llkRooms`, `memoryRooms`, and `mineFlagsRooms` expose `seed` to participants for local reconstruction and replay verification; strictly for casual friend play only. Migrate adjudication and hidden-board state to a backend (Cloud Functions / Admin SDK) before broad public or ranked launch.

### Prior Release (`v0.4.0`)
- [x] Bound `.firebaserc` to unbilled Spark project `classic-game-hub-7fa8f` (`billingEnabled: false`), enabled Firestore Native `(default)` in `asia-east2`, Web App `1:393117603283:web:738d4ca4308fe176d9cb26`, Google Sign-In, `firebase@^11` lazy isolation.
- [x] Launched `src/platform/online/` (`roomCode.ts`, `firebaseClient.ts`, `OnlineAuthCard.tsx`, `gomokuService.ts`, `llkService.ts`), Lianliankan Mode A Online 2P, and Gomoku Online 2P (R3 rules audit `4/5`, prior ruleset `70ea7131-55fd-4a1e-95d3-e7b993cf97e6`).

### Prior Release (`v0.3.0`)
- [x] Added 5 classic offline games (`othello`, `solitaire`, `freecell`, `spider`, `hearts`), shared card deck (`src/platform/cards/`), Gem Swap FX overhaul (`炫彩特效 / 精簡特效`), `createSeededRng`, `navigateFallbackDenylist: [/^\/__/]`, and `微軟經典` lobby filter (12 playable games total).

### Prior Release (`v0.2.0`)
- [x] Full Offline PWA (`vite-plugin-pwa` + Workbox), branded PNG icons, header `可離線` / `離線模式` badges, `安裝 App` prompt.
- [x] Added 6 classic offline games (`gomoku`, `memory`, `minesweeper`, `game2048`, `gemswap`, `sudoku`) + `docs/MULTIPLAYER_FEASIBILITY.md`.

### Prior Release (`v0.1.0`)
- [x] Project scaffold, React 19 + Vite 6 + Tailwind CSS 3 + TypeScript 5.8 + Vitest.
- [x] QQ-style Lianliankan engine (`<= 2`-turn outer wrap pathfinder, deadlock-free shuffle, 7 QQ shift rules) + 3 × 20 = 60 flat SVG icons.
- [x] GitHub repo created (`raytong82/classic-game-hub`), CI/CD workflows (`ci.yml`, `deploy-vercel.yml`), Vercel project created.

### Verification & QA Status (`v0.5.0`)
- [x] **Unit & Component Tests (`npm test`)**: **20 test files, 74/74 tests passed** (including 4 `mineFlags.test.ts` and 7 `onlineReplay.test.ts` tests).
- [x] **Type-check, Build & SW Precache (`npm run build`)**: Passed cleanly (`tsc -b && vite build`); `dist/sw.js` precaches all **48** built assets (`1295.93 KiB`) including all 12 games + 5 `*OnlineView-*.js` chunks + `OnlineAuthCard-Bk0Xy7zv.js` (`denylist:[/^\/__/]` confirmed). Verified `dist/assets/index-*.js` (`306.80 kB` / `93.16 kB` gzip) contains **zero Firebase code** (Firebase SDK isolated in lazy `OnlineAuthCard-*.js` `472.08 kB` / `113.58 kB` gzip).
- [x] **Firestore Security Rules Release**: Independently audited **4/5** (R4), released and verified active on `classic-game-hub-7fa8f` (`(default)`), ruleset `b27a7f07-ce67-42c8-8a71-4130cfdc0b92`.
- [x] **Live Browser QA (`vite preview` @ `http://127.0.0.1:4173`, `1280×800` & `390×844`)**:
  - **0 console errors and 0 page errors** across every visited view and interaction.
  - Desktop Lobby rendered all **12** playable games, **`線上雙人`** tags on all **5** online-enabled games (`lianliankan`, `gomoku`, `othello`, `memory`, `minesweeper`), and **`可離線`** badge.
  - Othello → `線上雙人` rendered Google Sign-In card cleanly; returning to AI mode allowed valid move `(3, 4)` with immediate AI response.
  - Memory Flip → `本機雙人` flipped cards and switched turns cleanly (`P1` → `P2`); `線上雙人` rendered Google Sign-In card cleanly.
  - Minesweeper → `雙人搶旗 (本機)` tested both `10×10` (mine hit +1 & bonus turn, safe switch) and `16×16` (safe flood-fill & turn switch); `雙人搶旗 (線上)` rendered Google Sign-In card cleanly.
  - Mobile (`390×844`) confirmed **0px horizontal root overflow** across Lobby, Othello AI, Memory Flip `本機雙人`, and Minesweeper `雙人搶旗` `10×10` & `16×16` (`16×16` scrolls cleanly inside `overflow-x-auto`).
  - **Note on Interactive Google Sign-In**: The remote sandbox cannot complete interactive Google Sign-In popups; test live Google Sign-In and 2-player rooms in a regular browser tab or on the deployed Vercel URL.

---

## Deployment Metadata

- **GitHub Repository**: https://github.com/raytong82/classic-game-hub
- **Firebase Spark Project**: `classic-game-hub-7fa8f` (`billingEnabled: false`, Firestore `(default)` in `asia-east2`, [Firebase Console](https://console.firebase.google.com/project/classic-game-hub-7fa8f/overview?utm_source=antigravity))
- **Active Firestore Ruleset**: `b27a7f07-ce67-42c8-8a71-4130cfdc0b92` (`v0.5.0` R4 audit: `4/5`)
- **Vercel Team / Org ID**: `team_hKPV9aEpAmj6TKXDz9sng5ji` (`raytong82-2221`)
- **Vercel Project ID**: `prj_xLCiK5tooDyMetXE8dOJ6rHuy9Cs` (`classic-game-hub`)
- **Production URL**: `https://classic-game-hub.vercel.app` (already added to Firebase Auth authorized domains; configure GitHub Secrets below if deploying via `deploy-vercel.yml`)

### GitHub Actions Secrets Required for `deploy-vercel.yml`
1. `VERCEL_TOKEN` — Create in Vercel Account Settings → Tokens
2. `VERCEL_ORG_ID` — `team_hKPV9aEpAmj6TKXDz9sng5ji`
3. `VERCEL_PROJECT_ID` — `prj_xLCiK5tooDyMetXE8dOJ6rHuy9Cs`

---

## Roadmap / Next Steps
- [ ] Optional: Verify end-to-end 2-account Google Sign-In rooms on `https://classic-game-hub.vercel.app`; add any custom domain to Firebase Auth authorized domains.
- [ ] Optional hardening (from R4 Minor findings): add `fetchLlkPlayers(roomCode)` inside `verifyPendingOutcome` to eliminate snapshot skew on timeout checks, add 10s combo-window check on LLK `viaBomb` clears, require `typeof createdAtMs === 'number'` when attack times are passed to `replayLlkClears`, and enforce `pending_outcome` at Gomoku `moveCount == 225`.
- [ ] Wave 2 Online 2P candidates: **空當接龍／數獨競速** 與 **寶石對對碰雙人對戰**.
- [ ] Migrate hidden-board `seed` state and authoritative adjudication to a trusted backend (Cloud Functions / Cloudflare Durable Objects) before broad public or ranked competitive launch.
- [ ] Add **經典俄羅斯方塊 (Falling Blocks)** module.
- [ ] Optional: add deterministic seed / daily challenge mode to Lianliankan & Sudoku.
