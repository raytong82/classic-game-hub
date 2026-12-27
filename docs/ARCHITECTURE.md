# Architecture Overview

## 1. Platform Layer (`src/platform/`, `src/components/`)

The host shell decouples navigation, audio, bilingual i18n, offline PWA lifecycle, and game metadata from individual game modules.

```mermaid
flowchart TD
  App["App.tsx (History Router + Suspense)"] --> Header["AppHeader (Offline/Install Badges)"]
  App --> Lobby["GameHubView (Category + Windows Filter Grid)"]
  App --> Active["Lazy Game Module (GameShellProps)"]
  App --> PWA["useOfflinePwa() / Workbox SW"]
  Lobby --> Registry["src/platform/registry.ts (12 Games)"]
  App --> Registry
  Registry --> G1["Lianliankan (+ seeded RNG + Online 2P)"]
  Registry --> G2["Gomoku (15x15 AI + Local + Online 2P)"]
  Registry --> G3["Othello (8x8 AI + Local + Online 2P)"]
  Registry --> G4["Memory Flip (Solo + Local + Online 2P)"]
  Registry --> G5["Minesweeper [Windows] (+ Flags Local/Online 2P)"]
  Registry --> G6["Klondike Solitaire [Windows]"]
  Registry --> G7["FreeCell [Windows]"]
  Registry --> G8["Spider Solitaire [Windows]"]
  Registry --> G9["Hearts 4P [Windows]"]
  Registry --> G10["2048 (3x3 / 4x4 / 5x5)"]
  Registry --> G11["Gem Swap (FX Overhaul)"]
  Registry --> G12["Sudoku (MRV Unique Generator)"]
  G1 -. lazy .-> Online["src/platform/online/ (Firebase Auth + Firestore)"]
  G2 -. lazy .-> Online
  G3 -. lazy .-> Online
  G4 -. lazy .-> Online
  G5 -. lazy .-> Online
```

## 2. Full Offline PWA Caching Layer

- Configured in `vite.config.ts` using `vite-plugin-pwa` (Workbox `generateSW`, `registerType: 'autoUpdate'`).
- **Precache Scope**: `globPatterns: ['**/*.{js,css,html,svg,png,ico,webmanifest}']` guarantees EVERY lazy-loaded game chunk and online view chunk (**48 entries / 1314.33 KiB**) is cached on install/first load.
- **Lazy Online Isolation**: Firebase SDK (`firebase@^11`) is dynamically isolated inside `OnlineAuthCard-*.js` (`472.08 kB` / `113.58 kB` gzip) and all 5 `*OnlineView-*.js` chunks. The main `index-*.js` entry bundle (`306.80 kB` / `93.17 kB` gzip) contains zero Firebase code.
- **Navigation Fallback**: `navigateFallback: '/index.html'` with `navigateFallbackDenylist: [/^\/__/]` keeps SPA routes offline-ready while reserving `/__/` for Firebase Auth/OAuth reserved paths.
- **No External Dependencies**: Zero external fonts, CDNs, or third-party scripts exist in `index.html` or `src/`.
- **Update Hygiene**: `vercel.json` serves `/sw.js` and `/manifest.webmanifest` with `Cache-Control: public, max-age=0, must-revalidate`.
- **Testing**: `vitest.config.ts` aliases `virtual:pwa-register` to `src/test/pwaRegisterMock.ts`.

## 3. Shared Modules & Game Engine Overview

Shared playing card infrastructure lives in `src/platform/cards/` (`deck.ts` pure deck/PRNG utilities and `PlayingCard.tsx` flat high-contrast UI with optional 4-color styling and compact stacked strip).

