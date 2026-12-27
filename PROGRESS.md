# Progress Tracker / 進度追蹤

## Current Release: `v0.3.0`

**Last Updated**: 2026-12-26

### Completed Milestones (`v0.3.0`)
- [x] **5 New Classic Offline Games Added (Total: 12 Playable Games, incl. 5 Windows Classics)**:
  - **黑白棋 (Othello / Reversi)** (`src/games/othello/`): `8×8`, Easy/Normal/Hard (depth-3 alpha-beta) AI + Local 2P, Black/White side toggle, legal move dots, auto-pass toast, Undo, Hint.
  - **新接龍 (Klondike Solitaire)** (`src/games/solitaire/`) `[微軟經典]`: Draw 1 / Draw 3, 4-color toggle, smart single-tap move, Auto-Complete loop, Undo, Hint.
  - **空當接龍 (FreeCell)** (`src/games/freecell/`) `[微軟經典]`: Deal #, 4 FreeCells + 4 Foundations + 8 open cascades, supermove capacity formula, safe auto-collect, 4-color toggle, Undo, Hint.
  - **蜘蛛紙牌 (Spider Solitaire)** (`src/games/spider/`) `[微軟經典]`: 104 cards across 10 columns, 1/2/4-suit modes, automatic K→A removal, empty-column deal guard, Undo, Hint.
  - **紅心大戰 (Hearts)** (`src/games/hearts/`) `[微軟經典]`: 4-seat emerald felt table (Player + 3 AI), cycling 3-card Pass phase (`left`/`right`/`across`/`none`), 50/100 pt target, legal-card dimming, Hint, Shoot the Moon celebration.
- [x] **Shared Flat Playing Card System (`src/platform/cards/`)**: `deck.ts` (pure deck, Mulberry32 PRNG, shuffle) and `PlayingCard.tsx` (high-contrast zero-`<defs>` cards with compact mobile strip and 4-color option).
- [x] **Gem Swap FX Overhaul (`src/games/gemswap/`)**: Color-matched radial burst particles, floating score/combo popups, board micro-shake, 4-match row/col laser sweeps, 5/T/L rainbow lightning SVG arcs, `canvas-confetti`, drop-in bounce, invalid-swap shake, and persisted **`炫彩特效 / 精簡特效`** toggle (`cgh_v1_gemswap_reduced_fx`, respects `prefers-reduced-motion: reduce`).
- [x] **Multiplayer Prep & Zero-Billing Safety**:
  - Audited default GCP project `project-for-ray` (`billingEnabled: true`) and left it untouched; removed temporary `.firebaserc` and `firebase` dependency so billing risk stays strictly zero.
  - Exported deterministic Mulberry32 `createSeededRng(seed)` from `src/games/lianliankan/engine/board.ts`.
  - Added `navigateFallbackDenylist: [/^\/__/]` in `vite.config.ts` Workbox config.
  - Documented adopted zero-billing **Firebase Cloud Firestore (Spark)** plan and 3-step setup guide in [docs/MULTIPLAYER_FEASIBILITY.md](docs/MULTIPLAYER_FEASIBILITY.md).
- [x] **Upgraded Lobby (`GameHubView.tsx`)**: Added **`微軟經典` (`Windows`)** filter tab matching all 5 Windows classics (`minesweeper`, `solitaire`, `freecell`, `spider`, `hearts`).
- [x] **Documentation Sync**: Updated `AGENTS.md`, `CONTRIBUTING.md`, `README.md`, `docs/ARCHITECTURE.md`, `docs/MULTIPLAYER_FEASIBILITY.md`, and `PROGRESS.md`.

### Prior Release (`v0.2.0`)
- [x] Full Offline PWA (`vite-plugin-pwa` + Workbox), branded PNG icons, header `可離線` / `離線模式` badges, `安裝 App` prompt.
- [x] Added 6 classic offline games (`gomoku`, `memory`, `minesweeper`, `game2048`, `gemswap`, `sudoku`) + `docs/MULTIPLAYER_FEASIBILITY.md`.

