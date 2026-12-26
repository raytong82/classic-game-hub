# Progress Tracker / 進度追蹤

## Current Release: `v0.2.0`

**Last Updated**: 2026-12-26

### Completed Milestones (`v0.2.0`)
- [x] **Full Offline PWA (`vite-plugin-pwa` + Workbox)**:
  - Generates `dist/sw.js` (`registerType: 'autoUpdate'`, `navigateFallback: '/index.html'`, `cleanupOutdatedCaches: true`, `clientsClaim: true`, `skipWaiting: true`).
  - Precaches **28 entries (`584.70 KiB`)**, including every lazy-loaded game chunk, CSS bundle, `index.html`, `manifest.webmanifest`, and all icons.
  - Branded PNG icons generated: `pwa-192x192.png`, `pwa-512x512.png`, `apple-touch-icon.png`.
  - Header live badges (`可離線` / `離線模式`) and `安裝 App` prompt button via `src/platform/offline.ts`.
  - `vercel.json` updated with `max-age=0, must-revalidate` headers for `/sw.js` and `/manifest.webmanifest`.
- [x] **6 New Classic Offline Games Added (Total: 7 Playable Games)**:
  - **經典五子棋 (Gomoku)** (`src/games/gomoku/`): `15×15`, 3-difficulty AI (depth-2 alpha-beta on Hard), Local 2P, Black/White side toggle, Undo, Hint.
  - **記憶翻翻樂 (Memory Flip)** (`src/games/memory/`): reuses 60 bold flat SVG icons, `3×4`/`4×4`/`4×6`, Start Peek, Hint, 1–3 star rating.
  - **經典掃雷 (Minesweeper)** (`src/games/minesweeper/`): `9×9`/`12×12`/`16×16`, safe 3×3 first click, Dig/Flag toggle, chording, safe Hint, 1× Undo Mine shield.
  - **2048 數字方塊 (2048)** (`src/games/game2048/`): `3×3`/`4×4`/`5×5`, Arrow/WASD + touch swipe + D-pad, 5-step Undo, direction Hint, Keep Playing.
  - **寶石對對碰 (Gem Swap / Match-3)** (`src/games/gemswap/`): 8 distinct flat SVG gems, 4-match line blasters, 5/T/L rainbow bombs, cascades, Endless mode, Hint & Shuffle.
  - **經典數獨 (Sudoku)** (`src/games/sudoku/`): offline MRV unique-solution `9×9` puzzle generator, Notes mode with auto-clear, conflict highlights, Undo, Erase, Hint.
- [x] **Upgraded Game Hub Lobby (`GameHubView.tsx`)**:
  - Category filter tabs (`全部` / `益智消除` / `棋牌策略` / `街機數字` / `記憶卡牌`), Featured Lianliankan banner + responsive 2–3 column grid, `React.lazy` + `Suspense` splitting.
- [x] **Lianliankan 2-Player Online Feasibility Research**:
  - Completed report in [docs/MULTIPLAYER_FEASIBILITY.md](docs/MULTIPLAYER_FEASIBILITY.md) comparing Mode A (QQ mirrored-seed race + disrupt items) vs Mode B (shared-board real-time race/co-op), Vercel constraints, 5 free-tier backend architectures, JSON protocol, anti-cheat validation, and offline PWA coexistence.
- [x] **Documentation Sync**: Updated `AGENTS.md`, `CONTRIBUTING.md`, `README.md`, `docs/ARCHITECTURE.md`, and `PROGRESS.md`.

### Prior Release (`v0.1.0`)
- [x] Project scaffold, React 19 + Vite 6 + Tailwind CSS 3 + TypeScript 5.8 + Vitest.
- [x] QQ-style Lianliankan engine (`<= 2`-turn outer wrap pathfinder, deadlock-free shuffle, 7 QQ shift rules) + 3 × 20 = 60 flat SVG icons.
- [x] GitHub repo created (`raytong82/classic-game-hub`), CI/CD workflows (`ci.yml`, `deploy-vercel.yml`), Vercel project created.

### Verification & QA Status (`v0.2.0`)
- [x] **Unit & Component Tests (`npm test`)**: **12 test files, 39/39 tests passed**.
- [x] **Type-check, Build & SW Precache (`npm run build`)**: Passed cleanly; `dist/sw.js` precaches all **28** built assets including every lazy game chunk (`584.70 KiB`).
- [x] **Live Browser QA (`vite preview` @ `1280×800` & `390×844`)**:
  - Desktop Lobby rendered all 7 games, 3 planned cards, category filters, `EN ↔ 繁中` toggle, and activated the **`可離線` (`Offline Ready`)** badge after reload with **0 console errors**.
  - Smoke-tested all 6 new games (Gomoku AI reply & Hint, Memory Hint & flip, Minesweeper safe first click / Hint / Flag, 2048 move / Undo / Hint, Gem Swap Hint & 64/64 non-zero SVGs, Sudoku Notes & Hint) + Lianliankan.
  - Mobile (`390×844`) verified zero horizontal page overflow across Lobby, Gomoku, Minesweeper Hard (`16×16` scrolls cleanly inside its container), and Sudoku.
  - **Note on Offline Emulation**: The remote webview browser sandbox does not expose `context.setOffline(true)` / `page.route()` / `page.evaluate()`, so automated airplane-mode reload could not be toggled inside the sandbox. Full Workbox precaching of all 28 files and live SW activation (`可離線` badge) are verified; manual check in Chrome DevTools → Network → Offline or mobile Airplane Mode is recommended after Vercel deploy.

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
- [ ] User decision on [docs/MULTIPLAYER_FEASIBILITY.md](docs/MULTIPLAYER_FEASIBILITY.md): choose backend (**Cloudflare Durable Objects** vs **Firebase RTDB Spark**) and mode (**Mode A race** vs **Mode B shared-board**) for Lianliankan 2P online.
- [ ] Add **經典俄羅斯方塊 (Falling Blocks)** and **黑白棋 (Othello)** modules.
- [ ] Optional: add deterministic seed / daily challenge mode to Lianliankan & Sudoku.
