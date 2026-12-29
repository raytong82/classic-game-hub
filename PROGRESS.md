# Progress Tracker / 進度追蹤

## Current Release: `v0.7.0`

**Last Updated**: 2026-12-29

### Completed Milestones (`v0.7.0` — Zero-Movement FX, Distinct LLK Icons, Mobile Zero-Scroll & 7 New Classics)
- [x] **Global Zero-Movement FX & `100dvh` Zero-Scroll Shell**:
  - Updated `src/index.css`, `src/App.tsx`, `src/components/AppHeader.tsx`, `src/components/GameHubView.tsx`, `src/platform/layout/useContainerSize.ts` (exposing `{ ref, width, height, size }`), `src/platform/layout/LandscapeHintBar.tsx`, and `src/platform/cards/PlayingCard.tsx`.
  - Removed all layout-shifting FX classes (`hover:-translate-y`, `active:translate-y`, `scale-105/110`, `scale-[1.`, `animate-ping`, `animate-bounce`, `border-b-4`) across all 26 games, online views, and shared modals; replaced with glow, border tint, brightness, and opacity cues.
  - Added dismissible `LandscapeHintBar` for wide games (`spider`, `freecell`, `backgammon`, `lianliankan-hard`, `minesweeper-16`, `mahjong`) in narrow portrait viewports.
- [x] **Lianliankan 60-Icon High-Contrast Redesign**:
  - Redesigned `packClassic.tsx`, `packAnimals.tsx`, `packSymbols.tsx`, `types.ts`, and `cornerMark.tsx` (zero `<defs>`). Clearly differentiated previously similar pairs (e.g. sliced citrus wheel vs bitten red apple, cat vs fox, crab vs ladybug) with colored `frameAccent` frames and geometric corner marks (`dot` / `diamond` / `tri` / `bar`). Also rendered `TileCornerMark` in `MemoryGame` and `MemoryOnlineView`.
- [x] **7 New Playable Classic Games (19 → 26 Games, 13 → 17 Online 2P, 10 → 12 MSN, 5 → 6 Windows)**:
  - **經典俄羅斯方塊 (Tetris)** (`arcade`, `twoPlayer`): 7-bag RNG, Hold, Ghost, touch bar, Online 2P 120s Seeded Race (`raceRooms`, casual friend play).
  - **點格棋 (Dots and Boxes)** (`board`, `msnClassic`, `twoPlayer`): `4×4` / `5×5`, chain capture, 3 AI levels, Local 2P, Online 2P (`boardRooms`, draw offers on `4×4`).
  - **暗棋／象棋翻翻棋 (Banqi / Half-Board)** (`board`, `twoPlayer`): Adaptive `4×8`/`8×4`, cannon jumps, soldier-beats-general, 50-quiet-turn draw, AI, Local 2P, Online 2P (`boardRooms`, casual friend play).
  - **麻將接龍 (Mahjong Solitaire)** (`puzzle`, `windowsClassic`): 42 crisp flat SVG faces (zero `<defs>`), `turtle`/`pyramid`/`fortress` layouts guaranteed solvable by reverse construction, Hint/Shuffle, `LandscapeHintBar`.
  - **鋤大 D／大老二 (Big Two)** (`card`): 4-player (1 + 3 AI), `3♦` leads, 1/2/3/5-card combos, single-row zero-scroll fanned hand, Rank/Suit sort, Hint.
  - **泡泡龍 (Bubble Shooter)** (`arcade`, `msnClassic`): Wall-bounce raycast aim, Swap/Next, color-blind inner icons, floating cluster drops, zero-scroll touch controls.
  - **珠璣妙算／猜密碼 (Mastermind)** (`puzzle`, `twoPlayer`): 3 difficulties, distinct geometric symbols, Local 2P secret setup, Online 2P 120s Seeded Race (`raceRooms`, casual friend play).
  - Replaced `upcoming-tetris` with `upcoming-chess-xiangqi` in `UPCOMING_GAMES`.
