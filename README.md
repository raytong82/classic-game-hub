# 經典小遊戲大廳 | Classic Game Hub

收錄 **7 款經典小遊戲**、支援 **完整離線 PWA（飛航模式也能隨時重整遊玩）** 的模組化網頁遊戲平台。介面預設繁體中文（附即時 `繁中 / EN` 切換），電腦與手機觸控皆可流暢遊玩，免登入、所有紀錄保存於本機瀏覽器。

An offline-ready modular PWA game hub featuring **7 classic games** built with React 19, TypeScript, Vite, Tailwind CSS, and Workbox Service Worker.

---

## 7 Classic Games / 已上線經典遊戲

1. **QQ 風格連連看 (Classic Lianliankan)** — 經典兩轉折＋外框繞行消除、簡單／普通／困難、7 種 QQ 移位規則、無計時休閒模式、指南針提示 (`H`)、重列 (`S`)、炸彈 (`B`)、無解自動重排、3 套共 60 個高對比扁平 SVG 圖庫。
2. **經典五子棋 (Gomoku)** — `15×15` 棋盤、三段 AI 難度、執黑／執白、本機雙人對弈、悔棋與落子建議。
3. **記憶翻翻樂 (Memory Flip)** — 沿用 60 款高對比圖庫、`3×4` / `4×4` / `4×6`、開局速記、配對提示與星級評分。
4. **經典掃雷 (Minesweeper)** — `9×9` / `12×12` / `16×16`、保證首擊 3×3 安全、挖開／插旗切換、數字雙開、安全格提示與 1 次防爆撤銷。
5. **2048 數字方塊 (2048)** — `3×3` / `4×4` / `5×5`、鍵盤／觸控滑動／方向鈕、5 步悔棋、方向建議與達成後繼續挑戰。
6. **寶石對對碰 (Gem Swap / Match-3)** — 8 色高辨識度幾何寶石、4 連消直線雷射、5 連消／T-L 彩虹炸彈、連鎖倍分、無盡模式、提示與洗牌。
7. **經典數獨 (Sudoku)** — 離線即時產生保證唯一解的 `9×9` 題目、筆記草稿（自動消同行／列／宮候選）、衝突紅底、撤銷、清除與單格提示。

---

## Full Offline PWA / 完整離線與安裝方式

- **自動預快取**：透過 `vite-plugin-pwa` (Workbox) 預快取所有 JS/CSS/HTML/PNG/SVG/manifest 資源（包含 7 款遊戲的延遲載入 chunks）。
- **離線狀態提示**：頂部導覽列自動顯示 `可離線` (`Offline Ready`) 或 `離線模式` (`Offline`)。
- **加入主畫面當 App**：
  - **Chrome / Edge / Android**：點擊頂部 `安裝 App` 按鈕或瀏覽器安裝圖示。
  - **iOS Safari**：分享按鈕 → **加入主畫面 (Add to Home Screen)**。
- **Vercel 快取策略**：`vercel.json` 對 `/sw.js` 與 `/manifest.webmanifest` 設定 `max-age=0, must-revalidate`，確保更新即時生效。

---

## Lianliankan 2-Player Online Study / 連連看二人連線可行性研究

詳見完整技術報告：[docs/MULTIPLAYER_FEASIBILITY.md](docs/MULTIPLAYER_FEASIBILITY.md)
- 比較 **模式 A（QQ 經典各自同盤競速＋干擾道具）** 與 **模式 B（同盤即時搶消／合作）**。
- 比較 5 種免費／低成本架構（Cloudflare Workers + Durable Objects、Firebase RTDB Spark、Supabase Realtime、WebRTC P2P、Ably/Pusher）。
- 說明如何與 Vercel 託管及離線優先 PWA 完美共存。

---

## Development / 本機開發

```bash
npm install
npm run dev       # 開發伺服器
npm test          # Vitest 單元與元件測試
npm run build     # TypeScript 檢查、正式建置與產生 dist/sw.js
npm run preview   # 預覽正式版並驗證 Service Worker 離線快取
```

## Documentation / 專案文件

- [AGENTS.md](AGENTS.md) — AI Agent 協作規範與架構不變量
- [CONTRIBUTING.md](CONTRIBUTING.md) — 協作指南、圖庫與離線測試流程
- [PROGRESS.md](PROGRESS.md) — 進度追蹤、QA 狀態與部署資訊
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — 平台架構、PWA 快取策略與儲存格式
- [docs/MULTIPLAYER_FEASIBILITY.md](docs/MULTIPLAYER_FEASIBILITY.md) — 連連看二人連線技術可行性研究報告
