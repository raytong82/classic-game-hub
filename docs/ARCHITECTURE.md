# Architecture Overview

## 1. Platform Layer (`src/platform/`, `src/components/`)

The host shell decouples navigation, audio, bilingual i18n, offline PWA lifecycle, and game metadata from individual game modules.

```mermaid
flowchart TD
  App["App.tsx (History Router + Suspense)"] --> Header["AppHeader (Offline/Install Badges)"]
  App --> Lobby["GameHubView (Category + MSN/Windows Tabs + 2P Switch)"]
  App --> Active["Lazy Game Module (GameShellProps)"]
  App --> PWA["useOfflinePwa() / Workbox SW"]
  Lobby --> Registry["src/platform/registry.ts (19 Games)"]
  App --> Registry
  Registry --> Board["boardRooms (5 Games: Checkers, Connect4, TTT, Gobblet, Backgammon)"]
  Registry --> BS["battleshipRooms (Battleship SHA-256 Commit-Reveal)"]
  Registry --> Race["raceRooms (2 Games: Hexic, Gem Swap 120s Race)"]
  Registry --> Legacy["Dedicated Rooms (LLK, Gomoku, Othello, Memory, MineFlags)"]
  Registry --> Solo["Offline Solo Classics (Solitaire, FreeCell, Spider, Hearts, 2048, Sudoku)"]
  Board -. lazy .-> Online["src/platform/online/ (Firebase Auth + Firestore)"]
  BS -. lazy .-> Online
  Race -. lazy .-> Online
  Legacy -. lazy .-> Online
```

## 2. Full Offline PWA Caching Layer

- Configured in `vite.config.ts` using `vite-plugin-pwa` (Workbox `generateSW`, `registerType: 'autoUpdate'`).
- **Precache Scope**: `globPatterns: ['**/*.{js,css,html,svg,png,ico,webmanifest}']` caches EVERY lazy-loaded game chunk and online view chunk (**72 entries / 1573.09 KiB**).
- **Lazy Online Isolation**: Firebase SDK (`firebase@^11`) is dynamically isolated inside `OnlineAuthCard-*.js` and all **13** `*OnlineView-*.js` chunks. The main `index-*.js` entry bundle contains zero Firebase code (`MAIN_BUNDLE_CLEAN`).
- **Navigation Fallback**: `navigateFallback: '/index.html'` with `navigateFallbackDenylist: [/^\/__/]` keeps SPA routes offline-ready while reserving `/__/` for Firebase Auth/OAuth reserved paths.
- **No External Dependencies**: Zero external fonts, CDNs, or third-party scripts exist in `index.html` or `src/`.
- **Update Hygiene**: `vercel.json` serves `/sw.js` and `/manifest.webmanifest` with `Cache-Control: public, max-age=0, must-revalidate`.
- **Testing**: `vitest.config.ts` aliases `virtual:pwa-register` to `src/test/pwaRegisterMock.ts`.

## 3. Shared Infrastructure & Game Engines

- **`src/platform/rng.ts`**: Shared pure Mulberry32 deterministic PRNG (`createSeededRng`, `deriveStepRng`) used by Lianliankan, Backgammon dice, Hexic, and Gem Swap seeded races.
- **`src/platform/cards/`**: Shared playing card deck/PRNG (`deck.ts`) and flat high-contrast UI (`PlayingCard.tsx`).
- **`src/platform/online/`**:
  - `roomCode.ts` (pure, tested): CSPRNG 6-char room codes, invite URLs (`?room=`), board flat codecs, nickname sanitization.
  - `firebaseClient.ts`: Firebase App, Auth (Google Sign-In), and Firestore Native `(default)` from `firebase-applet-config.json` (zero email logging).
  - `OnlineAuthCard.tsx`: Bilingual Google Sign-In prompt (`19` offline games notice).
  - Dedicated services: `gomokuService.ts`, `llkService.ts` (incl. `fetchLlkPlayers`), `othelloService.ts`, `memoryService.ts`, `mineFlagsService.ts`.
  - Shared `v0.6.0` services:
    - `boardRoomService.ts` (`boardRooms/{roomCode}` + `/moves/{turnIndex}`): cross-game join guard (`expectedGameType`), `createdAt`-parity random seating, atomic turn submission, draw offers, resign, and terminal `void`/`disputed`.
    - `battleshipService.ts` (`battleshipRooms/{roomCode}` + `/shots/{turnIndex}`): transactional `runTransaction` SHA-256 commit sync, fire/reply single-cell delta + shot logging, dual-reveal verification, non-winner confirm, and stall-void.
    - `raceRoomService.ts` (`raceRooms/{roomCode}` + `/players/{uid}` + `/moves/{uid}_{moveIndex}`): mirrored-seed 120s score race with atomic move/score sync, 150ms server cooldown, host immediate + guest 3s fallback timeout claim, and 15s grace void.

