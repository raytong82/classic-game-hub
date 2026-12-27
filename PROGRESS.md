# Progress Tracker / 進度追蹤

## Current Release: `v0.6.0`

**Last Updated**: 2026-12-27

### Completed Milestones (`v0.6.0` — MSN Classic Games, Lobby 2P Toggle, Gem Swap 2P & Rules R7)
- [x] **Lobby Quick Filters & Shared PRNG (`src/platform/rng.ts`, `src/components/GameHubView.tsx`)**:
  - Added `msnClassic?: boolean` & `twoPlayer?: boolean` flags to `GameManifest` and updated bilingual `i18n.ts` copy for **19 playable games / 13 2P / 10 MSN Classic / 5 Windows Classic**.
  - Added `MSN 經典` (`MSN Classic`) category filter tab + independent **`只看雙人對戰` / `2P Only`** `role="switch"` toggle (`data-testid="lobby-2p-toggle"`) showing live matching 2P count, plus empty-state recovery CTA and `data-testid="game-card-*"` on all 19 cards (including featured Lianliankan).
  - Extracted shared deterministic Mulberry32 PRNG utilities (`createSeededRng`, `deriveStepRng`) into `src/platform/rng.ts` (`board.ts` re-exports).
- [x] **3 New Shared Online Room Services (`src/platform/online/`)**:
  - `boardRoomService.ts` (`boardRooms/{roomCode}` + `/moves/{turnIndex}` for Checkers, Connect 4, Tic Tac Toe, Gobblet, Backgammon with cross-game join guard).
  - `battleshipService.ts` (`battleshipRooms/{roomCode}` + `/shots/{turnIndex}` with transactional `runTransaction` simultaneous commit protection and SHA-256 commit-reveal lifecycle).
  - `raceRoomService.ts` (`raceRooms/{roomCode}` + `/players/{uid}` + `/moves/{uid}_{moveIndex}` for Hexic & Gem Swap 120s mirrored-seed score races).
- [x] **7 New Playable Games + 1 Major 2P Upgrade (12 → 19 Games, 5 → 13 Online 2P)**:
  - **西洋跳棋 (Checkers)**: Mandatory captures, multi-jump chains, king promotion, 40-quiet-turn draw, AI, Local 2P, Online 2P.
  - **四子棋 (Four in a Row)**: 7×6 gravity drop, Hint/Undo, AI, Local 2P, Online 2P.
  - **井字過三關／無限過三關 (Tic Tac Toe Classic & Infinity)**: Both Classic 3×3 and FIFO 3-piece Infinity (glowing expiring mark) across AI, Local 2P, and Online 2P.
  - **奇雞連連 (Gobblet Gobblers)**: Nesting stacking pieces, uncover-win priority enforcement, flat SVG `ChickenIcon`, AI, Local 2P, Online 2P.
  - **西洋雙陸棋 (Backgammon)**: 24-pt warm wood board, bar hits, doubles, bearing off, deterministic seeded dice replay across AI, Local 2P, and Online 2P.
  - **海戰棋 (Battleship)**: Interactive 10×10 placement (Rotate/Random/Clear), Hunt/Target AI, Local 2P privacy handoff, and Online 2P SHA-256 commit-reveal with `localStorage` secret recovery, non-winner confirm, 900ms shot-fetch retry, 20s reveal stall void, and 120s abandoned room void.
  - **蜂巢寶石 (Hexic)**: 7×7 odd-q hex grid, enumerated triad vertices, triangle & 6-ring star flower matches, Solo + Local 2P 15-turn duel + Online 2P 120s Seeded Race (`syncBusyRef`, 170ms cooldown, RNG rollback, 3s guest timeout fallback).
  - **寶石對對碰 2P 升級 (Gem Swap / Bejeweled 2P)**: Added deterministic `replayGemSwapMoves`, Local 2P 20-move shared-board duel, and Online 2P 120s Seeded Race alongside the existing FX overhaul.
  - Tagged existing `othello`, `minesweeper`, `solitaire` with `msnClassic: true`; tagged `lianliankan`, `gomoku`, `othello`, `memory`, `minesweeper`, `gemswap` with `twoPlayer: true`.
