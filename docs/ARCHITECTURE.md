# Architecture Overview

## 1. Platform Layer (`src/platform/`, `src/components/`)

The host shell decouples navigation, audio, bilingual i18n, offline PWA lifecycle, and game metadata from individual game modules.

```mermaid
flowchart TD
  App["App.tsx (History Router + Suspense)"] --> Header["AppHeader (Offline/Install/Update Badges)"]
  App --> Lobby["GameHubView (Search + Favorites + Recent + Tabs + 2P Switch)"]
  App --> Active["Lazy Game Module (GameShellProps)"]
  App --> PWA["useOfflinePwa() / Workbox SW"]
  Lobby --> Registry["src/platform/registry.ts (34 Games)"]
  App --> Registry
  Registry --> Board["boardRooms (11 Games: Checkers, Connect4, TTT, Gobblet, Backgammon, DotsBoxes, Banqi, Chess, Xiangqi, Yahtzee, ChineseCheckers)"]
  Registry --> BS["battleshipRooms (Battleship SHA-256 Commit-Reveal)"]
  Registry --> Race["raceRooms (7 Games: Hexic, Gem Swap, Tetris, Mastermind, Sudoku, FreeCell, Sliding15 120s Race)"]
  Registry --> Legacy["Dedicated Rooms (LLK, Gomoku, Othello, Memory, MineFlags)"]
  Registry --> Solo["Offline Solo Classics (Solitaire, Spider, Hearts, 2048, Mahjong, Big Two, Bubble Shooter, Snake, Nonogram, Breakout)"]
  Board -. lazy .-> Online["src/platform/online/ (Firebase Auth + Firestore)"]
  BS -. lazy .-> Online
  Race -. lazy .-> Online
  Legacy -. lazy .-> Online
```

## 2. Full Offline PWA Caching Layer

- Configured in `vite.config.ts` using `vite-plugin-pwa` (Workbox `generateSW`, `registerType: 'autoUpdate'`), supporting `VITE_BASE_PATH` (`/` for Vercel, `/classic-game-hub/` for GitHub Pages) across `base`, `manifest.start_url`/`scope`, relative icon paths, and `workbox.navigateFallback`.
- **Precache Scope**: `globPatterns: ['**/*.{js,css,html,svg,png,ico,webmanifest}']` caches EVERY lazy-loaded game chunk and online view chunk (**109 entries / 1980.60 KiB**).
- **Subpath Routing**: `src/platform/basePath.ts` (`stripBasePath`, `withBasePath`) keeps History API routing and `?room=` invite URLs compatible with both root (`/`) and GitHub Pages (`/classic-game-hub/`).
- **Update Flow**: `src/platform/offline.ts` exposes `needRefresh` and `applyUpdate` wired to the `AppHeader` update button.
- **Lazy Online Isolation**: Firebase SDK (`firebase@^11`) is dynamically isolated inside `OnlineAuthCard-*.js` and all **24** `*OnlineView-*.js` chunks. The main `index-*.js` entry bundle contains zero Firebase code (`MAIN_BUNDLE_CLEAN`).
- **Navigation Fallback**: `navigateFallback: '/index.html'` with `navigateFallbackDenylist: [/^\/__/]` keeps SPA routes offline-ready while reserving `/__/` for Firebase Auth/OAuth reserved paths.
- **No External Dependencies**: Zero external fonts, CDNs, or third-party scripts exist in `index.html` or `src/`.
- **Update Hygiene**: `vercel.json` serves `/sw.js` and `/manifest.webmanifest` with `Cache-Control: public, max-age=0, must-revalidate`.
- **Testing**: `vitest.config.ts` aliases `virtual:pwa-register` to `src/test/pwaRegisterMock.ts`.

## 3. Shared Infrastructure & Game Engines

- **`src/platform/lobbyPrefs.ts`**: Persists user favorites (`favorites: GameId[]`) and recently played games (`recent: GameId[]`) in `localStorage` (`cgh_v1_lobby_prefs`).
- **`src/platform/layout/`**:
  - `useContainerSize.ts`: `ResizeObserver` sizing hook returning `{ ref, width, height, size }` to scale boards and card stacks precisely into `100dvh` zero-scroll containers.
  - `LandscapeHintBar.tsx`: Dismissible portrait-to-landscape orientation prompt rendered only on wide games (`spider`, `freecell`, `backgammon`, `lianliankan-hard`, `minesweeper-16`, `mahjong`).
