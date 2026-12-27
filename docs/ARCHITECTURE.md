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
  Registry --> G1["Lianliankan (+ seeded RNG + 60 SVGs)"]
  Registry --> G2["Gomoku (15x15 AI + Local 2P)"]
  Registry --> G3["Othello (8x8 Alpha-Beta AI + 2P)"]
  Registry --> G4["Memory Flip (reuses 60 SVGs)"]
  Registry --> G5["Minesweeper [Windows]"]
  Registry --> G6["Klondike Solitaire [Windows]"]
  Registry --> G7["FreeCell [Windows]"]
  Registry --> G8["Spider Solitaire [Windows]"]
  Registry --> G9["Hearts 4P [Windows]"]
  Registry --> G10["2048 (3x3 / 4x4 / 5x5)"]
  Registry --> G11["Gem Swap (FX Overhaul)"]
  Registry --> G12["Sudoku (MRV Unique Generator)"]
```

## 2. Full Offline PWA Caching Layer

- Configured in `vite.config.ts` using `vite-plugin-pwa` (Workbox `generateSW`, `registerType: 'autoUpdate'`).
- **Precache Scope**: `globPatterns: ['**/*.{js,css,html,svg,png,ico,webmanifest}']` guarantees EVERY lazy-loaded game chunk (**37 entries / 690.04 KiB**) is cached on install/first load.
- **Navigation Fallback**: `navigateFallback: '/index.html'` with `navigateFallbackDenylist: [/^\/__/]` keeps SPA routes offline-ready while reserving `/__/` for future Firebase integration.
- **No External Dependencies**: Zero external fonts, CDNs, or third-party scripts exist in `index.html` or `src/`.
- **Update Hygiene**: `vercel.json` serves `/sw.js` and `/manifest.webmanifest` with `Cache-Control: public, max-age=0, must-revalidate`.
- **Testing**: `vitest.config.ts` aliases `virtual:pwa-register` to `src/test/pwaRegisterMock.ts`.

## 3. Shared Modules & Game Engine Overview

Shared playing card infrastructure lives in `src/platform/cards/` (`deck.ts` pure deck/PRNG utilities and `PlayingCard.tsx` flat high-contrast UI with optional 4-color styling and compact stacked strip).

Every game under `src/games/<id>/engine/` is pure TypeScript, React-free, and unit-tested:
- **`lianliankan/engine/`**: Padded `<= 2`-turn pathfinder, constructive deadlock-free shuffle, 7 QQ shift rules, and deterministic Mulberry32 `createSeededRng(seed)`.
- **`gomoku/engine/gomoku.ts`**: 4-axis pattern evaluator with 3-difficulty AI (depth-2 alpha-beta on Hard).
- **`othello/engine/othello.ts`**: Legal flip finder, positional/mobility/endgame evaluator, and depth-3 alpha-beta Hard AI.
- **`memory/engine/memory.ts`**: Balanced pair deck reusing the 60 flat SVG icons, star rating, and hint finder.
- **`minesweeper/engine/minesweeper.ts`**: 3×3 safe first-click mine placement, BFS flood-fill, chord reveal, flag toggling, and safe hints.
- **`solitaire/engine/solitaire.ts`**: Draw 1/Draw 3 stock recycling, alternating-color tableau validation, smart tap move, and auto-complete stepper.
- **`freecell/engine/freecell.ts`**: Seeded Deal # generator, supermove capacity formula `(1 + emptyFree) * 2^usableEmptyCascades`, and safe foundation auto-collect.
- **`spider/engine/spider.ts`**: 104-card 1/2/4-suit deal, same-suit movable run checker, empty-column deal guard, and auto K→A run extraction.
- **`hearts/engine/hearts.ts`**: 4-seat dealing, cycling pass directions (`left`/`right`/`across`/`none`), legal-play enforcement (`2♣` lead, hearts broken, trick 1 no-penalty), Ace-high trick evaluation, AI, and Shoot the Moon scoring.
- **`game2048/engine/game2048.ts`**: Single-merge-per-turn sliding across `3×3`/`4×4`/`5×5`, stuck check, and corner/smoothness heuristic.
- **`gemswap/engine/gemswap.ts`**: Match-3 cascade engine returning FX metadata (`clearedCells`, `laserRows`, `laserCols`, `rainbowOrigin`, `rainbowTargets`, `spawnedKeys`) powering particles, beams, lightning arcs, shake, and confetti.
- **`sudoku/engine/sudoku.ts`**: Randomized backtracking solution generator + MRV `countSolutions(limit=2)` ensuring unique solvability, conflict detector, and easiest-cell hints.

## 4. Persistence Schema (`localStorage`)

All records stay strictly on-device under prefix `cgh_v1_`:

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

## 5. Online Multiplayer Plan
See [MULTIPLAYER_FEASIBILITY.md](MULTIPLAYER_FEASIBILITY.md) for the adopted zero-billing Firebase Spark architecture and 3-step setup guide.
