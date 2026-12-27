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
- **[README.md](README.md)** — Bilingual overview of all 19 offline classic games, 10 MSN Classics, 13 2P games, lobby 2P toggle, PWA install guide, and scripts.
- **[CONTRIBUTING.md](CONTRIBUTING.md)** — Collaborator workflow, coding/icon/PWA standards, and adding new games.
- **[PROGRESS.md](PROGRESS.md)** — Live milestone tracker, QA status, deployment metadata, and roadmap.
- **[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)** — Platform registry, shared card/RNG/room infrastructure, PWA Workbox caching, game engines, and storage keys.
- **[docs/MULTIPLAYER_FEASIBILITY.md](docs/MULTIPLAYER_FEASIBILITY.md)** — Online 2P feasibility report & zero-billing Firebase Spark implementation record.

## Critical Codebase Invariants
1. **Extensible Hub Registry (`src/platform/registry.ts`)**: All **19** playable games (`lianliankan`, `gomoku`, `othello`, `checkers`, `connect4`, `tictactoe`, `gobblet`, `backgammon`, `battleship`, `hexic`, `memory`, `minesweeper`, `solitaire`, `freecell`, `spider`, `hearts`, `game2048`, `gemswap`, `sudoku`) live inside `GAME_REGISTRY` with unique `id` and `route`, loaded via `React.lazy`.
   - `windowsClassic: true`: **5** (`minesweeper`, `solitaire`, `freecell`, `spider`, `hearts`).
   - `msnClassic: true`: **10** (`othello`, `checkers`, `connect4`, `tictactoe`, `backgammon`, `battleship`, `hexic`, `minesweeper`, `solitaire`, `gemswap`).
   - `twoPlayer: true`: **13** (`lianliankan`, `gomoku`, `othello`, `checkers`, `connect4`, `tictactoe`, `gobblet`, `backgammon`, `battleship`, `hexic`, `memory`, `minesweeper`, `gemswap`).
   - `App.tsx` never imports game components directly. Every card `<article>` (including featured Lianliankan) includes `data-testid="game-card-${game.id}"`.
2. **100% Offline-Ready PWA (`vite-plugin-pwa`)**:
   - Never add external CDN `<link>` or `<script>` URLs (fonts, icons, scripts) that could break offline mode.
   - `workbox.globPatterns` must cover `**/*.{js,css,html,svg,png,ico,webmanifest}` and keep `navigateFallbackDenylist: [/^\/__/]` for Firebase Auth/OAuth reserved routes.
   - Keep Firebase SDK imports strictly inside `src/platform/online/` and lazy-loaded `*OnlineView.tsx` components so `dist/assets/index-*.js` contains zero Firebase code (`MAIN_BUNDLE_CLEAN`) and solo offline mode stays instant.
   - Keep `virtual:pwa-register` aliased to `src/test/pwaRegisterMock.ts` in `vitest.config.ts`.
3. **Pure Game Engines, Shared PRNG & Shared Card Deck**: All board generation, AI, solver, replay verification, and rule logic under `src/games/<id>/engine/`, `src/platform/rng.ts` (`createSeededRng`, `deriveStepRng`), `src/platform/cards/deck.ts`, and `src/platform/online/roomCode.ts` must remain 100% pure and React-free with unit tests.
4. **No Percentage Padding on Tiles**: Never use CSS percentage padding (`p-[8%]`) on grid/positioned tiles because percentages resolve against the containing block width; compute px/rem padding instead.
5. **Collision-Free Flat SVG Icons & Thumbnails**: Every SVG icon, card face, and lobby thumbnail uses pure flat primitives with **zero `<defs>` IDs**.
6. **Lianliankan Specifics**: Playable cell `(r, c)` maps to padded `(r + 1, c + 1)`; `shuffleBoard()` constructively avoids deadlocks whenever `>= 2` tiles remain; `createSeededRng(seed)` (re-exported from `src/platform/rng.ts`) and `deriveLlkShuffleRng(seed, clearIndex, step)` provide deterministic Mulberry32 generation and Mode A online replay verification (`shufflesBefore`, `bombsUsed`).
7. **React StrictMode Safety**: Never trigger audio (`play*`), confetti, or `localStorage` writes inside React `setState` updater callbacks.
8. **Bilingual Parity**: Every user-facing string supports both `zhTW` (default) and `en`.
9. **On-Device Privacy, Zero Billing & Audited Rules**: All offline scores stay in browser `localStorage` (`cgh_v1_*`). All 13 online 2P modes share **8 Firestore room collections** (`gomokuRooms`, `llkRooms`, `othelloRooms`, `memoryRooms`, `mineFlagsRooms`, `boardRooms`, `battleshipRooms`, `raceRooms`) strictly on unbilled Spark project `classic-game-hub-7fa8f` (`billingEnabled: false`, `asia-east2`), terminate disputes in `completed`/`void`/`disputed`, and enforce `isValidRoomCode(roomCode)` on every `allow get`. Seed-based rooms (`llkRooms`, `memoryRooms`, `mineFlagsRooms`, Backgammon, Hexic, Gem Swap) are casual friend-play prototypes (`seed` is participant-visible). Never touch billed projects (e.g., `project-for-ray`), never write or log user emails, keep Firestore functions `<= 10` `let` bindings (no `?:`, `math.abs`, or `if true`), and always re-audit `firestore.rules` with `firebase-rules-auditor` (score `>= 4/5`) before releasing via `gcloud alpha firebase security-rules release`.
10. **Mobile Overflow Guard**: Keep `document.documentElement.scrollWidth <= window.innerWidth` at `390px`. Wide boards/tables must use `max-w-full overflow-x-auto`.
11. **2P Usable-Tool Visual Cues**: Keep `LlkDisruptToolbar.tsx` and `PowerUpDock.tsx` Firebase-free (type-only imports allowed). Tool animations (`.tool-ready-*`, `.tool-ready-sheen-layer`, `.animate-tool-unlock` in `src/index.css`) must include `@media (prefers-reduced-motion: reduce)` static fallbacks and toggle `data-tool-ready="true" | "false"`.

## Common Commands
- `npm run dev` — Start Vite dev server
- `npm test` — Run Vitest unit & component suites (`vitest run`)
- `npm run build` — Type-check (`tsc -b`), build bundle (`vite build`), and generate Workbox SW (`dist/sw.js`)
- `npm run preview` — Serve production build with live Service Worker for offline QA

## Recipe: Adding a New Game
1. Create `src/games/<game-id>/` with `engine/`, `storage/records.ts`, `<Game>Thumbnail.tsx`, and `<Game>Game.tsx` implementing `GameShellProps` (plus default export).
2. Add `<game-id>` to `GameId` in `src/platform/types.ts`.
3. Add lazy import and `GameManifest` entry in `GAME_REGISTRY` (`src/platform/registry.ts`), setting `windowsClassic`, `msnClassic`, and `twoPlayer` flags accurately.
4. For Online 2P, reuse `boardRoomService.ts` (turn-based board), `raceRoomService.ts` (120s seeded score race), or create a dedicated service + update `firestore.rules` & `firebase-blueprint.json` + re-audit `>= 4/5`.
5. Add unit tests under `src/games/<game-id>/engine/*.test.ts` and update `src/platform/registry.test.ts`.
6. Run `npm test && npm run build` and verify the new chunk appears in `dist/sw.js` precache manifest.
7. Update `README.md`, `PROGRESS.md`, `docs/ARCHITECTURE.md`, and `AGENTS.md`.
