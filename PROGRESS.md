# Progress Tracker / 進度追蹤

## Current Release: `v0.5.1`

**Last Updated**: 2026-12-27

### Completed Milestones (`v0.5.1` — R4 Security Follow-Ups & 2P Usable-Tool Visual Effects)
- [x] **R4 Security & Reliability Follow-Ups**:
  - `src/platform/online/llkService.ts`: exported `fetchLlkPlayers(roomCode)` so `verifyPendingOutcome` and `handleClaimTimeout` in `LianliankanOnlineView.tsx` read authoritative server player docs alongside `/clears` and `/attacks`, eliminating React `onSnapshot` skew; added pending-timestamp retries, fail-closed attack timestamps (`Number.POSITIVE_INFINITY`), exact clear-count mismatch retries (`!==`), and `busy` double-click guard on timeout settlement.
  - `firestore.rules` (`validLlkClearProgressDelta`): added 10-second server-clock combo continuity ceiling (`next.combo == 0 || request.time.toMillis() <= prev.lastClearAt.toMillis() + 10000`) on `viaBomb == true` clears; matched in `LianliankanOnlineView.tsx` (`serverComboStale` tightened from `9000ms` to `8000ms` for 2s RTT headroom + local combo reset when bomb sends `0`).
  - `src/games/lianliankan/engine/onlineReplay.ts` & `onlineReplay.test.ts`: require finite numeric `c.createdAtMs` whenever `receivedShuffleAttackTimesMs` is supplied (`reason: 'missing_timestamp'`).
  - `firestore.rules` (`validGomokuMove`): require `next.moveCount < 225` when remaining `status == 'active'`, forcing `pending_outcome` on move 225.
  - **Audited Firestore Security Rules (`v0.5.1`)**: Independent read-only Round 5 audit (`firebase-rules-auditor`) scored **`4/5`** (0 Critical / 0 Major / 0 Moderate, zero regressions, Minor only). Released and verified active on `classic-game-hub-7fa8f` (`(default)`): `projects/classic-game-hub-7fa8f/rulesets/72e90dda-adc0-4e39-9de8-04598ad817f0` (`2026-12-27T09:55:12.533997Z`).
- [x] **Visual Effects for Usable Tools in 2P VS Games**:
  - `src/index.css`: added GPU-friendly ready glow pulses (`tool-ready-amber`, `sky`, `rose`, `cyan`, `violet`), diagonal sheen sweep (`tool-ready-sheen-layer`), and unlock pop (`animate-tool-unlock`) with `@media (prefers-reduced-motion: reduce)` static glow fallbacks.
  - `src/games/lianliankan/components/LlkDisruptToolbar.tsx` (new, zero Firebase imports): 3 animated charge pips (`0/3`–`2/3`), `⚡ 可發動 ×N` / `READY ×N` live pill, glowing Freeze/Shuffle buttons (`data-tool-ready`, sheen sweep, pulsing green dot, `×N` badge, `animate-tool-unlock` burst), `冷卻中… / Cooldown…` feedback, and `上限 10/10` / `Max 10/10` capped display.
  - `src/games/lianliankan/components/PowerUpDock.tsx`: ready glow, sheen sweep, pulsing status dot, muted disabled/empty contrast, and `versusMode={true}` prop in `LianliankanOnlineView.tsx` (extra ring accent, `可用 / READY` badge, hides `<kbd>` caps, shows 2P disrupt-charge guidance).
  - Consistent ready visual cues across `GomokuGame.tsx` & `OthelloGame.tsx` (Local 2P `Hint`/`Undo`), `OthelloOnlineView.tsx` (actionable `Pass / 讓手`), and `GomokuOnlineView.tsx` & `OthelloOnlineView.tsx` (`Offer Draw` + pulsing Draw Offer banner & `Accept` CTA).
  - Added `src/games/lianliankan/components/VersusTools.test.tsx` (5 component tests covering ready, depleted, frozen, cooldown, maxed, and unlock animation states).

### Prior Release (`v0.5.0` — Wave 1 2P Expansion & Security Hardening)
- [x] **Wave 1 2-Player Modes** (reusing zero-billing Firebase Spark project `classic-game-hub-7fa8f`, `billingEnabled: false`):
  - **黑白棋 (Othello) Online 2P** (`src/platform/online/othelloService.ts`, `src/games/othello/online/OthelloOnlineView.tsx`): `8×8` turn-based rooms with auto-pass, draw offer/decline/accept, resign, `lastMoveBy` live move-log replay verification, `+20/-19` single-move flip bounds, and `pending_outcome` verification.
  - **記憶翻翻樂 (Memory Flip) Local 2P + Online 2P** (`src/platform/online/memoryService.ts`, `src/games/memory/online/MemoryOnlineView.tsx`, `MemoryGame.tsx`): Match = bonus turn across `3×4`/`4×4`/`4×6` reusing the 60 flat SVG icons, 0-read full `matchedMask` owner-pair + score invariant check, and `/turns` replay verification.
  - **掃雷搶旗 (Minesweeper Flags) Local 2P + Online 2P** (`src/games/minesweeper/engine/mineFlags.ts` + tests, `src/platform/online/mineFlagsService.ts`, `src/games/minesweeper/online/MineFlagsOnlineView.tsx`, `MinesweeperGame.tsx`): MSN-style duel (`compact` `10×10` 19 mines first to 10 / `classic` `16×16` 51 mines first to 26), hit mine = +1 & bonus turn, 0-read `revealedMask` cell + score check, and safe-move replay verification.
  - Updated `src/platform/registry.ts` so all 5 online-enabled games display the `線上雙人` / `Online 2P` tag.
