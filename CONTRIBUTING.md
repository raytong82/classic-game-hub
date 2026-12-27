# Contributing Guide / 協作指南

Thank you for contributing to **Classic Game Hub (經典小遊戲大廳)**!

## 1. Local Development Setup

**Prerequisites**: Node.js 22+ and npm.

```bash
git clone https://github.com/raytong82/classic-game-hub.git
cd classic-game-hub
npm install
npm run dev
```

Before opening a pull request, verify:

```bash
npm test
npm run build
```

To test **true offline PWA mode** locally (Service Worker runs in production builds):

```bash
npm run build
npm run preview
```

Open the preview URL, wait for the `可離線` / `Offline Ready` badge, then switch browser Network to **Offline** and reload.

## 2. Project Structure

```text
classic-game-hub/
├── .github/workflows/
│   ├── ci.yml                     # PR & branch verification
│   └── deploy-vercel.yml          # Production deploy to Vercel on main
├── docs/
│   ├── ARCHITECTURE.md            # Platform, PWA caching, & engine specs
│   └── MULTIPLAYER_FEASIBILITY.md # Online 2P feasibility & Spark launch record
├── public/                        # favicon.svg, pwa-192x192.png, pwa-512x512.png, apple-touch-icon.png
├── src/
│   ├── components/                # Shared shell UI (AppHeader, GameHubView w/ MSN tab & 2P toggle)
│   ├── platform/                  # registry, rng, i18n, audio, storage, cards/, online/ (Firebase), offline PWA hook, types
│   ├── test/                      # Vitest setup + virtual:pwa-register mock
│   └── games/
│       ├── lianliankan/           # QQ-style Lianliankan + onlineReplay.ts + LlkDisruptToolbar + 60 SVGs + online/
│       ├── gomoku/                # 15×15 Gomoku (AI + Local 2P + online/ 2P)
│       ├── othello/               # MSN Classic: 8×8 Othello / Reversi (AI + Local 2P + online/ 2P)
│       ├── checkers/              # MSN Classic: 8×8 Checkers (forced jumps, kings, AI + Local/Online 2P)
│       ├── connect4/              # MSN Classic: 7×6 Four in a Row (AI + Local/Online 2P)
│       ├── tictactoe/             # MSN Classic: Tic Tac Toe Classic & Infinity FIFO (AI + Local/Online 2P)
│       ├── gobblet/               # Gobblet Gobblers / 奇雞連連 (nesting duel, AI + Local/Online 2P)
│       ├── backgammon/            # MSN Classic: 24-pt Backgammon (seeded dice replay, AI + Local/Online 2P)
│       ├── battleship/            # MSN Classic: 10×10 Battleship (SHA-256 commit-reveal, AI + Local/Online 2P)
│       ├── hexic/                 # MSN Classic: 7×7 Hexic (triad rotate, stars, Solo + Local/Online 120s Race)
│       ├── memory/                # Memory Flip (Solo + Local 2P + online/ 2P, 60 SVGs)
│       ├── minesweeper/           # Windows & MSN Classic: Minesweeper + Flags Local/Online 2P
│       ├── solitaire/             # Windows & MSN Classic: Klondike Solitaire (Draw 1/3, Auto-Complete)
│       ├── freecell/              # Windows Classic: FreeCell (Deal #, supermove, auto-collect)
│       ├── spider/                # Windows Classic: Spider Solitaire (1/2/4 suits, 10 columns)
│       ├── hearts/                # Windows Classic: Hearts (4-player AI, passing, Shoot the Moon)
│       ├── game2048/              # 2048 (3×3, 4×4, 5×5)
│       ├── gemswap/               # MSN Classic: Gem Swap / Bejeweled (FX overhaul + Local 2P + Online 120s Race)
│       └── sudoku/                # Unique-solution 9×9 Sudoku with Notes
├── .firebaserc                    # Binds unbilled Spark project classic-game-hub-7fa8f
├── firebase-applet-config.json    # Firebase Web App SDK config (public client identifiers)
├── firebase-blueprint.json        # Firestore collections & schema blueprint (8 room collections)
├── firestore.rules                # Audited Firestore Security Rules (v0.6.0 R7: 4/5)
├── AGENTS.md                      # AI agent rules & invariants
├── CONTRIBUTING.md                # This guide
├── PROGRESS.md                    # Milestone tracker & roadmap
└── README.md                      # Bilingual project overview
```

## 3. Coding, Icon, Registry & PWA Standards

- **Strict TypeScript**: Keep `strict: true`, `noUnusedLocals`, and `noUnusedParameters` clean.
- **Manifest Flags**: When registering a game in `src/platform/registry.ts`, set `windowsClassic`, `msnClassic`, and `twoPlayer` accurately so lobby filter tabs and the independent `2P Only` toggle always report exact counts.
- **Shared Online Room Services**: Prefer reusing `src/platform/online/boardRoomService.ts` (turn-based boards) or `src/platform/online/raceRoomService.ts` (120s mirrored-seed score races) before adding a new Firestore collection.
- **Offline-First & Lazy Online Rule**: Do not introduce external CDN URLs or require network APIs for core gameplay. Keep Firebase imports strictly inside `src/platform/online/` and lazy `*OnlineView.tsx` chunks. All new JS/CSS/icon chunks must be precached by `vite-plugin-pwa`.
- **Firebase Rules Hygiene**: Keep `firebase-blueprint.json` and `firestore.rules` in lockstep with client services (no ternary `?:`, `math.abs`, or `if true`; max 10 `let` bindings per function). Do not deploy rule changes without an independent audit scoring `>= 4/5`. Never commit secrets or attach billing to the Spark project.
- **Pure Engine Modules**: Put game logic inside `src/games/<id>/engine/` with zero React dependencies and Vitest tests; reuse `src/platform/rng.ts` for deterministic seeded randomness.
- **Bilingual UI**: Always provide both Traditional Chinese (`zhTW`) and English (`en`) strings.
- **SVG Icon Rules**: Pure flat vector primitives, **zero `<defs>` IDs**, crisp bold silhouettes legible on mobile.
- **Storage Prefix**: Prefix all `localStorage` keys with `cgh_v1_` via `src/platform/storage.ts`.
- **Mobile First**: Verify `390×844` has zero horizontal page overflow (`scrollWidth <= innerWidth`).

## 4. GitHub Actions & Vercel Deployment Secrets

`.github/workflows/deploy-vercel.yml` deploys automatically on push to `main` (and via `workflow_dispatch`). Configure these 3 GitHub Actions secrets (**Settings → Secrets and variables → Actions**):

| Secret Name | Value / Location |
| --- | --- |
| `VERCEL_TOKEN` | Vercel Account Settings → Tokens |
| `VERCEL_ORG_ID` | `team_hKPV9aEpAmj6TKXDz9sng5ji` |
| `VERCEL_PROJECT_ID` | `prj_xLCiK5tooDyMetXE8dOJ6rHuy9Cs` |