- [x] **Firestore Security Rules & Blueprint (`v0.6.0` R6→R7)**:
  - Folded in R5 minor parity fixes (`llkRooms` attack-only `pairsLeft > 0`/`finished == false`, `validOthelloMove`/`validOthelloPass` `< 60`/`< 64` guards) and added `isValidRoomCode(roomCode)` on all 8 room collections' `allow get`.
  - Added strict rules for `boardRooms`, `battleshipRooms`, and `raceRooms` + subcollections and updated `firebase-blueprint.json` in lockstep.
  - R6 audit (`2/5`) surfaced random-seat fairness (`validBoardJoin`), initial `boardState` pinning, race optimistic move desync, and Battleship reveal retry — all remediated immediately.
  - **Independent R7 audit (`firebase-rules-auditor`) PASSED with `4/5`** (0 Critical / 0 Major / 0 Moderate, 5 Minor documented).
  - Refactored `validBsReply` from 12 `let` bindings into helper functions (`<= 5` `let`s each) to satisfy Firestore's 10-`let` compiler limit with identical semantics (`154,475` bytes, `< 256 KB`).
  - Released and verified active on `classic-game-hub-7fa8f` (`(default)`): **`projects/classic-game-hub-7fa8f/rulesets/87dff8de-f508-407a-b1b1-0a6f1458fb35`** (`2026-12-27T10:49:44.846016Z`).
  - **Spark Prototype Disclosure**: Seed-based `llkRooms`, `memoryRooms`, `mineFlagsRooms`, `boardRooms` (Backgammon), and `raceRooms` (Hexic/Gem Swap) expose `seed` to participants for local reconstruction and replay verification; strictly for casual friend play only.

### Prior Releases
- **`v0.5.1`**: R4 security follow-ups (`fetchLlkPlayers`, 10s bomb combo ceiling, `missing_timestamp`, Gomoku move 225 guard) + 2P usable-tool visual effects (`LlkDisruptToolbar`, `PowerUpDock` `versusMode`, Gomoku/Othello cues). R5 audit `4/5`, prior ruleset `72e90dda-adc0-4e39-9de8-04598ad817f0`.
- **`v0.5.0`**: Wave 1 2P (`othello` Online, `memory` Local/Online, `minesweeper` Flags Local/Online) + unified `void`/`disputed` + `onlineReplay.ts`. R4 audit `4/5`, prior ruleset `b27a7f07-ce67-42c8-8a71-4130cfdc0b92`.
- **`v0.4.0`**: Bound Spark project `classic-game-hub-7fa8f`, launched Lianliankan Mode A + Gomoku Online 2P (R3 audit `4/5`, prior ruleset `70ea7131-55fd-4a1e-95d3-e7b993cf97e6`).
- **`v0.3.0`**: Added 5 offline classics (`othello`, `solitaire`, `freecell`, `spider`, `hearts`), shared card deck, Gem Swap FX overhaul, `createSeededRng`, `微軟經典` filter.
- **`v0.2.0`**: Full Offline PWA + 6 offline classics + `docs/MULTIPLAYER_FEASIBILITY.md`.
- **`v0.1.0`**: Scaffold + QQ Lianliankan + GitHub/Vercel CI/CD.

