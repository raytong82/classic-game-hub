# Progress Tracker / 進度追蹤

## Current Release: `v0.8.0`

**Last Updated**: 2027-01-01

### Completed Milestones (`v0.8.0` — Lobby UX, QoL Polish, R9/R7 Sync Hardening, 2 New Races & 8 New Classics)
- [x] **Lobby & PWA UX Upgrades**:
  - Added `src/platform/lobbyPrefs.ts` (`localStorage` `cgh_v1_lobby_prefs`) + bilingual search bar, `★ 收藏 / Favorites` filter tab + per-card star toggles, Recently Played strip, and card `badgeText` rendering in `GameHubView.tsx`.
  - Added PWA `needRefresh` / `applyUpdate` flow in `src/platform/offline.ts` + header `"更新版本 / Update"` button in `AppHeader.tsx`; updated stale manifest/meta/auth-card counts to 34 games / 24 Online 2P.
- [x] **Existing Game QoL & Online Sync Hardening**:
  - Added Undo stack & AI-powered Hint highlights to `DotsBoxesGame.tsx` and `BanqiGame.tsx`.
  - Added keyboard controls (`ArrowLeft`/`Right`/`A`/`D` aim, `Space`/`Enter`/`ArrowUp` fire, `S`/`Shift` swap) to `BubbleShooterGame.tsx`.
  - Replaced horizontal-scroll `RecordsModal` table in Lianliankan with a responsive 3-column mobile card grid.
  - Hardened `TetrisOnlineView.tsx` & `MastermindOnlineView.tsx` with `syncHaltedRef` (halts sync queue on double-failure instead of reusing `moveIndex`), `seededRoomRef`/`remainingMsRef` guards, `cancelled` flag in `triggerClaim`, and `submitLockRef` in Mastermind.