- [x] **Unified Security Hardening & Deterministic LLK Replay (`firestore.rules` + `firebase-blueprint.json`)**:
  - Unified terminal disputes (`completed` / `void` / `disputed`) across all 5 games, `onlineReplay.ts` (7 initial tests), `liveVerifyPending` guards, CSPRNG `generateRoomCode`, email removal from console logs.
  - Prior R1→R4 audits (`3/5` → `3/5` → `3/5` → `4/5`), prior ruleset `b27a7f07-ce67-42c8-8a71-4130cfdc0b92`.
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

### Verification & QA Status (`v0.5.1`)
- [x] **Unit & Component Tests (`npm test`)**: **21 test files, 80/80 tests passed** (including 8 `onlineReplay.test.ts` and 5 `VersusTools.test.tsx` tests).
- [x] **Type-check, Build & SW Precache (`npm run build`)**: Passed cleanly (`tsc -b && vite build` in `8.47s`); `dist/sw.js` precaches all **48** built assets (`1314.33 KiB`) including all 12 games + 5 `*OnlineView-*.js` chunks + `OnlineAuthCard-Cdsxu1oh.js` (`denylist:[/^\/__/]` confirmed). Verified `dist/assets/index-DCG815iE.js` (`306.80 kB` / `93.17 kB` gzip) contains **zero Firebase code** (Firebase SDK isolated in lazy `OnlineAuthCard-Cdsxu1oh.js` `472.08 kB` / `113.58 kB` gzip).
- [x] **Firestore Security Rules Release**: Independently audited **4/5** (R5), released and verified active on `classic-game-hub-7fa8f` (`(default)`), ruleset `72e90dda-adc0-4e39-9de8-04598ad817f0`.
- [x] **Live Browser QA (`vite preview` @ `http://127.0.0.1:4173`, `1280×800` & `390×844`)**:
  - **0 console errors and 0 page errors** across all visited views and interactions; **0 visual defects / clipped badges**.
  - Lianliankan `PowerUpDock` confirmed `data-tool-ready="true"`, glow classes (`tool-ready-amber/sky/rose`), sheen layer, and pulsing emerald dot with zero overlap against count (`∞`, `5`, `3`) or shortcut (`H`, `S`, `B`) caps; Hint highlighted a valid pair; Bomb decremented `3 → 2`; Online 2P overlay opened Google Sign-In card cleanly.
  - Gomoku Local 2P & Othello Local 2P confirmed `Hint` ready (`data-tool-ready="true"`) and `Undo` muted (`disabled`, `data-tool-ready="false"`) before first move, then `Undo` switched to enabled with `tool-ready-sky` glow & pulsing dot after first move.
  - Mobile (`390×844`) confirmed **0px horizontal root overflow** across Lianliankan, Gomoku Local 2P, and Othello Local 2P (`wheel(300, 0)` stayed at `x=0`).
  - **Note on Interactive Google Sign-In**: The remote sandbox cannot complete interactive Google Sign-In popups; test live Google Sign-In and 2-player rooms (including `LlkDisruptToolbar` unlock/send animations) in a regular browser tab or on the deployed Vercel URL.

---

## Deployment Metadata

- **GitHub Repository**: https://github.com/raytong82/classic-game-hub
- **Firebase Spark Project**: `classic-game-hub-7fa8f` (`billingEnabled: false`, Firestore `(default)` in `asia-east2`, [Firebase Console](https://console.firebase.google.com/project/classic-game-hub-7fa8f/overview?utm_source=antigravity))
- **Active Firestore Ruleset**: `72e90dda-adc0-4e39-9de8-04598ad817f0` (`v0.5.1` R5 audit: `4/5`)
- **Vercel Team / Org ID**: `team_hKPV9aEpAmj6TKXDz9sng5ji` (`raytong82-2221`)
- **Vercel Project ID**: `prj_xLCiK5tooDyMetXE8dOJ6rHuy9Cs` (`classic-game-hub`)
- **Production URL**: `https://classic-game-hub.vercel.app` (already added to Firebase Auth authorized domains; configure GitHub Secrets below if deploying via `deploy-vercel.yml`)

### GitHub Actions Secrets Required for `deploy-vercel.yml`
1. `VERCEL_TOKEN` — Create in Vercel Account Settings → Tokens
2. `VERCEL_ORG_ID` — `team_hKPV9aEpAmj6TKXDz9sng5ji`
3. `VERCEL_PROJECT_ID` — `prj_xLCiK5tooDyMetXE8dOJ6rHuy9Cs`

---

## Roadmap / Next Steps
- [ ] Optional: Verify end-to-end 2-account Google Sign-In rooms (and live `LlkDisruptToolbar` charge unlock / attack glow / cooldown) on `https://classic-game-hub.vercel.app`.
- [ ] Optional hardening (from R5 Minor findings): enforce `next.moveCount < 60 && next.blackCount + next.whiteCount < 64` in `validOthelloMove` / `validOthelloPass`, require `pairsLeft > 0` before post-clear LLK attacks, track `lastClearSentMsRef` + downgrade combo on stale `permission-denied` retry, and surface `verifyFailed` instead of rejecting when `hasPendingServerTs` persists on attempt 1.
- [ ] Wave 2 Online 2P candidates: **空當接龍／數獨競速** 與 **寶石對對碰雙人對戰**.
- [ ] Migrate hidden-board `seed` state and authoritative adjudication to a trusted backend (Cloud Functions / Cloudflare Durable Objects) before broad public or ranked competitive launch.
- [ ] Add **經典俄羅斯方塊 (Falling Blocks)** module.
- [ ] Optional: add deterministic seed / daily challenge mode to Lianliankan & Sudoku.
