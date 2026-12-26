---
description: AI agent guidelines for classic-game-hub — commit/push rules, clarification rules, codebase invariants, and recipes.
---

# GitHub Commit & Push Rule

At the end of every coding or content task in this repository:

1. **Verify First**: Ensure `npm test` and `npm run build` pass, plus live browser verification for UI changes, before committing.
2. **Keep the Diff Clean**: Check `git status --short`. Never commit temporary scratch scripts, `dist/`, `node_modules/`, secrets, or `.tsbuildinfo` caches.
3. **Always Commit & Push**: Stage all intended files, write a clear commit message, and push to `origin main` (or the active feature branch). Do not leave verified changes unpushed unless explicitly asked.
4. **Report Clearly**: Verify `git status --short` is clean after pushing, and include the commit hash and pushed branch in your final summary. If `git push` fails with `HTTP 403` (e.g., Antigravity "Request Review" mode) or auth/remote rejection, leave the commit ready locally and report the exact error.

---

# Request Review & Clarification Rule

Before implementing any change:

1. **Prompt When Unclear**: If requirements, UX trade-offs, difficulty balance, or visual styles are ambiguous, clarify with the user before making assumptions.
2. **Update Docs Together**: Whenever adding a game, changing rules/storage schemas, or altering workflows, update `README.md`, `PROGRESS.md`, `docs/ARCHITECTURE.md`, and `AGENTS.md`.

---

# AI-Assisted Development Reference

## Key Entry Docs
- **[README.md](README.md)** — Bilingual overview, features, controls, scripts, and Vercel deployment setup.
- **[CONTRIBUTING.md](CONTRIBUTING.md)** — Collaborator workflow, coding standards, icon pack rules, and adding new games.
- **[PROGRESS.md](PROGRESS.md)** — Live milestone tracker, QA status, deployment metadata, and upcoming roadmap.
- **[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)** — Platform registry architecture, Lianliankan pathfinding, shift engine, and persistence.

## Critical Codebase Invariants
1. **Extensible Hub Registry (`src/platform/registry.ts`)**: Playable games live inside `GAME_REGISTRY` with unique `id` and `route`. `App.tsx` never imports game components directly.
2. **Pure Game Engines**: All board generation, pathfinding (`<= 2` turns with padded outer border), deadlock recovery, and shift logic in `src/games/lianliankan/engine/` must remain 100% pure and React-free.
3. **Outer-Border Coordinate Alignment**: Playable cell `(r, c)` maps to padded coordinate `(r + 1, c + 1)`. Outer border tracks occupy `0` and `rows + 1` / `cols + 1`. Keep `GameBoard.tsx` and `ConnectionOverlay.tsx` aligned on the `(cols + 1) * tileSize` × `(rows + 1) * tileSize` stage.
4. **Constructive Deadlock-Free Shuffle**: `shuffleBoard()` preserves empty cells (`null`) and guarantees at least one valid move whenever `>= 2` tiles remain via a constructive geometric fallback swap.
5. **Collision-Free Flat SVG Icons**: Up to 96 tiles mount simultaneously (`8×12` Hard mode). Every icon in `src/games/lianliankan/icons/` uses pure flat SVG primitives (`viewBox="0 0 48 48"`) with **zero `<defs>` IDs**.
6. **React StrictMode Safety**: Never trigger audio (`play*`), confetti, or `localStorage` writes inside React `setState` updater callbacks.
7. **Bilingual Parity**: Every user-facing label must exist in both `zhTW` (default) and `en` in `src/platform/i18n.ts` or `LocalizedText` objects.
8. **100% On-Device Privacy**: All scores, settings, and stats stay in browser `localStorage` (`cgh_v1_*`). No backend or sign-in required.

## Common Commands
- `npm run dev` — Start Vite dev server
- `npm test` — Run Vitest unit & component suites (`vitest run`)
- `npm run build` — Type-check (`tsc -b`) and build production bundle (`vite build`)
- `npm run preview` — Preview built bundle locally

## Recipe: Adding a New Game
1. Create a folder `src/games/<game-id>/` with pure logic under `engine/`, storage helpers under `storage/`, thumbnail `<Game>Thumbnail.tsx`, and root component `<Game>Game.tsx` implementing `GameShellProps`.
2. Add the new `GameId` to `GameId` union in `src/platform/types.ts`.
3. Register its `GameManifest` entry in `GAME_REGISTRY` (`src/platform/registry.ts`) and remove it from `UPCOMING_GAMES` if listed there.
4. Add bilingual strings to `src/platform/i18n.ts`.
5. Add unit/component tests and update `PROGRESS.md`, `README.md`, and `docs/ARCHITECTURE.md`.
