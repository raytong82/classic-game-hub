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

## 2. Project Structure

```text
classic-game-hub/
├── .github/workflows/
│   ├── ci.yml                # PR & branch verification
│   └── deploy-vercel.yml     # Production deploy to Vercel on main
├── docs/
│   └── ARCHITECTURE.md       # Technical architecture & engine specs
├── src/
│   ├── components/           # Shared shell UI (AppHeader, GameHubView)
│   ├── platform/             # Game registry, i18n, audio, storage, types
│   └── games/
│       └── lianliankan/      # QQ-style Lianliankan game module
│           ├── engine/       # Pure pathfinder, board, shift logic + tests
│           ├── icons/        # 3 packs × 20 high-contrast flat SVG icons
│           ├── storage/      # localStorage records manager
│           └── components/   # HUD, board, SVG overlay, dock, modals
├── AGENTS.md                 # AI agent rules & invariants
├── CONTRIBUTING.md           # This guide
├── PROGRESS.md               # Milestone tracker & roadmap
└── README.md                 # Bilingual project overview
```

## 3. Coding & Design Standards

- **Strict TypeScript**: Keep `strict: true`, `noUnusedLocals`, and `noUnusedParameters` clean.
- **Pure Engine Modules**: Put rules/algorithms inside `src/games/<id>/engine/` with zero React dependencies and thorough Vitest unit tests.
- **Bilingual UI**: Always provide both Traditional Chinese (`zhTW`) and English (`en`) strings.
- **SVG Icon Rules** (for tile/card games):
  - Use `viewBox="0 0 48 48"`, bold strokes, and high-contrast flat colors.
  - **Do not** use `<defs>` IDs (gradients/clipPaths/masks) inside reusable tile SVGs to prevent DOM ID collisions.
  - Keep silhouettes distinct so tiles remain legible at small mobile widths (`36px`).
- **Storage Prefix**: Prefix all `localStorage` keys with `cgh_v1_` and use `src/platform/storage.ts`.
- **Responsive Design**: Verify both desktop (`>= 1024px`) and mobile (`390×844`) viewports with zero horizontal page overflow.

## 4. Adding a New Game

1. Add the new ID to `GameId` in `src/platform/types.ts`.
2. Build your module under `src/games/<your-game>/` implementing `GameShellProps`:
   - `language: Language`
   - `muted: boolean`
   - `onToggleMute: () => void`
   - `onBackToLobby: () => void`
3. Provide a collision-free SVG thumbnail component.
4. Register the manifest in `GAME_REGISTRY` in `src/platform/registry.ts`.
5. Update `PROGRESS.md`, `README.md`, and `docs/ARCHITECTURE.md`.

## 5. GitHub Actions & Vercel Deployment Secrets

`.github/workflows/deploy-vercel.yml` deploys automatically on push to `main` (and via `workflow_dispatch`). Repository maintainers must configure these 3 GitHub Actions secrets (**Settings → Secrets and variables → Actions**):

| Secret Name | Where to Find |
| --- | --- |
| `VERCEL_TOKEN` | Vercel Account Settings → Tokens |
| `VERCEL_ORG_ID` | Vercel Team ID (listed in `PROGRESS.md`) |
| `VERCEL_PROJECT_ID` | Vercel Project ID (listed in `PROGRESS.md`) |

Pull requests automatically run `.github/workflows/ci.yml` (`npm test` + `npm run build`) without requiring Vercel secrets.
