# Architecture Overview

## 1. Platform Layer (`src/platform/`, `src/components/`)

The host shell decouples navigation, audio, bilingual i18n, offline PWA lifecycle, and game metadata from individual game modules.

```mermaid
flowchart TD
  App["App.tsx (History Router + Suspense)"] --> Header["AppHeader (Offline/Install Badges)"]
  App --> Lobby["GameHubView (Category + MSN/Windows Tabs + 2P Switch)"]
  App --> Active["Lazy Game Module (GameShellProps)"]
  App --> PWA["useOfflinePwa() / Workbox SW"]
  Lobby --> Registry["src/platform/registry.ts (26 Games)"]
  App --> Registry
  Registry --> Board["boardRooms (7 Games: Checkers, Connect4, TTT, Gobblet, Backgammon, DotsBoxes, Banqi)"]
  Registry --> BS["battleshipRooms (Battleship SHA-256 Commit-Reveal)"]
  Registry --> Race["raceRooms (4 Games: Hexic, Gem Swap, Tetris, Mastermind 120s Race)"]
  Registry --> Legacy["Dedicated Rooms (LLK, Gomoku, Othello, Memory, MineFlags)"]
  Registry --> Solo["Offline Solo Classics (Solitaire, FreeCell, Spider, Hearts, 2048, Sudoku, Mahjong, Big Two, Bubble Shooter)"]
  Board -. lazy .-> Online["src/platform/online/ (Firebase Auth + Firestore)"]
  BS -. lazy .-> Online
  Race -. lazy .-> Online
  Legacy -. lazy .-> Online
```

## 2. Full Offline PWA Caching Layer

- Configured in `vite.config.ts` using `vite-plugin-pwa` (Workbox `generateSW`, `registerType: 'autoUpdate'`).
- **Precache Scope**: `globPatterns: ['**/*.{js,css,html,svg,png,ico,webmanifest}']` caches EVERY lazy-loaded game chunk and online view chunk (**88 entries / 1770.44 KiB**).
- **Lazy Online Isolation**: Firebase SDK (`firebase@^11`) is dynamically isolated inside `OnlineAuthCard-*.js` and all **17** `*OnlineView-*.js` chunks. The main `index-*.js` entry bundle contains zero Firebase code (`MAIN_BUNDLE_CLEAN`).
- **Navigation Fallback**: `navigateFallback: '/index.html'` with `navigateFallbackDenylist: [/^\/__/]` keeps SPA routes offline-ready while reserving `/__/` for Firebase Auth/OAuth reserved paths.
- **No External Dependencies**: Zero external fonts, CDNs, or third-party scripts exist in `index.html` or `src/`.
- **Update Hygiene**: `vercel.json` serves `/sw.js` and `/manifest.webmanifest` with `Cache-Control: public, max-age=0, must-revalidate`.
- **Testing**: `vitest.config.ts` aliases `virtual:pwa-register` to `src/test/pwaRegisterMock.ts`.

## 3. Shared Infrastructure & Game Engines

- **`src/platform/layout/`**:
  - `useContainerSize.ts`: `ResizeObserver` sizing hook returning `{ ref, width, height, size }` to scale boards and card stacks precisely into `100dvh` zero-scroll containers.
  - `LandscapeHintBar.tsx`: Dismissible portrait-to-landscape orientation prompt rendered only on wide games (`spider`, `freecell`, `backgammon`, `lianliankan-hard`, `minesweeper-16`, `mahjong`).
