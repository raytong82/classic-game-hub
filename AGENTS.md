---
description: AI agent guidelines for classic-game-hub — commit/push rules, clarification rules, codebase invariants, PWA rules, and recipes.
---

# GitHub Commit & Push Rule

At the end of every coding or content task in this repository:

1. **Verify First**: Ensure `npm test` and `npm run build` pass, verify `dist/sw.js` precaches all built assets when changing routes/games, and run live browser verification (desktop, mobile, and offline when touching PWA/shell).
2. **Keep the Diff Clean**: Check `git status --short`. Never commit temporary scratch scripts, `dist/`, `node_modules/`, secrets, or `.tsbuildinfo` caches.
3. **Always Commit & Push**: Stage all intended files, write a clear commit message, and push to `origin main` (or the active feature branch). Do not leave verified changes unpushed unless explicitly asked.
4. **Report Clearly**: Verify `git status --short` is clean after pushing, and include the commit hash and pushed branch in your final summary.

---

# Request Review & Clarification Rule

Before implementing any change:

1. **Prompt When Unclear**: If requirements, UX trade-offs, multiplayer architecture, or visual styles are ambiguous, clarify with the user before making assumptions.
2. **Update Docs Together**: Whenever adding a game, changing rules/storage schemas, or altering workflows, update `README.md`, `PROGRESS.md`, `docs/ARCHITECTURE.md`, and `AGENTS.md`.

---

# AI-Assisted Development Reference

## Key Entry Docs
- **[README.md](README.md)** — Bilingual overview of all 7 offline classic games, PWA install guide, and scripts.
- **[CONTRIBUTING.md](CONTRIBUTING.md)** — Collaborator workflow, coding/icon/PWA standards, and adding new games.
- **[PROGRESS.md](PROGRESS.md)** — Live milestone tracker, QA status, deployment metadata, and roadmap.
- **[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)** — Platform registry, PWA Workbox caching, game engines, and storage keys.
- **[docs/MULTIPLAYER_FEASIBILITY.md](docs/MULTIPLAYER_FEASIBILITY.md)** — Lianliankan 2-player online technical feasibility report.

## Critical Codebase Invariants
1. **Extensible Hub Registry (`src/platform/registry.ts`)**: All **7** playable games (`lianliankan`, `gomoku`, `memory`, `minesweeper`, `game2048`, `gemswap`, `sudoku`) live inside `GAME_REGISTRY` with unique `id` and `route`, loaded via `React.lazy`. `App.tsx` never imports game components directly.
2. **100% Offline-Ready PWA (`vite-plugin-pwa`)**:
   - Never add external CDN `<link>` or `<script>` URLs (fonts, icons, scripts) that could break offline mode.
   - `workbox.globPatterns` must cover `**/*.{js,css,html,svg,png,ico,webmanifest}` so lazy-loaded game chunks are precached and work offline even if never opened while online.
   - Keep `virtual:pwa-register` aliased to `src/test/pwaRegisterMock.ts` in `vitest.config.ts`.
3. **Pure Game Engines**: All board generation, AI, solver, and rule logic under `src/games/<id>/engine/` must remain 100% pure and React-free with unit tests.
4. **No Percentage Padding on Tiles**: Never use CSS percentage padding (`p-[8%]`) on grid/positioned tiles because percentages resolve against the containing block width; compute px/rem padding instead.
5. **Collision-Free Flat SVG Icons & Thumbnails**: Every SVG icon and lobby thumbnail uses pure flat primitives with **zero `<defs>` IDs**.
6. **Lianliankan Specifics**: Playable cell `(r, c)` maps to padded `(r + 1, c + 1)`; `shuffleBoard()` constructively avoids deadlocks whenever `>= 2` tiles remain.
7. **React StrictMode Safety**: Never trigger audio (`play*`), confetti, or `localStorage` writes inside React `setState` updater callbacks.
8. **Bilingual Parity**: Every user-facing string supports both `zhTW` (default) and `en`.
9. **100% On-Device Privacy**: All scores and settings stay in browser `localStorage` (`cgh_v1_*`). No login or backend required for offline games.
10. **Mobile Overflow Guard**: Keep `document.documentElement.scrollWidth <= window.innerWidth` at `390px`. Wide grids (like `16×16` Minesweeper) must use `max-w-full overflow-x-auto`.

## Common Commands
- `npm run dev` — Start Vite dev server
- `npm test` — Run Vitest unit & component suites (`vitest run`)
- `npm run build` — Type-check (`tsc -b`), build bundle (`vite build`), and generate Workbox SW (`dist/sw.js`)
- `npm run preview` — Serve production build with live Service Worker for offline QA

## Recipe: Adding a New Game
1. Create `src/games/<game-id>/` with `engine/`, `storage/records.ts`, `<Game>Thumbnail.tsx`, and `<Game>Game.tsx` implementing `GameShellProps` (plus default export).
2. Add `<game-id>` to `GameId` in `src/platform/types.ts`.
3. Add lazy import and `GameManifest` entry in `GAME_REGISTRY` (`src/platform/registry.ts`).
4. Add unit tests under `src/games/<game-id>/engine/*.test.ts` and update `src/platform/registry.test.ts`.
5. Run `npm test && npm run build` and verify the new chunk appears in `dist/sw.js` precache manifest.
6. Update `README.md`, `PROGRESS.md`, `docs/ARCHITECTURE.md`, and `AGENTS.md`.
