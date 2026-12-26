# Progress Tracker / 進度追蹤

## Current Release: `v0.1.0`

**Last Updated**: 2026-12-26

### Completed Milestones
- [x] **Project Scaffold & Toolchain**: React 19, TypeScript 5.8 (strict), Vite 6, Tailwind CSS 3, Lucide icons, `canvas-confetti`, Vitest + React Testing Library.
- [x] **Extensible Game Hub Platform**:
  - `GameManifest` registry (`src/platform/registry.ts`) launching with 1 playable game (`lianliankan`) and 3 roadmap previews (`經典五子棋`, `寶石對對碰`, `記憶翻翻樂`).
  - Bilingual i18n (`zhTW` default + `en` live toggle) persisted in `localStorage`.
  - Safari-safe procedural Web Audio SFX with persistent Mute toggle.
  - History API client routing (`/` and `/games/:gameId`) with `vercel.json` SPA rewrite.
- [x] **QQ-Style Lianliankan Engine (`src/games/lianliankan/engine/`)**:
  - Padded `<= 2`-turn pathfinder supporting all 4 outer border wrap-arounds.
  - Balanced board generator + deadlock-proof in-place shuffle (constructive fallback swap).
  - All 7 classic QQ shift/gravity modes (`none`, `down`, `left`, `up`, `right`, `split-vertical`, `center-horizontal`).
- [x] **High-Recognizability Flat SVG Icon Library**:
  - 3 selectable packs × 20 icons = **60 collision-free flat SVG icons** (`classic`, `animals`, `symbols`).
  - Mid-game theme switching via slot-index mapping.
- [x] **Gameplay UI & Assists**:
  - Quick Play & 7-stage QQ Campaign modes.
  - Easy (`6×8`, `∞` hints), Normal (`8×10`), Hard (`8×12`) presets + Relaxed (no-timer) toggle.
  - Hint compass (`H`), Shuffle (`S`), Bomb (`B`), combo recharge, auto-shuffle on deadlock, anti-peek Pause overlay (`P`/`Space`), Victory/Time-Up modals, and LocalStorage Records modal.
- [x] **Documentation**: `AGENTS.md`, `CONTRIBUTING.md`, `PROGRESS.md`, `README.md`, `docs/ARCHITECTURE.md`.
- [x] **CI/CD Workflows**: `.github/workflows/ci.yml` and `.github/workflows/deploy-vercel.yml`.

### Verification & QA Status
- [x] **Unit & Component Tests (`npm test`)**: 6 test files, **24/24 tests passed**.
- [x] **Type-check & Production Build (`npm run build`)**: Passed cleanly (`tsc -b && vite build`).
- [x] **Live Browser QA (`1280×800` desktop & `390×844` mobile)**:
  - Fixed critical tile CSS padding defect (`p-[8%]` → computed pixel padding) caught during initial QA pass.
  - Verified 0 overlaps, crisp non-zero SVGs across Easy (48 tiles) and Hard (96 tiles) on desktop and mobile.
  - Verified golden dashed Hint path, tile clearing, score/combo updates, Shuffle, Bomb, theme switching, Pause obscuring, Records modal, and language toggle.
  - Fixed mobile `PowerUpDock` label layout, balanced mobile hero title wrapping, added `aria-label` to Relaxed switch and mobile Records button, anchored toast notification cleanly inside board stage, and inlined SVG favicon (0 console errors).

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

## Roadmap / Future Enhancements
- [ ] Add **經典五子棋 (Gomoku)** module using `GameManifest` registry
- [ ] Add **寶石對對碰 (Gem Swap)** module
- [ ] Add **記憶翻翻樂 (Memory Flip)** module
- [ ] Optional: add board zoom / large-tile accessibility toggle for tablets & seniors
- [ ] Optional: add subtle tile shift slide transitions after clears in gravity modes
- [ ] Optional: add daily challenge seed for Lianliankan