- **`src/platform/rng.ts`**: Shared pure Mulberry32 deterministic PRNG (`createSeededRng`, `deriveStepRng`) used by Lianliankan, Backgammon dice, Banqi deck shuffle, Hexic, Gem Swap, Tetris 7-bag, and Mastermind seeded races.
- **`src/platform/cards/`**: Shared playing card deck/PRNG (`deck.ts`) and flat high-contrast zero-movement UI (`PlayingCard.tsx`).
- **`src/platform/online/`**:
  - `roomCode.ts` (pure, tested): CSPRNG 6-char room codes, invite URLs (`?room=`), board flat codecs, nickname sanitization.
  - `firebaseClient.ts`: Firebase App, Auth (Google Sign-In), and Firestore Native `(default)` from `firebase-applet-config.json` (zero email logging).
  - `OnlineAuthCard.tsx`: Bilingual Google Sign-In prompt (`26` offline games notice).
  - Dedicated services: `gomokuService.ts`, `llkService.ts`, `othelloService.ts`, `memoryService.ts`, `mineFlagsService.ts`.
  - Shared services:
    - `boardRoomService.ts` (`boardRooms/{roomCode}` + `/moves/{turnIndex}`): Checkers, Connect 4, Tic Tac Toe, Gobblet, Backgammon, **Dots and Boxes (`4x4`/`5x5`)**, **Banqi (`standard`)**.
    - `battleshipService.ts` (`battleshipRooms/{roomCode}` + `/shots/{turnIndex}`): transactional `runTransaction` SHA-256 commit sync, fire/reply single-cell delta + `hit`/`sunkShip` invariant, dual-reveal verification, non-winner confirm, and stall-void.
    - `raceRoomService.ts` (`raceRooms/{roomCode}` + `/players/{uid}` + `/moves/{uid}_{moveIndex}`): Hexic, Gem Swap, **Tetris**, and **Mastermind** 120s seeded score races (1-indexed `moveIndex`, 150ms server cooldown, serialized 200ms client sync, host immediate + guest 3s fallback timeout claim, 15s grace void).

Pure React-free engines under `src/games/<id>/engine/`:
- **`lianliankan/engine/`** & **`icons/`**: Padded `<= 2`-turn pathfinder, deadlock-free shuffle, 7 QQ shifts, `onlineReplay.ts`, plus 60 redesigned flat icons with `frameAccent` colors and `TileCornerMark` (`dot`/`diamond`/`tri`/`bar`).
- **`gomoku/`**, **`othello/`**, **`checkers/`**, **`connect4/`**, **`tictactoe/`**, **`gobblet/`**, **`backgammon/`**, **`battleship/`**, **`hexic/`**, **`memory/`**, **`minesweeper/`**, **`solitaire/`**, **`freecell/`**, **`spider/`**, **`hearts/`**, **`game2048/`**, **`gemswap/`**, **`sudoku/`**.
- **New `v0.7.0` engines**:
  - **`tetris/engine/tetris.ts`**: 7-bag generator, Hold, wall-kick rotation, BFS `isPlacementReachable <= 800`, 1-indexed `replayTetrisMoves`.
  - **`dotsboxes/engine/dotsboxes.ts`**: `4×4`/`5×5` box capture, chain-turn serialization (`h:r:c;v:r:c`), Easy/Normal/Hard chain-gift AI, `replayDotsBoxesMoves`.
  - **`banqi/engine/banqi.ts`**: 32-piece deck from room seed, first-flip color assignment, cannon jump, soldier-beats-general, 50-quiet-turn draw, `replayBanqiMoves`.
  - **`mahjong/engine/mahjong.ts`**: 42 faces (`MahjongTileSvg.tsx`, zero `<defs>`), `turtle` (72) / `pyramid` (64) / `fortress` (80), reverse-construction solvable deals, free-tile rule, hint & shuffle.
  - **`bigtwo/engine/bigtwo.ts`**: 4-seat deck dealing (`3♦` leads), single/pair/triple/5-card hand evaluator, Easy/Normal AI, Rank/Suit sorting.
  - **`bubbleshooter/engine/bubbleshooter.ts`**: `8`/`7` staggered hex grid, wall-bounce raycast aiming, BFS pop & floating cluster drop, ceiling drop countdown.
  - **`mastermind/engine/mastermind.ts`**: `easy`/`normal`/`hard` black/white peg scorer, `roundSecretForRace`, 1-indexed `replayMastermindMoves`.

## 4. Persistence Schema (`localStorage`)

All offline records stay strictly on-device under prefix `cgh_v1_`:

| Key | Purpose |
| --- | --- |
| `cgh_v1_lang`, `cgh_v1_muted` | Active language (`'zhTW' \| 'en'`) & global mute flag |
| `cgh_v1_lianliankan_records` | Difficulty × timed/relaxed records + `highestCampaignStage` |
| `cgh_v1_gomoku_records`, `cgh_v1_othello_records`, `cgh_v1_checkers_records`, `cgh_v1_connect4_records`, `cgh_v1_tictactoe_records`, `cgh_v1_gobblet_records`, `cgh_v1_backgammon_records`, `cgh_v1_battleship_records`, `cgh_v1_dotsboxes_records`, `cgh_v1_banqi_records` | AI win/loss/draw & Local 2P counts |
| `cgh_v1_bs_secret_<roomCode>` | Temporary Battleship SHA-256 fleet + salt for reload recovery (deleted on completion/leave) |
| `cgh_v1_hexic_records`, `cgh_v1_gemswap_records`, `cgh_v1_gemswap_reduced_fx`, `cgh_v1_tetris_records`, `cgh_v1_bubbleshooter_records`, `cgh_v1_mastermind_records` | Best score, combo, lines/wins, Reduced FX preference |
| `cgh_v1_memory_records`, `cgh_v1_minesweeper_records`, `cgh_v1_solitaire_records`, `cgh_v1_freecell_records`, `cgh_v1_spider_records`, `cgh_v1_hearts_records`, `cgh_v1_bigtwo_records`, `cgh_v1_mahjong_records`, `cgh_v1_game2048_records`, `cgh_v1_sudoku_records` | Per-mode best times, scores, wins |

## 5. Online Multiplayer Architecture (`v0.7.0`)

- **Project**: `classic-game-hub-7fa8f` (`billingEnabled: false`, Spark free tier), Firestore Native `(default)` in `asia-east2` (`freeTier: true`), Web App ID `1:393117603283:web:738d4ca4308fe176d9cb26`.
- **8 Firestore Room Collections** (defined in `firebase-blueprint.json`, protected by `firestore.rules`, `157,759` bytes):
  1. `/gomokuRooms/{roomCode}` + `/moves/{moveIndex}` (20s `pending_outcome` stall-void)
  2. `/llkRooms/{roomCode}` + `/players/{uid}` + `/clears/{uid}_{clearIndex}` + `/attacks/{fromUid}_{seq}` (`iconId.trim().size() >= 1`)
  3. `/othelloRooms/{roomCode}` + `/moves/{turnIndex}` (20s `pending_outcome` stall-void)
  4. `/memoryRooms/{roomCode}` + `/turns/{turnIndex}` (20s `pending_outcome` stall-void)
  5. `/mineFlagsRooms/{roomCode}` + `/moves/{moveIndex}` (20s `pending_outcome` stall-void)
  6. `/boardRooms/{roomCode}` + `/moves/{turnIndex}` (7 games: Checkers, Connect 4, TTT, Gobblet, Backgammon, Dots & Boxes `4x4`/`5x5`, Banqi; `isValidBoardStateFormat` per-game regexes + `trim()` on `boardState`/`stateAfter`/`payload`, `dotsboxes` `5x5` min turns `36`, `banqi` min turns `16`, draw offers gated to eligible games, 20s `pending_outcome` stall-void)
  7. `/battleshipRooms/{roomCode}` + `/shots/{turnIndex}` (SHA-256 commits, `hit == true || sunkShip == ''`, single-line `{fleet,salt}` reveal regex, 20s reveal / 120s stall void)
  8. `/raceRooms/{roomCode}` + `/players/{uid}` + `/moves/{uid}_{moveIndex}` (4 games: Hexic, Gem Swap, Tetris, Mastermind; 1-indexed `moveIndex` `1..300`, `payload.trim().size() >= 1`, `validRaceScoreDelta` per-game caps `mastermind <= 3000` / `tetris <= 12000` / `hexic|gemswap <= 25000`, 150ms server cooldown, 200ms post-await serialized client sync)
- **Security Posture**: Independently audited (`firebase-rules-auditor` **`v0.7.0` R9: `4/5`**, 0 Critical / 0 Major / 0 Moderate), active ruleset **`8f447629-1799-49c9-94a4-8d246255c309`**. All 8 `allow get` rules validate `isValidRoomCode(roomCode)`.
- **Prototype Caveat**: Under Spark client-direct rules with no Admin SDK backend, seed-based `llkRooms`, `memoryRooms`, `mineFlagsRooms`, Backgammon, Banqi, Hexic, Gem Swap, Tetris, and Mastermind expose `seed` to room participants for local reconstruction and replay verification. Intended strictly for casual friend play only; migrate hidden state and adjudication to Cloud Functions / Durable Objects before broad public or ranked launch.
- See [MULTIPLAYER_FEASIBILITY.md](MULTIPLAYER_FEASIBILITY.md) for the feasibility study and release history.