- [x] **Solo → Online 2P Seeded Races (+2 Online 2P)**:
  - **經典數獨 (Sudoku)** & **空當接龍 (FreeCell)**: added lazy `SudokuOnlineView.tsx` and `FreeCellOnlineView.tsx` on `raceRooms` (120s identical-seed / identical Deal # races with deterministic move replay verification; `freecell` & `sudoku` now `twoPlayer: true`, Windows+2P = 2).
- [x] **8 New Playable Classic Games (26 → 34 Games, 17 → 24 Online 2P)**:
  - **西洋棋 (Chess)** (`board`, `twoPlayer`): Full rules (castling, en passant, promotion modal, checkmate/stalemate/50-move draw), 3-level AI, Undo/Hint, Local 2P, Online 2P (`boardRooms`).
  - **中國象棋 (Xiangqi)** (`board`, `twoPlayer`): `9×10` wooden board with Chu River / Han Border, horse leg blocking, elephant eye, flying general, cannon jump, 3-level AI, Undo/Hint, Local 2P, Online 2P (`boardRooms`).
  - **快艇骰子 (Yahtzee)** (`board`, `twoPlayer`): 5 dice, 3 rolls/turn, 13 categories (upper +35 bonus, Yahtzee +50), Solo, AI, Local 2P, Online 2P (`boardRooms` deterministic dice).
  - **中國跳棋 (Chinese Checkers)** (`board`, `twoPlayer`): 121-hole hex star board, BFS multi-hop chains, 3-level AI, Undo/Hint, Local 2P, Online 2P (`boardRooms`).
  - **數字華容道 (15 Puzzle)** (`puzzle`, `twoPlayer`): `3×3`/`4×4`/`5×5` guaranteed-solvable shuffles, tap + keyboard arrow controls, Online 2P 120s Seeded Race (`raceRooms`).
  - **貪食蛇 (Snake)** (`arcade`): Classic & Wrap walls, 3 speeds, zero-scroll Canvas, keyboard + touch D-pad + swipe gestures.
  - **數織／邏輯拼圖 (Nonogram / Picross)** (`puzzle`): `5×5` (6 puzzles) & `10×10` (6 puzzles) pixel-art library, Fill / `×` toggle, auto-dimmed satisfied clues, Undo/Hint.
  - **打磚塊 (Breakout)** (`arcade`): Multi-level brick layouts, Wide/Multi-ball/Slow power-ups, 3 lives, mouse/touch/keyboard paddle.
  - Updated `UPCOMING_GAMES` to Go 9×9 (`圍棋 9×9`) and 4-Player Backend (`多人後端升級`).
- [x] **Firestore Security Rules & Blueprint (`v0.8.0` R10→R11)**:
  - Applied all R9 Minor fixes: `llkRooms` 180s gate moved inside `status == 'playing'` branch, Battleship exact 5-ship `PlacedShip` reveal regex (`{id,r,c,horizontal}`), and `raceRooms` `validRaceMaxComboDelta` step cap.
  - Extended `boardRooms` (`chess`, `xiangqi`, `yahtzee`, `chinesecheckers`) and `raceRooms` (`sudoku`, `freecell`, `sliding15`) with per-game state/score validation.
  - Fixed all 3 R10 audit (`2/5`) findings (`validBoardMove` `drawOk`/`winOk` allowlists + UID alignment across all 4 new board online views).
  - **Independent R11 audit (`firebase-rules-auditor`) PASSED with `5/5`** (0 Critical / 0 Major / 0 Moderate / 0 Minor).
  - Released live to `classic-game-hub-7fa8f` (`(default)`): **`projects/classic-game-hub-7fa8f/rulesets/416acbdc-b925-4acf-b3bb-b1d9d05a0103`** (`2027-01-01T01:47:56.469134Z`, `160,090` bytes).

### Prior Releases
- **`v0.7.0`**: Zero-Movement FX, 60-icon LLK redesign + corner marks, `100dvh` Zero-Scroll + `LandscapeHintBar`, +7 games (Tetris, Dots & Boxes, Banqi, Mahjong, Big Two, Bubble Shooter, Mastermind; 19 → 26 games, 13 → 17 2P). R9 audit `4/5`, prior ruleset `8f447629-1799-49c9-94a4-8d246255c309`.
- **`v0.6.0`**: MSN Classic games (+7 games: Checkers, Connect 4, TTT Classic/Infinity, Gobblet, Backgammon, Battleship SHA-256, Hexic) + Gem Swap 2P + Lobby `MSN 經典` & `2P Only` toggle. R7 audit `4/5`, prior ruleset `87dff8de-f508-407a-b1b1-0a6f1458fb35`.
- **`v0.5.1`**: R4 security follow-ups + 2P usable-tool visual effects (`LlkDisruptToolbar`, `PowerUpDock` `versusMode`). R5 audit `4/5`, prior ruleset `72e90dda-adc0-4e39-9de8-04598ad817f0`.
- **`v0.5.0`**: Wave 1 2P (`othello` Online, `memory` Local/Online, `minesweeper` Flags Local/Online) + unified `void`/`disputed` + `onlineReplay.ts`. R4 audit `4/5`, prior ruleset `b27a7f07-ce67-42c8-8a71-4130cfdc0b92`.
- **`v0.4.0`**: Bound Spark project `classic-game-hub-7fa8f`, launched Lianliankan Mode A + Gomoku Online 2P (R3 audit `4/5`, prior ruleset `70ea7131-55fd-4a1e-95d3-e7b993cf97e6`).
- **`v0.3.0`**: Added 5 offline classics (`othello`, `solitaire`, `freecell`, `spider`, `hearts`), shared card deck, Gem Swap FX overhaul, `createSeededRng`, `微軟經典` filter.
- **`v0.2.0`**: Full Offline PWA + 6 offline classics + `docs/MULTIPLAYER_FEASIBILITY.md`.
- **`v0.1.0`**: Scaffold + QQ Lianliankan + GitHub/Vercel CI/CD.

### Verification & QA Status (`v0.8.0`)
- [x] **Unit & Component Tests (`npm test`)**: **37 test files, 130/130 tests passed** (covering all 34 games, `v08_engines.test.ts`, `GameHubView.test.tsx` search/favorites/recent/filters, `VersusTools.test.tsx`, `onlineReplay.test.ts`, `iconPacks.test.ts`, and `registry.test.ts`).
- [x] **Type-check, Build, Static Scans & SW Precache (`npm run build`)**: Passed cleanly (`tsc -b && vite build`); `dist/sw.js` precaches **109 entries (`1976.15 KiB`)** including all 34 `*Game` chunks, all 24 `*OnlineView` chunks, and `OnlineAuthCard` (`denylist:[/^\/__/]` verified). Confirmed **`MAIN_BUNDLE_CLEAN`**, **`FX_LAYOUT_CLEAN`**, and **`SVG_DEFS_CLEAN`**.
- [x] **Live Browser QA (`vite preview` @ `http://127.0.0.1:4173`, `1280×800`, `390×844`, `375×667`)**:
  - **0 console errors and 0 uncaught page errors** across all tested routes.
  - Lobby counts confirmed: All = **34**, `2P Only` = **24**, `MSN 經典` = **12**, `微軟經典` = **6**, search (`"chess"` -> 2 matches: Chess & Chinese Chess), favorite star + Favorites tab (`1 款`).
  - **Zero-Scroll verified across all 8 new games × 3 viewports (`390×844`, `375×667`, `1280×800`)**: `chess`, `xiangqi`, `yahtzee`, `chinesecheckers`, `sliding15`, `snake`, `nonogram`, `breakout` all passed with zero vertical/horizontal scroll and verified interactive gameplay.
  - **Online 2P Auth Prompt verified**: `/games/sudoku`, `/games/freecell`, `/games/chess` render Google Sign-In card cleanly with zero overflow; fixed stale `26` -> `34` offline-game count copy in `OnlineAuthCard.tsx`.
  - **QoL Upgrades verified**: Undo & Hint confirmed working on `/games/dotsboxes` and `/games/banqi`.

---

## Deployment Metadata

- **GitHub Repository**: https://github.com/raytong82/classic-game-hub
- **GitHub Pages URL (Mainland-accessible mirror)**: https://raytong82.github.io/classic-game-hub/ (auto-deployed via `.github/workflows/deploy-pages.yml`, `VITE_BASE_PATH=/classic-game-hub/`, `404.html` SPA fallback, `raytong82.github.io` authorized in Firebase Auth)
- **Firebase Spark Project**: `classic-game-hub-7fa8f` (`billingEnabled: false`, Firestore `(default)` in `asia-east2`, [Firebase Console](https://console.firebase.google.com/project/classic-game-hub-7fa8f/overview?utm_source=antigravity))
- **Active Firestore Ruleset**: `416acbdc-b925-4acf-b3bb-b1d9d05a0103` (`v0.8.0` R11 audit: `5/5`)
- **Vercel Team / Org ID**: `team_hKPV9aEpAmj6TKXDz9sng5ji` (`raytong82-2221`)
- **Vercel Project ID**: `prj_xLCiK5tooDyMetXE8dOJ6rHuy9Cs` (`classic-game-hub`)
- **Production URL (Vercel)**: https://classic-game-hub.vercel.app

### GitHub Actions Secrets Required for `deploy-vercel.yml`
1. `VERCEL_TOKEN` — Create in Vercel Account Settings → Tokens
2. `VERCEL_ORG_ID` — `team_hKPV9aEpAmj6TKXDz9sng5ji`
3. `VERCEL_PROJECT_ID` — `prj_xLCiK5tooDyMetXE8dOJ6rHuy9Cs`

---

## Roadmap / Next Steps
- [ ] Verify end-to-end 2-account Google Sign-In rooms (Chess, Xiangqi, Yahtzee, Chinese Checkers, Sudoku/FreeCell/15 Puzzle 120s races) on `https://classic-game-hub.vercel.app`.
- [ ] Planned future games: **圍棋 9×9 (Go 9×9)** and **4-Player Authoritative Backend** (Cloud Functions / Cloudflare Durable Objects) for Hearts, Big Two, and ranked public matchmaking.