- **`src/platform/rng.ts`**: Shared pure Mulberry32 deterministic PRNG (`createSeededRng`, `deriveStepRng`) used across all seeded games and races.
- **`src/platform/cards/`**: Shared playing card deck/PRNG (`deck.ts`) and flat high-contrast zero-movement UI (`PlayingCard.tsx`).
- **`src/platform/online/`**:
  - `roomCode.ts` (pure, tested): CSPRNG 6-char room codes, invite URLs (`?room=`), `clearRoomCodeFromUrl`, board flat codecs, nickname sanitization.
  - `firebaseClient.ts`: Firebase App, Auth (Google Sign-In), and Firestore Native `(default)` from `firebase-applet-config.json` (zero email logging).
  - `OnlineAuthCard.tsx`: Bilingual Google Sign-In prompt (`34` offline games notice).
  - Dedicated services: `gomokuService.ts`, `llkService.ts`, `othelloService.ts`, `memoryService.ts`, `mineFlagsService.ts`.
  - Shared services:
    - `boardRoomService.ts` (`boardRooms/{roomCode}` + `/moves/{turnIndex}`): 11 turn-based games (Checkers, Connect 4, TTT, Gobblet, Backgammon, Dots and Boxes `4x4`/`5x5`, Banqi, **Chess**, **Xiangqi**, **Yahtzee**, **Chinese Checkers**).
    - `battleshipService.ts` (`battleshipRooms/{roomCode}` + `/shots/{turnIndex}`): transactional `runTransaction` SHA-256 commit sync, fire/reply single-cell delta + `hit`/`sunkShip` invariant, dual-reveal verification, non-winner confirm, and stall-void.
    - `raceRoomService.ts` (`raceRooms/{roomCode}` + `/players/{uid}` + `/moves/{uid}_{moveIndex}`): 7 seeded 120s score races (Hexic, Gem Swap, Tetris, Mastermind, **Sudoku**, **FreeCell**, **15 Puzzle**; 1-indexed `moveIndex`, 150ms server cooldown, serialized 200ms client sync, `syncHaltedRef` double-failure halt, host immediate + guest 3s fallback timeout claim, 15s grace void).

Pure React-free engines under `src/games/<id>/engine/`:
- **`lianliankan/`** through **`mastermind/`** (26 engines from `v0.1.0`–`v0.7.0`).
- **New `v0.8.0` engines**:
  - **`chess/engine/chess.ts`**: Full rules (castling, en passant, promotion, check/checkmate/stalemate/50-move), FEN-like state serializer, 3-level AI, deterministic move replay.
  - **`xiangqi/engine/xiangqi.ts`**: `9×10` board, horse leg, elephant eye, palace bounds, flying general, cannon jump, 3-level AI, move replay.
  - **`yahtzee/engine/yahtzee.ts`**: 13 categories, upper bonus (+35 at >= 63), Yahtzee (+50), deterministic seeded dice per turn/roll (`deriveStepRng`), 26-turn 2P state serializer.
  - **`chinesecheckers/engine/chinesecheckers.ts`**: 121-hole axial hex star coordinates, BFS multi-hop chain search, 3-level heuristic AI, compact board serializer.
  - **`sliding15/engine/sliding15.ts`**: `3×3`/`4×4`/`5×5` parity-checked solvable shuffles (`createSeededRng`), move legality & deterministic race replay.
  - **`snake/engine/snake.ts`**: Grid simulation, Classic/Wrap walls, food spawning, 3 speed tiers.
  - **`nonogram/engine/nonogram.ts`**: `5×5` (6) & `10×10` (6) pixel-art library, row/col clue computation, line-satisfaction & win check.
  - **`breakout/engine/breakout.ts`**: Multi-level brick grids, paddle/ball reflection physics, Wide/Multi-ball/Slow power-ups, 3 lives.

## 4. Persistence Schema (`localStorage`)

All offline records stay strictly on-device under prefix `cgh_v1_`:

| Key | Purpose |
| --- | --- |
| `cgh_v1_lang`, `cgh_v1_muted`, `cgh_v1_lobby_prefs` | Active language (`'zhTW' \| 'en'`), global mute flag, lobby favorites & recently played |
| `cgh_v1_save_<gameId>` | Optional mid-game snapshot saved via `sessionSave.ts` / `ExitGameModal.tsx` when user chooses Save & Exit (cleared on win/game over or Reset & Exit) |
| `cgh_v1_lianliankan_records` | Difficulty × timed/relaxed records + `highestCampaignStage` |
| `cgh_v1_gomoku_records`, `cgh_v1_othello_records`, `cgh_v1_checkers_records`, `cgh_v1_connect4_records`, `cgh_v1_tictactoe_records`, `cgh_v1_gobblet_records`, `cgh_v1_backgammon_records`, `cgh_v1_battleship_records`, `cgh_v1_dotsboxes_records`, `cgh_v1_banqi_records`, `cgh_v1_chess_records`, `cgh_v1_xiangqi_records`, `cgh_v1_yahtzee_records`, `cgh_v1_chinesecheckers_records` | AI win/loss/draw, high scores & Local 2P counts |
| `cgh_v1_bs_secret_<roomCode>` | Temporary Battleship SHA-256 fleet + salt for reload recovery (deleted on completion/leave) |
| `cgh_v1_hexic_records`, `cgh_v1_gemswap_records`, `cgh_v1_gemswap_reduced_fx`, `cgh_v1_tetris_records`, `cgh_v1_bubbleshooter_records`, `cgh_v1_mastermind_records`, `cgh_v1_snake_records`, `cgh_v1_breakout_records` | Best score, combo, lines/wins, Reduced FX preference |
| `cgh_v1_memory_records`, `cgh_v1_minesweeper_records`, `cgh_v1_solitaire_records`, `cgh_v1_freecell_records`, `cgh_v1_spider_records`, `cgh_v1_hearts_records`, `cgh_v1_bigtwo_records`, `cgh_v1_mahjong_records`, `cgh_v1_game2048_records`, `cgh_v1_sudoku_records`, `cgh_v1_sliding15_records`, `cgh_v1_nonogram_records` | Per-mode best times, scores, puzzles solved, wins |

## 5. Online Multiplayer Architecture (`v0.8.0`)

- **Project**: `classic-game-hub-7fa8f` (`billingEnabled: false`, Spark free tier), Firestore Native `(default)` in `asia-east2` (`freeTier: true`), Web App ID `1:393117603283:web:738d4ca4308fe176d9cb26`.
- **8 Firestore Room Collections** (defined in `firebase-blueprint.json`, protected by `firestore.rules`, `160,090` bytes):
  1. `/gomokuRooms/{roomCode}` + `/moves/{moveIndex}` (20s `pending_outcome` stall-void)
  2. `/llkRooms/{roomCode}` + `/players/{uid}` + `/clears/{uid}_{clearIndex}` + `/attacks/{fromUid}_{seq}` (`iconId.trim().size() >= 1`, 180s gate scoped inside `playing` branch so 15s `pending_outcome` void works cleanly)
  3. `/othelloRooms/{roomCode}` + `/moves/{turnIndex}` (20s `pending_outcome` stall-void)
  4. `/memoryRooms/{roomCode}` + `/turns/{turnIndex}` (20s `pending_outcome` stall-void)
  5. `/mineFlagsRooms/{roomCode}` + `/moves/{moveIndex}` (20s `pending_outcome` stall-void)
  6. `/boardRooms/{roomCode}` + `/moves/{turnIndex}` (11 games: Checkers, Connect 4, TTT, Gobblet, Backgammon, Dots & Boxes `4x4`/`5x5`, Banqi, **Chess**, **Xiangqi**, **Yahtzee**, **Chinese Checkers**; UID-based `pendingWinner`/`winner`, `isValidBoardStateFormat` per-game regexes + `trim()`, `drawOk`/`winOk` per-game allowlists, 20s `pending_outcome` stall-void)
  7. `/battleshipRooms/{roomCode}` + `/shots/{turnIndex}` (SHA-256 commits, `hit == true || sunkShip == ''`, exact 5-ship `PlacedShip` `{id,r,c,horizontal}` reveal regex, 20s reveal / 120s stall void)
  8. `/raceRooms/{roomCode}` + `/players/{uid}` + `/moves/{uid}_{moveIndex}` (7 games: Hexic, Gem Swap, Tetris, Mastermind, **Sudoku**, **FreeCell**, **15 Puzzle**; 1-indexed `moveIndex` `1..300`, `payload.trim().size() >= 1`, `validRaceScoreDelta` & `validRaceMaxComboDelta` per-game caps, 150ms server cooldown, 200ms post-await serialized client sync)
- **Security Posture**: Independently audited (`firebase-rules-auditor` **`v0.8.0` R11: `5/5`**, 0 Critical / 0 Major / 0 Moderate / 0 Minor), active ruleset **`416acbdc-b925-4acf-b3bb-b1d9d05a0103`**. All 8 `allow get` rules validate `isValidRoomCode(roomCode)`.
- **Prototype Caveat**: Under Spark client-direct rules with no Admin SDK backend, seed-based rooms expose `seed` to room participants for local reconstruction and replay verification. Intended strictly for casual friend play only; migrate hidden state and adjudication to Cloud Functions / Durable Objects before broad public or ranked launch.
- See [MULTIPLAYER_FEASIBILITY.md](MULTIPLAYER_FEASIBILITY.md) for the feasibility study and release history.
