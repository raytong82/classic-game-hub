# Architecture Overview

## 1. Platform Layer (`src/platform/`, `src/components/`)

The application separates the **host game hub** from **individual game modules** so additional games can be plugged in without rewriting routing, audio, header chrome, or i18n.

```mermaid
flowchart TD
  App["App.tsx (History Router)"] --> Header["AppHeader"]
  App --> Lobby["GameHubView"]
  App --> Active["Active Game Component (GameShellProps)"]
  Lobby --> Registry["src/platform/registry.ts"]
  App --> Registry
  Registry --> LLK["LianliankanGame"]
  LLK --> Engine["Pure Engine (pathfinder / board / shift)"]
  LLK --> Icons["SVG Icon Packs (3 x 20)"]
  LLK --> Records["LocalStorage Records Store"]
```

- **`registry.ts`**: Single source of truth listing playable `GameManifest` entries and `UPCOMING_GAMES` roadmap previews.
- **`i18n.ts`**: Typed bilingual dictionary (`zhTW` default, `en` alternate) persisted in `cgh_v1_lang`.
- **`audio.ts`**: Shared lazy `AudioContext` manager generating procedural tones (Safari-safe unlock, mute stored in `cgh_v1_muted`).
- **`storage.ts`**: Exception-safe `localStorage` helpers handling SSR/quota/corrupt JSON gracefully.

## 2. Lianliankan Pure Engine (`src/games/lianliankan/engine/`)

All gameplay rules are pure, deterministic (accepting an optional `rng` for testing), and free of React imports.

### 2.1 Padded Pathfinding (`pathfinder.ts`)
- A playable board of size `rows × cols` is evaluated inside a virtual padded grid of `(rows + 2) × (cols + 2)`.
- Playable cell `(r, c)` maps to padded `(r + 1, c + 1)`.
- Outer border cells (`r = 0`, `r = rows + 1`, `c = 0`, `c = cols + 1`) are always treated as empty, allowing classic QQ wrap-around paths.
- `findGeometricPath(board, a, b)` checks:
  1. **0-turn** straight line (horizontal/vertical clear segment)
  2. **1-turn** L-shape (two candidate corners)
  3. **2-turn** scanlines across all padded rows `0..rows+1` and columns `0..cols+1`
- Candidates are ranked by minimum turn count, then shortest Manhattan polyline length.
- `findBestHintPair(board)` selects the cleanest valid move across icon groups.
- `findBombPair(board)` prefers a matching pair that is currently **unconnectable** (falling back to any matching pair).

### 2.2 Board Generation & Deadlock-Free Shuffle (`board.ts`)
- `createBoard(rows, cols, iconIds, rng)` enforces an even cell count, builds balanced pairs, Fisher-Yates shuffles, and guarantees at least one valid opening move.
- `shuffleBoard(board, rng)` keeps `null` cells in place and permutes only occupied slots.
- After up to 30 random retries, if a sparse layout still deadlocks, `ensurePlayableSwap()` locates two occupied coordinates that can geometrically connect in `<= 2` turns and swaps a matching icon into the second coordinate — guaranteeing solvability whenever `>= 2` tiles remain.

### 2.3 Classic Shift / Gravity Engine (`shift.ts`)
`applyBoardShift(board, mode)` returns a new immutable board supporting all 7 QQ rules:
- `none`: tiles remain fixed
- `down` / `up`: column compaction toward bottom / top
- `left` / `right`: row compaction toward left / right
- `split-vertical`: upper half compacts up, lower half compacts down
- `center-horizontal`: left half compacts rightward, right half compacts leftward

## 3. UI Coordinate Alignment

In `GameBoard.tsx` and `ConnectionOverlay.tsx`:
- `ResizeObserver` calculates `tileSize` (px) so `(cols + 1) * tileSize` × `(rows + 1) * tileSize` fits the viewport cleanly (clamped `26px`–`64px`).
- Playable tile `(r, c)` sits at pixel origin `((0.5 + c) * tileSize, (0.5 + r) * tileSize)`, placing its center at `((c + 1) * tileSize, (r + 1) * tileSize)`.
- Outer border tracks render at:
  - `pc = 0` → `x = 0.25 * tileSize`
  - `pc = cols + 1` → `x = (cols + 0.75) * tileSize`
  - `pr = 0` → `y = 0.25 * tileSize`
  - `pr = rows + 1` → `y = (rows + 0.75) * tileSize`

This ensures outer-perimeter lightning lines and golden hint paths remain centered in the outer margin with zero clipping.

## 4. Icon Packs (`src/games/lianliankan/icons/`)
- 3 packs × 20 icons = 60 flat vector SVG definitions (`classic`, `animals`, `symbols`).
- Pure vector primitives with zero `<defs>` IDs prevent ID conflicts when up to 96 tiles render concurrently.
- `resolveIconDef(iconId, activePack)` falls back to slot-index mapping across packs so players can switch themes mid-game without rebuilding the board.

## 5. Persistence Schema (`localStorage`)

| Key | Purpose |
| --- | --- |
| `cgh_v1_lang` | Active language (`'zhTW' \| 'en'`) |
| `cgh_v1_muted` | Global mute flag (`boolean`) |
| `cgh_v1_lianliankan_records` | Per-difficulty (`easy`/`normal`/`hard` × `timed`/`relaxed`) best score, fastest clear time, max combo, win/play counts, and `highestCampaignStage` |