- [x] **Strict `tsc -b` Fixes & Race Sync Hardening**:
  - Fixed 1-indexed `moveIndex` (`1..300`) in Tetris & Mastermind replay/sync, fixed inverted `playMatch(combo, muted)` args across all 7 new games, replaced nonexistent `Backspace` icon with `Delete`, added 7 IDs to `GameId`, fixed `bestTimeSeconds` in `mahjong/storage/records.ts`, moved Tetris lock side-effects out of React `setState` updaters via `stateRef`, serialized `lastSentAtRef`/`lastLockSentAtRef` inside `finally` after `await syncRaceMove`, and added 1500ms timeout-claim retries + 20s stall-void buttons in `BanqiOnlineView` / `DotsBoxesOnlineView`.
- [x] **Firestore Security Rules & Blueprint (`v0.7.0` R8→R9)**:
  - Extended `boardRooms` (`dotsboxes` `4x4`/`5x5`, `banqi`) and `raceRooms` (`tetris`, `mastermind`).
  - R8 audit (`3/5`) findings all fixed: `isValidBoardStateFormat` per-game regexes + `trim()` on `boardState`/`stateAfter`, `dotsboxes` `5x5` min turns (`36`), 20s `pending_outcome` stall-void across all 5 turn-based collections, `isValidBsShot` (`hit == true || sunkShip == ''`), tightened Battleship reveal `{fleet,salt}` regex, `validRaceScoreDelta` per-game caps (`mastermind <= 3000`, `tetris <= 12000`, `hexic/gemswap <= 25000`), `llkRooms` `iconId.trim()`, and `firebase-blueprint.json` parity (`minLength: 1` on `LlkClear.iconId` and `BoardRoom.boardState`).
  - **Independent R9 audit (`firebase-rules-auditor`) PASSED with `4/5`** (0 Critical / 0 Major / 0 Moderate, 5 Minor documented).
  - Released live to `classic-game-hub-7fa8f` (`(default)`): **`projects/classic-game-hub-7fa8f/rulesets/8f447629-1799-49c9-94a4-8d246255c309`** (`2026-12-29T06:10:51.577001Z`, `157,759` bytes).
  - **Spark Prototype Disclosure**: Seed-based `llkRooms`, `memoryRooms`, `mineFlagsRooms`, Backgammon, Banqi, Hexic, Gem Swap, Tetris, and Mastermind expose `seed` to participants for local reconstruction and replay verification; strictly for casual friend play only.

### Prior Releases
- **`v0.6.0`**: MSN Classic games (+7 games: Checkers, Connect 4, TTT Classic/Infinity, Gobblet, Backgammon, Battleship SHA-256, Hexic) + Gem Swap 2P + Lobby `MSN 經典` & `2P Only` toggle. R7 audit `4/5`, prior ruleset `87dff8de-f508-407a-b1b1-0a6f1458fb35`.
- **`v0.5.1`**: R4 security follow-ups + 2P usable-tool visual effects (`LlkDisruptToolbar`, `PowerUpDock` `versusMode`). R5 audit `4/5`, prior ruleset `72e90dda-adc0-4e39-9de8-04598ad817f0`.
- **`v0.5.0`**: Wave 1 2P (`othello` Online, `memory` Local/Online, `minesweeper` Flags Local/Online) + unified `void`/`disputed` + `onlineReplay.ts`. R4 audit `4/5`, prior ruleset `b27a7f07-ce67-42c8-8a71-4130cfdc0b92`.
- **`v0.4.0`**: Bound Spark project `classic-game-hub-7fa8f`, launched Lianliankan Mode A + Gomoku Online 2P (R3 audit `4/5`, prior ruleset `70ea7131-55fd-4a1e-95d3-e7b993cf97e6`).
- **`v0.3.0`**: Added 5 offline classics (`othello`, `solitaire`, `freecell`, `spider`, `hearts`), shared card deck, Gem Swap FX overhaul, `createSeededRng`, `微軟經典` filter.
- **`v0.2.0`**: Full Offline PWA + 6 offline classics + `docs/MULTIPLAYER_FEASIBILITY.md`.
- **`v0.1.0`**: Scaffold + QQ Lianliankan + GitHub/Vercel CI/CD.