Pure React-free engines under `src/games/<id>/engine/`:
- **`lianliankan/engine/`**: Padded `<= 2`-turn pathfinder, deadlock-free shuffle, 7 QQ shifts, `createSeededRng` re-export, and `onlineReplay.ts`.
- **`gomoku/engine/gomoku.ts`**: 4-axis evaluator + 3-difficulty AI (depth-2 alpha-beta Hard).
- **`othello/engine/othello.ts`**: Legal flip finder + depth-3 alpha-beta Hard AI.
- **`checkers/engine/checkers.ts`**: Mandatory captures, multi-jump chains, king promotion, 40-quiet-turn draw, AI, `replayCheckersMoves`.
- **`connect4/engine/connect4.ts`**: 7×6 gravity drop, win-line detector, AI, `replayConnect4Moves`.
- **`tictactoe/engine/tictactoe.ts`**: Classic 3×3 + Infinity FIFO 3-piece queue (`getExpiringCell`), AI, `replayTttMoves`.
- **`gobblet/engine/gobblet.ts`**: Stacking/nesting pieces, uncover-win priority check, AI, `replayGobbletMoves`.
- **`backgammon/engine/backgammon.ts`**: 24-pt rules, bar hits, doubles, bearing off, `deriveBackgammonDice`, AI, `replayBackgammonMoves`.
- **`battleship/engine/battleship.ts`**: 10×10 fleet validation, Hunt/Target AI, `hashFleetCommit` (Web Crypto SHA-256), `generateFleetSalt`, `verifyBattleshipTranscript`.
- **`hexic/engine/hexic.ts`**: 7×7 odd-q offset hex grid, enumerated triad vertices, triangle & 6-ring star flower matching, cascades, hint, `replayHexicMoves`.
- **`memory/engine/memory.ts`**: Balanced pair deck reusing 60 flat SVG icons.
- **`minesweeper/engine/minesweeper.ts` & `mineFlags.ts`**: Solo safe first-click + seeded MSN Flags duel (`replayMineFlagsMoves`).
- **`solitaire/`, `freecell/`, `spider/`, `hearts/`**: Windows classic card engines.
- **`game2048/engine/game2048.ts`**: Single-merge sliding across `3×3`/`4×4`/`5×5`.
- **`gemswap/engine/gemswap.ts`**: Match-3 cascades with FX metadata + deterministic `replayGemSwapMoves` for 120s races.
- **`sudoku/engine/sudoku.ts`**: MRV unique-solution `9×9` generator.

## 4. Persistence Schema (`localStorage`)

All offline records stay strictly on-device under prefix `cgh_v1_`:

| Key | Purpose |
| --- | --- |
| `cgh_v1_lang`, `cgh_v1_muted` | Active language (`'zhTW' \| 'en'`) & global mute flag |
| `cgh_v1_lianliankan_records` | Difficulty × timed/relaxed records + `highestCampaignStage` |
| `cgh_v1_gomoku_records`, `cgh_v1_othello_records`, `cgh_v1_checkers_records`, `cgh_v1_connect4_records`, `cgh_v1_tictactoe_records`, `cgh_v1_gobblet_records`, `cgh_v1_backgammon_records`, `cgh_v1_battleship_records` | AI win/loss/draw & Local 2P counts |
| `cgh_v1_bs_secret_<roomCode>` | Temporary Battleship SHA-256 fleet + salt for reload recovery (deleted on completion/leave) |
| `cgh_v1_hexic_records`, `cgh_v1_gemswap_records`, `cgh_v1_gemswap_reduced_fx` | Best score, combo, duel counts, Reduced FX preference |
| `cgh_v1_memory_records`, `cgh_v1_minesweeper_records`, `cgh_v1_solitaire_records`, `cgh_v1_freecell_records`, `cgh_v1_spider_records`, `cgh_v1_hearts_records`, `cgh_v1_game2048_records`, `cgh_v1_sudoku_records` | Per-mode best times, scores, wins |

## 5. Online Multiplayer Architecture (`v0.6.0`)

- **Project**: `classic-game-hub-7fa8f` (`billingEnabled: false`, Spark free tier), Firestore Native `(default)` in `asia-east2` (`freeTier: true`), Web App ID `1:393117603283:web:738d4ca4308fe176d9cb26`.
- **8 Firestore Room Collections** (defined in `firebase-blueprint.json`, protected by `firestore.rules`, `154,475` bytes):
  1. `/gomokuRooms/{roomCode}` + `/moves/{moveIndex}`
  2. `/llkRooms/{roomCode}` + `/players/{uid}` + `/clears/{uid}_{clearIndex}` + `/attacks/{fromUid}_{seq}`
  3. `/othelloRooms/{roomCode}` + `/moves/{turnIndex}`
  4. `/memoryRooms/{roomCode}` + `/turns/{turnIndex}`
  5. `/mineFlagsRooms/{roomCode}` + `/moves/{moveIndex}`
  6. `/boardRooms/{roomCode}` + `/moves/{turnIndex}` (canonical initial `boardState` pinned per `gameType`, `createdAt`-parity random seating, non-gobblet self-win claim enforcement)
  7. `/battleshipRooms/{roomCode}` + `/shots/{turnIndex}` (SHA-256 64-hex commits, single-cell grid delta, `sunkShip` enum, JSON-object reveal shape, non-winner confirm, 20s reveal stall void, 120s abandoned room void)
  8. `/raceRooms/{roomCode}` + `/players/{uid}` + `/moves/{uid}_{moveIndex}` (150ms server cooldown, serialized client sync w/ 170ms debounce & RNG rollback, 120s server-clock timeout, 15s grace void)
- **Security Posture**: Independently audited (`firebase-rules-auditor` **`v0.6.0` R7: `4/5`**, 0 Critical / 0 Major / 0 Moderate), active ruleset **`87dff8de-f508-407a-b1b1-0a6f1458fb35`**. All 8 `allow get` rules validate `isValidRoomCode(roomCode)`.
- **Prototype Caveat**: Under Spark client-direct rules with no Admin SDK backend, seed-based `llkRooms`, `memoryRooms`, `mineFlagsRooms`, Backgammon (`boardRooms`), and `raceRooms` (Hexic, Gem Swap) expose `seed` to room participants for local rendering and replay verification. Intended strictly for casual friend play only; migrate hidden state and adjudication to Cloud Functions / Durable Objects before broad public or ranked launch.
- See [MULTIPLAYER_FEASIBILITY.md](MULTIPLAYER_FEASIBILITY.md) for the feasibility study and release history.
