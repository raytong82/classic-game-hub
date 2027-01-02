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
- **[README.md](README.md)** — Bilingual overview of all 34 offline classic games, 12 MSN Classics, 6 Windows Classics, 24 2P games, lobby search/favorites/recent, zero-movement FX, zero-scroll layout, lobby 2P toggle, PWA install/update guide, and scripts.
- **[CONTRIBUTING.md](CONTRIBUTING.md)** — Collaborator workflow, coding/icon/PWA standards, and adding new games.
- **[PROGRESS.md](PROGRESS.md)** — Live milestone tracker, QA status, deployment metadata, and roadmap.
- **[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)** — Platform registry, shared card/RNG/layout/room infrastructure, PWA Workbox caching, game engines, and storage keys.
- **[docs/MULTIPLAYER_FEASIBILITY.md](docs/MULTIPLAYER_FEASIBILITY.md)** — Online 2P feasibility report & zero-billing Firebase Spark implementation record.

## Critical Codebase Invariants
1. **Extensible Hub Registry (`src/platform/registry.ts`)**: All **34** playable games (`lianliankan`, `gomoku`, `othello`, `checkers`, `connect4`, `tictactoe`, `gobblet`, `backgammon`, `battleship`, `hexic`, `memory`, `minesweeper`, `solitaire`, `freecell`, `spider`, `hearts`, `game2048`, `gemswap`, `sudoku`, `tetris`, `dotsboxes`, `banqi`, `mahjong`, `bigtwo`, `bubbleshooter`, `mastermind`, `chess`, `xiangqi`, `yahtzee`, `chinesecheckers`, `sliding15`, `snake`, `nonogram`, `breakout`) live inside `GAME_REGISTRY` with unique `id` and `route`, loaded via `React.lazy`.
   - `windowsClassic: true`: **6** (`minesweeper`, `solitaire`, `freecell`, `spider`, `hearts`, `mahjong`).
   - `msnClassic: true`: **12** (`othello`, `checkers`, `connect4`, `tictactoe`, `backgammon`, `battleship`, `hexic`, `minesweeper`, `solitaire`, `gemswap`, `dotsboxes`, `bubbleshooter`).
   - `twoPlayer: true`: **24** (`lianliankan`, `gomoku`, `othello`, `checkers`, `connect4`, `tictactoe`, `gobblet`, `backgammon`, `battleship`, `hexic`, `memory`, `minesweeper`, `freecell`, `gemswap`, `sudoku`, `tetris`, `dotsboxes`, `banqi`, `mastermind`, `chess`, `xiangqi`, `yahtzee`, `chinesecheckers`, `sliding15`).
   - `App.tsx` never imports game components directly. Every card `<article>` (including featured Lianliankan) includes `data-testid="game-card-${game.id}"`.
2. **100% Offline-Ready PWA (`vite-plugin-pwa`)**:
   - Never add external CDN `<link>` or `<script>` URLs (fonts, icons, scripts) that could break offline mode.
   - `workbox.globPatterns` must cover `**/*.{js,css,html,svg,png,ico,webmanifest}` and keep `navigateFallbackDenylist: [/^\/__/]` for Firebase Auth/OAuth reserved routes.
   - Keep Firebase SDK imports strictly inside `src/platform/online/` and lazy-loaded `*OnlineView.tsx` components so `dist/assets/index-*.js` contains zero Firebase code (`MAIN_BUNDLE_CLEAN`) and solo offline mode stays instant.
   - Keep `virtual:pwa-register` aliased to `src/test/pwaRegisterMock.ts` in `vitest.config.ts`.