Online room infrastructure lives in `src/platform/online/`:
- `roomCode.ts` (pure, tested): CSPRNG 6-char room code generation/validation (`^[ABCDEFGHJKLMNPQRSTUVWXYZ2-9]{6}$`), invite URLs (`?room=`), Gomoku/Othello board flat codecs, Memory matched-mask helper, nickname sanitization.
- `firebaseClient.ts`: Initializes Firebase App, Auth (`signInWithPopup` Google provider with `127.0.0.1` → `localhost` redirect guard), and Firestore Native `(default)` from `firebase-applet-config.json`. Console errors omit user email fields.
- `OnlineAuthCard.tsx`: Bilingual Google Sign-In prompt with embedded-preview external browser fallback link.
- `gomokuService.ts`, `llkService.ts` (incl. `fetchLlkPlayers`), `othelloService.ts`, `memoryService.ts`, `mineFlagsService.ts`: Atomic batched room/move/turn/clear/attack writes, collision retries, `lastMoveBy` tracking, terminal `dispute*`/`reject*` → `void`/`disputed` helpers, and two-party `pending_outcome` verification helpers.

2P usable-tool visual feedback lives in `src/index.css` (`.tool-ready-*` glow keyframes, `.tool-ready-sheen-layer`, `.animate-tool-unlock`, and `@media (prefers-reduced-motion: reduce)` fallbacks), pure Firebase-free components `LlkDisruptToolbar.tsx` and `PowerUpDock.tsx` (`versusMode`), and Local/Online 2P controls in `GomokuGame.tsx`, `OthelloGame.tsx`, `GomokuOnlineView.tsx`, and `OthelloOnlineView.tsx`.

Every game under `src/games/<id>/engine/` is pure TypeScript, React-free, and unit-tested:
- **`lianliankan/engine/`**: Padded `<= 2`-turn pathfinder, constructive deadlock-free shuffle, 7 QQ shift rules, deterministic Mulberry32 `createSeededRng(seed)`, and **`onlineReplay.ts`** (`deriveLlkShuffleRng` + `replayLlkClears` supporting full-clear, partial/zero timeout prefix replay, fail-closed `missing_timestamp` check whenever attack timestamps are provided, shuffle timestamp ordering, bomb cap, and score ceiling checks).
- **`gomoku/engine/gomoku.ts`**: 4-axis pattern evaluator with 3-difficulty AI (depth-2 alpha-beta on Hard).
- **`othello/engine/othello.ts`**: Legal flip finder, positional/mobility/endgame evaluator, and depth-3 alpha-beta Hard AI.
- **`memory/engine/memory.ts`**: Balanced pair deck reusing the 60 flat SVG icons, star rating, and hint finder.
- **`minesweeper/engine/minesweeper.ts` & `mineFlags.ts`**: Solo 3×3 safe first-click placement + BFS flood-fill + chord reveal; **`mineFlags.ts`** pure seeded MSN-style Flags duel engine (`10×10`/19 mines & `16×16`/51 mines), mask codec, and `replayMineFlagsMoves`.
- **`solitaire/engine/solitaire.ts`**: Draw 1/Draw 3 stock recycling, alternating-color tableau validation, smart tap move, and auto-complete stepper.
- **`freecell/engine/freecell.ts`**: Seeded Deal # generator, supermove capacity formula `(1 + emptyFree) * 2^usableEmptyCascades`, and safe foundation auto-collect.
- **`spider/engine/spider.ts`**: 104-card 1/2/4-suit deal, same-suit movable run checker, empty-column deal guard, and auto K→A run extraction.
- **`hearts/engine/hearts.ts`**: 4-seat dealing, cycling pass directions (`left`/`right`/`across`/`none`), legal-play enforcement (`2♣` lead, hearts broken, trick 1 no-penalty), Ace-high trick evaluation, AI, and Shoot the Moon scoring.
- **`game2048/engine/game2048.ts`**: Single-merge-per-turn sliding across `3×3`/`4×4`/`5×5`, stuck check, and corner/smoothness heuristic.
- **`gemswap/engine/gemswap.ts`**: Match-3 cascade engine returning FX metadata (`clearedCells`, `laserRows`, `laserCols`, `rainbowOrigin`, `rainbowTargets`, `spawnedKeys`) powering particles, beams, lightning arcs, shake, and confetti.
- **`sudoku/engine/sudoku.ts`**: Randomized backtracking solution generator + MRV `countSolutions(limit=2)` ensuring unique solvability, conflict detector, and easiest-cell hints.

## 4. Persistence Schema (`localStorage`)