### Prior Release (`v0.1.0`)
- [x] Project scaffold, React 19 + Vite 6 + Tailwind CSS 3 + TypeScript 5.8 + Vitest.
- [x] QQ-style Lianliankan engine (`<= 2`-turn outer wrap pathfinder, deadlock-free shuffle, 7 QQ shift rules) + 3 × 20 = 60 flat SVG icons.
- [x] GitHub repo created (`raytong82/classic-game-hub`), CI/CD workflows (`ci.yml`, `deploy-vercel.yml`), Vercel project created.

### Verification & QA Status (`v0.3.0`)
- [x] **Unit & Component Tests (`npm test`)**: **17 test files, 57/57 tests passed**.
- [x] **Type-check, Build & SW Precache (`npm run build`)**: Passed cleanly; `dist/sw.js` precaches all **37** built assets (`690.04 KiB`), confirmed all 12 lazy game chunks + `PlayingCard` chunk are precached and `navigateFallbackDenylist` is present.
- [x] **Live Browser QA (`vite preview` @ `1280×800` & `390×844`)**:
  - **0 console errors** across every visited route and interaction.
  - Desktop Lobby rendered all **12** playable games, `微軟經典` filter returned exactly **5** games, `EN ↔ 繁中` toggle verified, and **`可離線`** badge activated after SW reload.
  - Smoke-tested Othello (flip + auto AI reply + Hint), Klondike (stock draw + Hint), FreeCell (Hint + card select), Spider (Hint + deal row), Hearts (Hint + 3-card pass + legal/illegal dimming), and Gem Swap (FX toggle + 5-match rainbow bomb + `COMBO x2!` popup). All SVGs rendered non-zero size.
  - Mobile (`390×844`) confirmed zero horizontal page overflow across Lobby, Othello, Klondike, FreeCell, Spider, and Hearts.
  - **Post-QA Polish**: Moved Hearts transient toast out of absolute overlap with North seat badge, wrapped Hearts in `<main>`, tightened mobile trick arena card spacing, and added `whitespace-nowrap` to `SeatBadge` card count. Re-verified with `npm test && npm run build`.
  - **Note on Offline Emulation**: The remote webview browser sandbox does not expose `context.setOffline(true)` / `page.route()` / `page.evaluate()`, so automated airplane-mode reload could not be toggled inside the sandbox. Full Workbox precaching of all 37 files and live SW activation (`可離線` badge) are verified.

---

## Deployment Metadata

- **GitHub Repository**: https://github.com/raytong82/classic-game-hub
- **Vercel Team / Org ID**: `team_hKPV9aEpAmj6TKXDz9sng5ji` (`raytong82-2221`)
- **Vercel Project ID**: `prj_xLCiK5tooDyMetXE8dOJ6rHuy9Cs` (`classic-game-hub`)
- **Production URL**: _Pending first deploy (configure GitHub Secrets below and push/dispatch `deploy-vercel.yml`, or link GitHub App in Vercel Dashboard)_

### GitHub Actions Secrets Required for `deploy-vercel.yml`
1. `VERCEL_TOKEN` — Create in Vercel Account Settings → Tokens
2. `VERCEL_ORG_ID` — `team_hKPV9aEpAmj6TKXDz9sng5ji`
3. `VERCEL_PROJECT_ID` — `prj_xLCiK5tooDyMetXE8dOJ6rHuy9Cs`

---

## Roadmap / Next Steps
- [ ] User creates a fresh **unbilled Spark free Firebase project** at [Firebase Console](https://console.firebase.google.com/?utm_source=antigravity) and shares its **Project ID** → wire up **Lianliankan (Mode A mirrored-seed race)** & **Gomoku** online 2P rooms with Firestore + audited Security Rules (pin `firebase@^11` for Node 22 compatibility).
- [ ] Add **經典俄羅斯方塊 (Falling Blocks)** module.
- [ ] Optional: add deterministic seed / daily challenge mode to Lianliankan & Sudoku.
