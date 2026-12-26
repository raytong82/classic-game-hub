# Architecture Overview

## 1. Platform Layer (`src/platform/`, `src/components/`)

The host shell decouples navigation, audio, bilingual i18n, offline PWA lifecycle, and game metadata from individual game modules.

```mermaid
flowchart TD
  App["App.tsx (History Router + Suspense)"] --> Header["AppHeader (Offline/Install Badges)"]
  App --> Lobby["GameHubView (Category Filter Grid)"]
  App --> Active["Lazy Game Module (GameShellProps)"]
  App --> PWA["useOfflinePwa() / Workbox SW"]
  Lobby --> Registry["src/platform/registry.ts (7 Games)"]
  App --> Registry
  Registry --> G1["Lianliankan (+ 60 shared SVGs)"]
  Registry --> G2["Gomoku (15x15 AI + Local 2P)"]
  Registry --> G3["Memory Flip (reuses 60 SVGs)"]
  Registry --> G4["Minesweeper (Safe 1st click)"]
  Registry --> G5["2048 (3x3 / 4x4 / 5x5)"]
  Registry --> G6["Gem Swap (Match-3 Cascades)"]
  Registry --> G7["Sudoku (MRV Unique Generator)"]
```

## 2. Full Offline PWA Caching Layer

- Configured in `vite.config.ts` using `vite-plugin-pwa` (Workbox `generateSW`, `registerType: 'autoUpdate'`).
- **Precache Scope**: `globPatterns: ['**/*.{js,css,html,svg,png,ico,webmanifest}']` guarantees EVERY lazy-loaded game chunk is cached on install/first load.
- **Navigation Fallback**: `navigateFallback: '/index.html'` ensures SPA routes such as `/games/sudoku` or `/games/gomoku` reload cleanly in airplane mode.
- **No External Dependencies**: Zero external fonts, CDNs, or third-party scripts exist in `index.html` or `src/`.
- **Update Hygiene**: `vercel.json` serves `/sw.js` and `/manifest.webmanifest` with `Cache-Control: public, max-age=0, must-revalidate`.
- **Testing**: `vitest.config.ts` aliases `virtual:pwa-register` to `src/test/pwaRegisterMock.ts`.

## 3. Game Engine Overview

Every game under `src/games/<id>/engine/` is pure TypeScript, React-free, and unit-tested:
- **`lianliankan/engine/`**: Padded `<= 2`-turn pathfinder, constructive deadlock-free shuffle, and 7 QQ shift rules.
- **`gomoku/engine/gomoku.ts`**: 4-axis pattern evaluator (`5`, open-4, closed-4, open-3, closed-3, open-2, forks) with 3-difficulty AI (depth-2 alpha-beta on Hard).
- **`memory/engine/memory.ts`**: Balanced pair deck reusing the 60 flat SVG icons, star rating, and hint finder.
- **`minesweeper/engine/minesweeper.ts`**: 3×3 safe first-click mine placement, BFS flood-fill, chord reveal, flag toggling, and frontier-preferred safe hints.
- **`game2048/engine/game2048.ts`**: Single-merge-per-turn sliding across `3×3`/`4×4`/`5×5`, stuck check, and corner/smoothness direction heuristic.
- **`gemswap/engine/gemswap.ts`**: No-initial-match generator with guaranteed valid swap, 4-match line blasters, 5/T/L rainbow bombs, cascade loop, and deadlock reshuffle.
- **`sudoku/engine/sudoku.ts`**: Randomized backtracking solution generator + MRV `countSolutions(limit=2)` ensuring unique solvability, conflict detector, and easiest-cell hints.

## 4. Persistence Schema (`localStorage`)

All records stay strictly on-device under prefix `cgh_v1_`:

| Key | Purpose |
| --- | --- |
| `cgh_v1_lang` | Active language (`'zhTW' \| 'en'`) |
| `cgh_v1_muted` | Global mute flag (`boolean`) |
| `cgh_v1_lianliankan_records` | Difficulty × timed/relaxed records + `highestCampaignStage` |
| `cgh_v1_gomoku_records` | AI win/loss/draw per difficulty + local 2P count |
| `cgh_v1_memory_records` | Best moves, fastest time, wins per size |
| `cgh_v1_minesweeper_records` | Fastest time, wins, played per difficulty |
| `cgh_v1_game2048_records` | Best score, max tile, wins per grid size |
| `cgh_v1_gemswap_records` | Best score, max combo, wins per difficulty |
| `cgh_v1_sudoku_records` | Fastest clear time, wins, played per difficulty |

## 5. Online Multiplayer Study
See [MULTIPLAYER_FEASIBILITY.md](MULTIPLAYER_FEASIBILITY.md) for the Lianliankan 2-player online architectural analysis.