All offline records stay strictly on-device under prefix `cgh_v1_`:

| Key | Purpose |
| --- | --- |
| `cgh_v1_lang` | Active language (`'zhTW' \| 'en'`) |
| `cgh_v1_muted` | Global mute flag (`boolean`) |
| `cgh_v1_lianliankan_records` | Difficulty × timed/relaxed records + `highestCampaignStage` |
| `cgh_v1_gomoku_records` | AI win/loss/draw per difficulty + local 2P count |
| `cgh_v1_othello_records` | AI win/loss/draw per difficulty + local 2P count |
| `cgh_v1_memory_records` | Best moves, fastest time, wins per size |
| `cgh_v1_minesweeper_records` | Fastest time, wins, played per difficulty |
| `cgh_v1_solitaire_records` | Best score, best time, wins per draw mode (`draw1` / `draw3`) |
| `cgh_v1_freecell_records` | Best moves, best time, wins |
| `cgh_v1_spider_records` | Best score, wins per difficulty (`1suit` / `2suit` / `4suit`) |
| `cgh_v1_hearts_records` | Wins, played, best (lowest) winning score, moon shots |
| `cgh_v1_game2048_records` | Best score, max tile, wins per grid size |
| `cgh_v1_gemswap_records` | Best score, max combo, wins per difficulty |
| `cgh_v1_gemswap_reduced_fx` | Persisted Reduced FX / 精簡特效 preference (`boolean`) |
| `cgh_v1_sudoku_records` | Fastest clear time, wins, played per difficulty |

## 5. Online Multiplayer Architecture (`v0.5.1`)

- **Project**: `classic-game-hub-7fa8f` (`billingEnabled: false`, Spark free tier), Firestore Native `(default)` in `asia-east2` (Hong Kong, `freeTier: true`), Web App ID `1:393117603283:web:738d4ca4308fe176d9cb26`.
- **Collections** (defined in `firebase-blueprint.json`, protected by `firestore.rules`):
  - `/gomokuRooms/{roomCode}` + immutable `/moves/{moveIndex}` (`next.moveCount < 225` enforced when staying `active`)
  - `/llkRooms/{roomCode}` + `/players/{uid}` + immutable `/clears/{uid}_{clearIndex}` (with `shufflesBefore`) + immutable `/attacks/{fromUid}_{seq}`
  - `/othelloRooms/{roomCode}` + immutable `/moves/{turnIndex}` (`lastMoveBy`, `+20/-19` flip bounds)
  - `/memoryRooms/{roomCode}` + immutable `/turns/{turnIndex}` (`matchedMask`, `lastFlipBy`)
  - `/mineFlagsRooms/{roomCode}` + immutable `/moves/{moveIndex}` (`revealedMask`, `lastMoveBy`)
- **Security Posture**: Independently audited (`firebase-rules-auditor` v0.5.1 R5: **4/5**, ruleset `72e90dda-adc0-4e39-9de8-04598ad817f0`). Zero unauthenticated access, zero PII stored or logged, atomic room/log creation, dedicated cooldowns, unified terminal `completed`/`void`/`disputed` rejection & active-dispute flow across all 5 games, `liveVerifyPending` async race guards with primitive effect deps & retries, authoritative `fetchLlkPlayers` verification & timeout settlement, fail-closed `missing_timestamp` replay check, and two-party `pending_outcome` replay verification (including LLK `'cleared'` and `'timeout'` clear prefixes with `bombsUsed` + 10s combo-continuity ceiling on both bomb and non-bomb clears + 8s client headroom + shuffle timestamp ordering).
- **Prototype Caveat**: Under Spark client-direct rules with no backend Admin SDK, `llkRooms`, `memoryRooms`, and `mineFlagsRooms` expose `seed` to room participants for local rendering and replay verification. Intended strictly for casual friend play only; move hidden state and authoritative adjudication to Cloud Functions / Durable Objects before broad public or ranked launch.
- See [MULTIPLAYER_FEASIBILITY.md](MULTIPLAYER_FEASIBILITY.md) for the feasibility study and trade-offs.