3. **Pure Game Engines, Shared PRNG & Shared Card Deck**: All board generation, AI, solver, replay verification, and rule logic under `src/games/<id>/engine/`, `src/platform/rng.ts` (`createSeededRng`, `deriveStepRng`), `src/platform/cards/deck.ts`, and `src/platform/online/roomCode.ts` must remain 100% pure and React-free with unit tests.
4. **No Percentage Padding on Tiles**: Never use CSS percentage padding (`p-[8%]`) on grid/positioned tiles because percentages resolve against the containing block width; compute px/rem padding instead.
5. **Collision-Free Flat SVG Icons & Thumbnails**: Every SVG icon, card face, Mahjong tile (`MahjongTileSvg.tsx`), and lobby thumbnail uses pure flat primitives with **zero `<defs>` / `<linearGradient>` / `<radialGradient>` / `<filter>`**.
6. **Lianliankan Specifics**: Playable cell `(r, c)` maps to padded `(r + 1, c + 1)`; `shuffleBoard()` constructively avoids deadlocks whenever `>= 2` tiles remain; `createSeededRng(seed)` (re-exported from `src/platform/rng.ts`) and `deriveLlkShuffleRng(seed, clearIndex, step)` provide deterministic Mulberry32 generation and Mode A online replay verification (`shufflesBefore`, `bombsUsed`). All 60 icons pair distinct silhouettes with `frameAccent` colors and `TileCornerMark` (`dot`/`diamond`/`tri`/`bar`).
7. **React StrictMode Safety**: Never trigger audio (`play*`), confetti, `localStorage` writes, or race `syncRaceMove` queue calls inside React `setState` updater callbacks.
8. **Bilingual Parity**: Every user-facing string supports both `zhTW` (default) and `en`.
9. **On-Device Privacy, Zero Billing & Audited Rules**: All offline scores stay in browser `localStorage` (`cgh_v1_*`). All **24** online 2P modes share **8 Firestore room collections** (`gomokuRooms`, `llkRooms`, `othelloRooms`, `memoryRooms`, `mineFlagsRooms`, `boardRooms`, `battleshipRooms`, `raceRooms`) strictly on unbilled Spark project `classic-game-hub-7fa8f` (`billingEnabled: false`, `asia-east2`), terminate disputes in `completed`/`void`/`disputed`, include 20s `pending_outcome` stall-void fallbacks on turn-based collections, and enforce `isValidRoomCode(roomCode)` on every `allow get`. `boardRooms` uses Firebase Auth UIDs (`room.p1Id`/`room.p2Id`) for `pendingWinner`/`winner`. Seed-based rooms are casual friend-play prototypes (`seed` is participant-visible). Never touch billed projects (e.g., `project-for-ray`), never write or log user emails, keep Firestore functions `<= 10` `let` bindings (no `?:`, `math.abs`, or `if true`), and always re-audit `firestore.rules` with `firebase-rules-auditor` (score `>= 4/5`) before releasing via `gcloud alpha firebase security-rules release`.
10. **Mobile Zero-Scroll (`100dvh`), Finger Gestures & Landscape Prompt**: Every active game view must fit cleanly with zero vertical or horizontal scrolling (`scrollHeight <= innerHeight + 2` and `scrollWidth <= innerWidth + 2`) at `1280×800`, `390×844`, and `375×667`. Use `useContainerSize` (`{ ref, width, height, size }`) and add dismissible `<LandscapeHintBar gameId="..." />` on wide games in narrow portrait viewports. Every keyboard-controlled game must also support direct mobile finger gestures (`touch-none`, pointer capture, swipe/drag/tap) without relying on keyboard input.
11. **Dual-Host Subpath Routing (`src/platform/basePath.ts`)**: Keep `vite.config.ts`, `App.tsx`, and `buildInviteUrl` subpath-aware via `VITE_BASE_PATH` / `import.meta.env.BASE_URL` so the app deploys cleanly to both Vercel (`/`) and GitHub Pages (`/classic-game-hub/` via `.github/workflows/deploy-pages.yml`).
12. **Save & Resume on Exit (`src/platform/sessionSave.ts`, `ExitGameModal.tsx`)**: All 34 games register with `useGameSessionSave` so leaving mid-game prompts Save & Exit (`cgh_v1_save_<gameId>` + lobby `可繼續 / Resume` badge) vs Reset & Exit vs Keep Playing; finished games and explicit restarts clear the saved snapshot.
13. **Zero-Movement FX Invariant**: Visual effects on interactive controls, tiles, pieces, and tools may ONLY use glow, shadow, border color, brightness, or opacity (`prefers-reduced-motion` static fallbacks supported). NEVER add hover/active/hint/match `translate-y`, `scale-*`, `animate-bounce`, `animate-ping`, or `border-b-4` shifts that move components during timed competition. Keep `LlkDisruptToolbar.tsx` and `PowerUpDock.tsx` Firebase-free (type-only imports allowed) and toggle `data-tool-ready="true" | "false"`.

## Common Commands
- `npm run dev` — Start Vite dev server
- `npm test` — Run Vitest unit & component suites (`vitest run`)
- `npm run build` — Type-check (`tsc -b`), build bundle (`vite build`), and generate Workbox SW (`dist/sw.js`). Always run `tsc -b` (not bare `npx tsc --noEmit`, since root `tsconfig.json` uses project references).
- `npm run preview` — Serve production build with live Service Worker for offline QA

## Recipe: Adding a New Game
1. Create `src/games/<game-id>/` with `engine/`, `storage/records.ts`, `<Game>Thumbnail.tsx`, and `<Game>Game.tsx` implementing `GameShellProps` (plus default export). Ensure zero-scroll `100dvh` layout and zero-movement FX.
2. Add `<game-id>` to `GameId` in `src/platform/types.ts`.
3. Add lazy import and `GameManifest` entry in `GAME_REGISTRY` (`src/platform/registry.ts`), setting `windowsClassic`, `msnClassic`, and `twoPlayer` flags accurately.
4. For Online 2P, reuse `boardRoomService.ts` (turn-based board), `raceRoomService.ts` (120s seeded score race, **1-indexed `moveIndex` `1..300`**), or create a dedicated service + update `firestore.rules` & `firebase-blueprint.json` + re-audit `>= 4/5`.
5. Add unit tests under `src/games/<game-id>/engine/*.test.ts` and update `src/platform/registry.test.ts`.
6. Run `npm test && npm run build` and verify the new chunk appears in `dist/sw.js` precache manifest.
7. Update `README.md`, `PROGRESS.md`, `docs/ARCHITECTURE.md`, `CONTRIBUTING.md`, `docs/MULTIPLAYER_FEASIBILITY.md`, and `AGENTS.md`.