### Verification & QA Status (`v0.6.0`)
- [x] **Unit & Component Tests (`npm test`)**: **29 test files, 104/104 tests passed** (covering all 19 games, `GameHubView.test.tsx`, `VersusTools.test.tsx`, `onlineReplay.test.ts`, and `registry.test.ts`).
- [x] **Type-check, Build & SW Precache (`npm run build`)**: Passed cleanly (`tsc -b && vite build` in `8.56s`); `dist/sw.js` precaches **72 entries (`1573.09 KiB`)** including all 19 game chunks, all 13 `*OnlineView` chunks, and `OnlineAuthCard` (`denylist:[/^\/__/]` verified). Verified **`MAIN_BUNDLE_CLEAN`** (zero Firebase SDK code in `dist/assets/index-*.js`).
- [x] **Live Browser QA (`vite preview` @ `http://127.0.0.1:4173`, `1280×800` & `390×844`)**:
  - **0 console errors and 0 uncaught page errors** across all views.
  - Lobby filter counts confirmed: All = **19**, `MSN 經典` = **10**, `2P Only` = **13**, `MSN 經典 + 2P` = **9**, `微軟經典 + 2P` = **1**; `EN / 繁中` toggle updated labels cleanly.
  - Interactive moves verified in Checkers, Connect 4, Tic Tac Toe (Infinity expiring mark highlighted after 3 pieces), Gobblet (`奇雞連連`), Backgammon (24-pt wood board + dice), Battleship (start + fire + AI hit), Hexic (vertex select + rotate), and Gem Swap (`本機雙人` P1/P2 badges).
  - Lazy Online 2P Google Sign-In overlays loaded cleanly on Connect 4 and Battleship.
  - Mobile (`390×844`) confirmed **0px horizontal overflow** across Lobby, Backgammon, Battleship, Hexic, and Gobblet.
  - Post-QA copy/selector polish: added `data-testid="game-card-lianliankan"` to featured card and updated `OnlineAuthCard.tsx` copy from `12` to `19` offline games.
  - **Note on Interactive Google Sign-In**: Test live Google Sign-In and multi-device 2P rooms on `https://classic-game-hub.vercel.app` or a regular desktop/mobile browser tab.

---

## Deployment Metadata

- **GitHub Repository**: https://github.com/raytong82/classic-game-hub
- **Firebase Spark Project**: `classic-game-hub-7fa8f` (`billingEnabled: false`, Firestore `(default)` in `asia-east2`, [Firebase Console](https://console.firebase.google.com/project/classic-game-hub-7fa8f/overview?utm_source=antigravity))
- **Active Firestore Ruleset**: `87dff8de-f508-407a-b1b1-0a6f1458fb35` (`v0.6.0` R7 audit: `4/5`)
- **Vercel Team / Org ID**: `team_hKPV9aEpAmj6TKXDz9sng5ji` (`raytong82-2221`)
- **Vercel Project ID**: `prj_xLCiK5tooDyMetXE8dOJ6rHuy9Cs` (`classic-game-hub`)
- **Production URL**: `https://classic-game-hub.vercel.app`

### GitHub Actions Secrets Required for `deploy-vercel.yml`
1. `VERCEL_TOKEN` — Create in Vercel Account Settings → Tokens
2. `VERCEL_ORG_ID` — `team_hKPV9aEpAmj6TKXDz9sng5ji`
3. `VERCEL_PROJECT_ID` — `prj_xLCiK5tooDyMetXE8dOJ6rHuy9Cs`

---

## Roadmap / Next Steps
- [ ] Verify end-to-end 2-account Google Sign-In rooms (especially Battleship SHA-256 reveal, Hexic/Gem Swap 120s races, Backgammon seeded dice) on `https://classic-game-hub.vercel.app`.
- [ ] Optional hardening (from R7 Minor findings): validate numeric replay tokens with `/^\d+$/` (or `/^-?\d+$/` for Backgammon) + `payload.trim().size() >= 1`; gate `validBoardDrawAction` to checkers/connect4/tictactoe(classic); require `(data.hit == true || data.sunkShip == '')` in `isValidBsShot`; add 900ms move-count retry in `HexicOnlineView`/`GemSwapOnlineView` `verifyPending`; add 120s abandoned stall-void button in `BattleshipOnlineView` for `setup`/`active`.
- [ ] Wave 3 Online 2P candidates: **空當接龍／數獨同種子限時競速**.
- [ ] Add **經典俄羅斯方塊 (Falling Blocks)** module.
- [ ] Migrate hidden state and authoritative adjudication to a trusted backend (Cloud Functions / Cloudflare Durable Objects) before broad public or ranked launch.