### Verification & QA Status (`v0.7.0`)
- [x] **Unit & Component Tests (`npm test`)**: **36 test files, 121/121 tests passed** (covering all 26 games, `GameHubView.test.tsx`, `VersusTools.test.tsx`, `onlineReplay.test.ts`, `iconPacks.test.ts`, and `registry.test.ts`).
- [x] **Type-check, Build, Static Scans & SW Precache (`npm run build`)**: Passed cleanly (`tsc -b && vite build` in `10.32s`); `dist/sw.js` precaches **88 entries (`1770.44 KiB`)** including all 26 `*Game` chunks, all 17 `*OnlineView` chunks, and `OnlineAuthCard` (`denylist:[/^\/__/]` verified). Confirmed **`MAIN_BUNDLE_CLEAN`**, **`FX_LAYOUT_CLEAN`**, and **`SVG_DEFS_CLEAN`**.
- [x] **Live Browser QA (`vite preview` @ `http://127.0.0.1:4173`, `1280×800`, `390×844`, `375×667`)**:
  - **0 console errors and 0 uncaught page errors** across all 38 steps.
  - Lobby filter counts confirmed: All = **26**, `MSN 經典` = **12**, `微軟經典` = **6**, `2P Only` = **17**, `MSN 經典 + 2P` = **10**, `微軟經典 + 2P` = **1**.
  - **Zero-Movement FX verified**: Lianliankan tile `(1,1)` and GemSwap tile `(3,3)` measured **`Δx = 0, Δy = 0, Δw = 0, Δh = 0`** across hover, click, hint, and valid swap/cascade. Citrus slice vs bitten red Apple visually confirmed distinct with colored frames and geometric corner marks.
  - **Zero-Scroll verified (18/18 routes × 3 viewports)**: Every card game (`solitaire`, `freecell`, `spider`, `hearts`, `bigtwo`), board/puzzle/arcade game, and all 7 new games passed `scrollHeight <= innerHeight + 2` and `scrollWidth <= innerWidth + 2` at `1280×800`, `390×844`, and `375×667` (`bigtwo` 13-card hand and `spider` 10-column layout unclipped).
  - **`LandscapeHintBar` verified**: Visible and cleanly dismissible on `/games/spider` and `/games/mahjong` in `375×667` portrait.
  - **Lazy Online 2P Auth Prompt verified**: Opened cleanly on `/games/tetris` and `/games/dotsboxes`.

---

## Deployment Metadata

- **GitHub Repository**: https://github.com/raytong82/classic-game-hub
- **Firebase Spark Project**: `classic-game-hub-7fa8f` (`billingEnabled: false`, Firestore `(default)` in `asia-east2`, [Firebase Console](https://console.firebase.google.com/project/classic-game-hub-7fa8f/overview?utm_source=antigravity))
- **Active Firestore Ruleset**: `8f447629-1799-49c9-94a4-8d246255c309` (`v0.7.0` R9 audit: `4/5`)
- **Vercel Team / Org ID**: `team_hKPV9aEpAmj6TKXDz9sng5ji` (`raytong82-2221`)
- **Vercel Project ID**: `prj_xLCiK5tooDyMetXE8dOJ6rHuy9Cs` (`classic-game-hub`)
- **Production URL**: `https://classic-game-hub.vercel.app`

### GitHub Actions Secrets Required for `deploy-vercel.yml`
1. `VERCEL_TOKEN` — Create in Vercel Account Settings → Tokens
2. `VERCEL_ORG_ID` — `team_hKPV9aEpAmj6TKXDz9sng5ji`
3. `VERCEL_PROJECT_ID` — `prj_xLCiK5tooDyMetXE8dOJ6rHuy9Cs`

---

## Roadmap / Next Steps
- [ ] Verify end-to-end 2-account Google Sign-In rooms (Dots & Boxes chains, Banqi flips, Tetris/Mastermind 120s races, Battleship SHA-256 reveal) on `https://classic-game-hub.vercel.app`.
- [ ] Optional polish from R9 Minor findings: move `llkRooms` 180s check inside `status == 'playing'` branch so early `pending_outcome` stall-void works after 15s; bound `raceRooms` `maxCombo` step; tighten Battleship `fleet` ship-object regex; halt race sync queue on double-failure (instead of reusing `moveIndex`) and guard async tasks with `seededRoomRef` + `cancelled` flag + Mastermind ref-based submit lock.
- [ ] Planned games: **西洋棋／象棋 (Chess & Xiangqi)** and **空當接龍／數獨雙人競速 (Sudoku & FreeCell Races)**.
- [ ] Migrate hidden state and authoritative adjudication to a trusted backend (Cloud Functions / Cloudflare Durable Objects) before broad public or ranked launch.
