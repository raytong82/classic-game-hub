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
│   ├── components/                # Shared shell UI (AppHeader w/ Update button, GameHubView w/ Search, Favorites, Recent, MSN tab & 2P toggle)
│   ├── platform/                  # registry, lobbyPrefs, rng, i18n, audio, storage, layout/, cards/, online/ (Firebase), offline PWA hook, types
│   ├── test/                      # Vitest setup + virtual:pwa-register mock + v08_engines.test.ts
│   └── games/
│       ├── lianliankan/           # QQ-style Lianliankan + onlineReplay.ts + LlkDisruptToolbar + redesigned 60 SVGs + online/
│       ├── gomoku/                # 15×15 Gomoku (AI + Local 2P + online/ 2P)
│       ├── othello/               # MSN Classic: 8×8 Othello / Reversi (AI + Local 2P + online/ 2P)
│       ├── checkers/              # MSN Classic: 8×8 Checkers (forced jumps, kings, AI + Local/Online 2P)
│       ├── connect4/              # MSN Classic: 7×6 Four in a Row (AI + Local/Online 2P)
│       ├── tictactoe/             # MSN Classic: Tic Tac Toe Classic & Infinity FIFO (AI + Local/Online 2P)
│       ├── gobblet/               # Gobblet Gobblers / 奇雞連連 (nesting duel, AI + Local/Online 2P)
│       ├── backgammon/            # MSN Classic: 24-pt Backgammon (seeded dice replay, AI + Local/Online 2P)
│       ├── battleship/            # MSN Classic: 10×10 Battleship (SHA-256 commit-reveal, AI + Local/Online 2P)
│       ├── hexic/                 # MSN Classic: 7×7 Hexic (triad rotate, stars, Solo + Local/Online 120s Race)
│       ├── memory/                # Memory Flip (Solo + Local 2P + online/ 2P, 60 SVGs + corner marks)
│       ├── minesweeper/           # Windows & MSN Classic: Minesweeper + Flags Local/Online 2P
│       ├── solitaire/             # Windows & MSN Classic: Klondike Solitaire (Draw 1/3, Auto-Complete)
│       ├── freecell/              # Windows Classic: FreeCell (Deal #, supermove, auto-collect, Online 120s Race)
│       ├── spider/                # Windows Classic: Spider Solitaire (1/2/4 suits, 10 columns)
│       ├── hearts/                # Windows Classic: Hearts (4-player AI, passing, Shoot the Moon)
│       ├── game2048/              # 2048 (3×3, 4×4, 5×5)
│       ├── gemswap/               # MSN Classic: Gem Swap / Bejeweled (zero-movement glow FX + Local 2P + Online 120s Race)
│       ├── sudoku/                # Unique-solution 9×9 Sudoku with Notes + Online 120s Race
│       ├── tetris/                # Falling Blocks (7-bag, Hold, Ghost, touch bar, Online 120s Race)
│       ├── dotsboxes/             # MSN Classic: 4×4 / 5×5 Dots and Boxes (AI + Undo/Hint + Local/Online 2P)
│       ├── banqi/                 # Banqi / Half-Board Dark Chess (4×8/8×4 adaptive, AI + Undo/Hint + Local/Online 2P)
│       ├── mahjong/               # Windows Classic: Mahjong Solitaire (42 flat SVG tiles, 3 solvable layouts)
│       ├── bigtwo/                # Big Two / 鋤大 D (4-player AI, zero-scroll fanned hand)
│       ├── bubbleshooter/         # MSN Classic: Bubble Shooter (wall-bounce aim, color-blind icons, keyboard controls)
│       ├── mastermind/            # Mastermind (geometric peg symbols, Local 2P secret, Online 120s Race)
│       ├── chess/                 # Chess (castling, en passant, promotion, 3-level AI, Local/Online 2P)
│       ├── xiangqi/               # Xiangqi / Chinese Chess (9×10, horse/elephant/cannon/flying-general, AI, Local/Online 2P)
│       ├── yahtzee/               # Yahtzee (5 dice, 13 categories, Solo/AI/Local/Online 2P)
│       ├── chinesecheckers/       # Chinese Checkers (121-hole hex star, BFS multi-hop, AI, Local/Online 2P)
│       ├── sliding15/             # 15 Puzzle (3×3/4×4/5×5 solvable shuffles, Online 120s Race)
│       ├── snake/                 # Snake (Classic/Wrap, 3 speeds, keyboard + touch D-pad + swipe)
│       ├── nonogram/              # Nonogram / Picross (5×5 & 10×10 pixel-art puzzles, Fill/X, Hint/Undo)
│       └── breakout/              # Breakout (multi-level bricks, Wide/Multi-ball/Slow power-ups, 3 lives)
├── .firebaserc                    # Binds unbilled Spark project classic-game-hub-7fa8f
├── firebase-applet-config.json    # Firebase Web App SDK config (public client identifiers)
├── firebase-blueprint.json        # Firestore collections & schema blueprint (8 room collections)
├── firestore.rules                # Audited Firestore Security Rules (v0.8.0 R11: 5/5)
├── AGENTS.md                      # AI agent rules & invariants
├── CONTRIBUTING.md                # This guide
├── PROGRESS.md                    # Milestone tracker & roadmap
└── README.md                      # Bilingual project overview
```

## 3. Coding, Icon, Registry & PWA Standards

- **Strict TypeScript**: Keep `strict: true`, `noUnusedLocals`, and `noUnusedParameters` clean (run `npm run build` / `tsc -b` in addition to `npm test`).
- **Manifest Flags**: When registering a game in `src/platform/registry.ts`, set `windowsClassic`, `msnClassic`, and `twoPlayer` accurately so lobby filter tabs and the independent `2P Only` toggle always report exact counts.
- **Shared Online Room Services**: Prefer reusing `src/platform/online/boardRoomService.ts` (turn-based boards) or `src/platform/online/raceRoomService.ts` (120s seeded races, 1-indexed `moveIndex` `1..300`) before adding a new Firestore collection.
- **Offline-First & Lazy Online Rule**: Do not introduce external CDN URLs or require network APIs for core gameplay. Keep Firebase imports strictly inside `src/platform/online/` and lazy `*OnlineView.tsx` chunks. All new JS/CSS/icon chunks must be precached by `vite-plugin-pwa`.
- **Firebase Rules Hygiene**: Keep `firebase-blueprint.json` and `firestore.rules` in lockstep with client services (no ternary `?:`, `math.abs`, or `if true`; max 10 `let` bindings per function). Do not deploy rule changes without an independent audit scoring `>= 4/5`. Never commit secrets or attach billing to the Spark project.
- **Pure Engine Modules**: Put game logic inside `src/games/<id>/engine/` with zero React dependencies and Vitest tests; reuse `src/platform/rng.ts` for deterministic seeded randomness.
- **Bilingual UI**: Always provide both Traditional Chinese (`zhTW`) and English (`en`) strings.
- **SVG Icon Rules**: Pure flat vector primitives, **zero `<defs>` / gradients / filters**, crisp bold silhouettes legible on mobile.
- **Zero-Movement FX**: Glow, shadow, border color, brightness, and opacity only — never shift or scale buttons/tiles on hover, select, hint, or match.
- **Storage Prefix**: Prefix all `localStorage` keys with `cgh_v1_` via `src/platform/storage.ts`.
- **Mobile First Zero-Scroll**: Verify `1280×800`, `390×844`, and `375×667` have zero vertical or horizontal scroll (`scrollHeight <= innerHeight + 2` and `scrollWidth <= innerWidth + 2`). Use `LandscapeHintBar` for wide games in narrow portrait.

## 4. GitHub Actions & Vercel Deployment Secrets

`.github/workflows/deploy-vercel.yml` deploys automatically on push to `main` (and via `workflow_dispatch`). Configure these 3 GitHub Actions secrets (**Settings → Secrets and variables → Actions**):

| Secret Name | Value / Location |
| --- | --- |
| `VERCEL_TOKEN` | Vercel Account Settings → Tokens |
| `VERCEL_ORG_ID` | `team_hKPV9aEpAmj6TKXDz9sng5ji` |
| `VERCEL_PROJECT_ID` | `prj_xLCiK5tooDyMetXE8dOJ6rHuy9Cs` |
