# 經典小遊戲大廳 | Classic Game Hub

收錄 **12 款經典小遊戲**（含 **5 款微軟視窗經典**）、支援 **完整離線 PWA（飛航模式也能隨時重整遊玩）** 的模組化網頁遊戲平台。介面預設繁體中文（附即時 `繁中 / EN` 切換），電腦與手機觸控皆可流暢遊玩，免登入、所有紀錄保存於本機瀏覽器。

An offline-ready modular PWA game hub featuring **12 classic games** (including **5 Windows classics**) built with React 19, TypeScript, Vite, Tailwind CSS, and Workbox Service Worker.

---

## 12 Classic Games / 已上線經典遊戲

1. **QQ 風格連連看 (Classic Lianliankan)** — 經典兩轉折＋外框繞行消除、簡單／普通／困難、7 種 QQ 移位規則、無計時休閒模式、指南針提示 (`H`)、重列 (`S`)、炸彈 (`B`)、無解自動重排、確定性 `createSeededRng` 種子支援、3 套共 60 個高對比扁平 SVG 圖庫。
2. **經典五子棋 (Gomoku)** — `15×15` 棋盤、三段 AI 難度、執黑／執白、本機雙人對弈、悔棋與落子建議。
3. **黑白棋 (Othello / Reversi)** — `8×8` 棋盤、簡單／普通／困難（depth-3 Alpha-Beta）AI 與本機雙人對弈、執黑／執白、合法落子點提示、自動讓手、悔棋與提示。
4. **記憶翻翻樂 (Memory Flip)** — 沿用 60 款高對比圖庫、`3×4` / `4×4` / `4×6`、開局速記、配對提示與星級評分。
5. **經典掃雷 (Minesweeper)** `[微軟經典]` — `9×9` / `12×12` / `16×16`、保證首擊 3×3 安全、挖開／插旗切換、數字雙開、安全格提示與 1 次防爆撤銷。
6. **新接龍 (Klondike Solitaire)** `[微軟經典]` — 抽 1／抽 3、四色花色切換、點一下智慧移牌、提示、悔步與自動收牌慶祝。
7. **空當接龍 (FreeCell)** `[微軟經典]` — 4 個暫存格＋4 個收牌疊＋8 列全明牌、牌局編號、智慧多重移動、安全自動收牌與悔步。
8. **蜘蛛紙牌 (Spider Solitaire)** `[微軟經典]` — 104 張牌與 10 列牌疊、單色／雙色／四色模式、自動收納 K→A、空列發牌防呆與提示。
9. **紅心大戰 (Hearts)** `[微軟經典]` — 四人對局（玩家＋3 AI）、傳牌階段（左／右／對家／不傳）、50/100 分賽制、黑桃 Q 警示與豬羊變色逆轉。
10. **2048 數字方塊 (2048)** — `3×3` / `4×4` / `5×5`、鍵盤／觸控滑動／方向鈕、5 步悔棋、方向建議與達成後繼續挑戰。
11. **寶石對對碰 (Gem Swap / Match-3)** — 特效全面升級！色系爆破粒子、飄浮分數與微震動、4 連消雷射光束、5/T-L 連消彩虹閃電與紙花慶祝，附可記憶的 **精簡特效 / 炫彩特效** 開關。
12. **經典數獨 (Sudoku)** — 離線即時產生保證唯一解的 `9×9` 題目、筆記草稿（自動消同行／列／宮候選）、衝突紅底、撤銷、清除與單格提示。

---

## Full Offline PWA / 完整離線與安裝方式

- **自動預快取**：透過 `vite-plugin-pwa` (Workbox) 預快取所有 **37 個建置資產（690.04 KiB）**，包含所有 12 款遊戲的延遲載入 chunks 與共用撲克牌模組。
- **離線狀態提示**：頂部導覽列自動顯示 `可離線` (`Offline Ready`) 或 `離線模式` (`Offline`)。
- **加入主畫面當 App**：
  - **Chrome / Edge / Android**：點擊頂部 `安裝 App` 按鈕或瀏覽器安裝圖示。
  - **iOS Safari**：分享按鈕 → **加入主畫面 (Add to Home Screen)**。
- **Vercel 快取策略**：`vercel.json` 對 `/sw.js` 與 `/manifest.webmanifest` 設定 `max-age=0, must-revalidate`，確保更新即時生效。

---

## Online 2-Player Multiplayer / 線上雙人對戰研究與免卡方案

詳見完整技術報告：[docs/MULTIPLAYER_FEASIBILITY.md](docs/MULTIPLAYER_FEASIBILITY.md)
- 已選定 **免信用卡、零扣費風險** 的 **Firebase Cloud Firestore（Spark 永久免費方案）**。
- 待使用者於 [Firebase Console](https://console.firebase.google.com/?utm_source=antigravity) 建立不綁定帳單的全新 Spark 專案並提供 Project ID 後，即可接入連連看（模式 A 同種子競速）與五子棋線上雙人對戰。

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
