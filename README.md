# 經典小遊戲大廳 | Classic Game Hub

收錄 **12 款經典小遊戲**（含 **5 款微軟視窗經典**）、支援 **完整離線 PWA（飛航模式也能隨時重整遊玩）** 的模組化網頁遊戲平台。單機遊玩免登入、紀錄全存本機；**連連看**、**五子棋**、**黑白棋**、**記憶翻翻樂** 與 **經典掃雷（搶旗）** 另支援可選的 **Firebase Spark（\$0 免綁卡）線上雙人對戰**。介面預設繁體中文（附即時 `繁中 / EN` 切換），電腦與手機觸控皆可流暢遊玩。

An offline-ready modular PWA game hub featuring **12 classic games** (including **5 Windows classics**) plus optional **zero-billing Firebase Spark online 2-player rooms** for **Lianliankan**, **Gomoku**, **Othello**, **Memory Flip**, and **Minesweeper Flags**.

---

## 12 Classic Games / 已上線經典遊戲

1. **QQ 風格連連看 (Classic Lianliankan)** — 經典兩轉折＋外框繞行消除、簡單／普通／困難、7 種 QQ 移位規則、無計時休閒模式、指南針提示 (`H`)、重列 (`S`)、炸彈 (`B`)、無解自動重排、確定性 `createSeededRng` 種子支援、3 套共 60 個高對比扁平 SVG 圖庫，**支援線上雙人同種子競速＋干擾道具（模式 A）**。
2. **經典五子棋 (Gomoku)** — `15×15` 棋盤、三段 AI 難度、執黑／執白、本機雙人對弈、悔棋、落子建議，**支援線上雙人即時對弈**。
3. **黑白棋 (Othello / Reversi)** — `8×8` 棋盤、簡單／普通／困難（depth-3 Alpha-Beta）AI、本機雙人對弈、執黑／執白、合法落子點提示、自動讓手、悔棋與提示，**支援線上雙人即時對弈**。
4. **記憶翻翻樂 (Memory Flip)** — 沿用 60 款高對比圖庫、`3×4` / `4×4` / `4×6`、開局速記、配對提示與星級評分，**支援本機雙人與線上雙人輪流翻牌（配對成功再翻一次！）**。
5. **經典掃雷 (Minesweeper)** `[微軟經典]` — `9×9` / `12×12` / `16×16`、保證首擊 3×3 安全、挖開／插旗切換、數字雙開、安全格提示與 1 次防爆撤銷，**新增 MSN 經典「雙人掃雷搶旗」（本機與線上 2P，10×10 先搶 10 雷 / 16×16 先搶 26 雷）**。
6. **新接龍 (Klondike Solitaire)** `[微軟經典]` — 抽 1／抽 3、四色花色切換、點一下智慧移牌、提示、悔步與自動收牌慶祝。
7. **空當接龍 (FreeCell)** `[微軟經典]` — 4 個暫存格＋4 個收牌疊＋8 列全明牌、牌局編號、智慧多重移動、安全自動收牌與悔步。
8. **蜘蛛紙牌 (Spider Solitaire)** `[微軟經典]` — 104 張牌與 10 列牌疊、單色／雙色／四色模式、自動收納 K→A、空列發牌防呆與提示。
9. **紅心大戰 (Hearts)** `[微軟經典]` — 四人對局（玩家＋3 AI）、傳牌階段（左／右／對家／不傳）、50/100 分賽制、黑桃 Q 警示與豬羊變色逆轉。
10. **2048 數字方塊 (2048)** — `3×3` / `4×4` / `5×5`、鍵盤／觸控滑動／方向鈕、5 步悔棋、方向建議與達成後繼續挑戰。
11. **寶石對對碰 (Gem Swap / Match-3)** — 特效全面升級！色系爆破粒子、飄浮分數與微震動、4 連消雷射光束、5/T-L 連消彩虹閃電與紙花慶祝，附可記憶的 **精簡特效 / 炫彩特效** 開關。
12. **經典數獨 (Sudoku)** — 離線即時產生保證唯一解的 `9×9` 題目、筆記草稿（自動消同行／列／宮候選）、衝突紅底、撤銷、清除與單格提示。

---

## Full Offline PWA / 完整離線與安裝方式

- **自動預快取**：透過 `vite-plugin-pwa` (Workbox) 預快取所有 **48 個建置資產（1314.33 KiB）**，包含所有 12 款遊戲與 5 個線上對戰延遲載入 chunks。
- **零負擔延遲載入**：Firebase Auth / Firestore SDK 僅在使用者開啟「線上雙人」時載入（主打包 `index-*.js` `306.80 kB` 不含任何 Firebase 程式碼）。
- **離線狀態提示**：頂部導覽列自動顯示 `可離線` (`Offline Ready`) 或 `離線模式` (`Offline`)。
- **加入主畫面當 App**：
  - **Chrome / Edge / Android**：點擊頂部 `安裝 App` 按鈕或瀏覽器安裝圖示。
  - **iOS Safari**：分享按鈕 → **加入主畫面 (Add to Home Screen)**。
- **Vercel 快取策略**：`vercel.json` 對 `/sw.js` 與 `/manifest.webmanifest` 設定 `max-age=0, must-revalidate`，確保更新即時生效。

---

## Online 2-Player Multiplayer / 線上雙人對戰（`v0.5.1` 已上線）

詳見完整技術報告：[docs/MULTIPLAYER_FEASIBILITY.md](docs/MULTIPLAYER_FEASIBILITY.md)
- **零扣費 Firebase Spark 專案**：`classic-game-hub-7fa8f`（`billingEnabled: false`，`$0` 方案），Firestore Native `(default)` 位於 `asia-east2`（香港，`freeTier: true`）。
- **已上線 5 款線上雙人遊戲（全部共用 6 碼 CSPRNG 房號／`?room=` 邀請連結、終止式 `void`/`disputed` 異常爭議處理，以及可用道具動態光暈／微光／提示圓點視覺效果，並支援 `prefers-reduced-motion`）**：
  - **連連看線上雙人競速（模式 A）**：同種子公平開盤、連擊充能進度格與發動特效 (`LlkDisruptToolbar`) 丟出冰凍／重列干擾、`PowerUpDock` `versusMode` 可用狀態發光、`bombsUsed`（`0..1`）與 `shufflesBefore`（`0..12`）記錄、`onlineReplay.ts` 確定性全盤重播驗證（含強制時間戳記與 `fetchLlkPlayers` 伺服器權威讀檔驗證、8 秒本機連擊裕度與雙方 180 秒逾時前綴驗證）。
  - **五子棋線上雙人對弈**：黑／白／隨機先手、單子原子寫入 `/moves`（滿 225 子強制進入 `pending_outcome`）、`pending_outcome` 雙邊驗證（駁回終止為 `void`/`disputed`）、提議和棋與認輸（本機雙人與和棋橫幅皆含可用工具提示特效）。
  - **黑白棋線上雙人對弈**：8×8 交替落子與自動讓手（`+20/-19` 翻子上限）、`/moves` 即時重播驗證、和棋提議、認輸與 `pending_outcome` 雙邊驗證（讓手按鈕、和棋橫幅與本機雙人提示／悔棋皆含可用特效）。
  - **記憶翻翻樂雙人（本機＋線上 2P）**：共用 60 款高對比 SVG、配對成功連翻獎勵、`matchedMask` 零讀取一致性檢查與 `/turns` 完整重播驗證。
  - **掃雷搶旗雙人（本機＋線上 2P）**：MSN 經典規則，快戰 `10×10`（19 雷先搶 10）／經典 `16×16`（51 雷先搶 26）、踩雷 +1 分連踩、`revealedMask` 零讀取檢查與 `/moves` 安全展開重播驗證。
- **帳號與隱私**：僅於線上模式使用 Firebase Auth **Google Sign-In** 驗證 UID（暱稱寫入 Firestore，不寫入 Email，主控台錯誤日誌亦已移除 Email）；單機與本機雙人遊戲完全免登入、可離線遊玩。
- **安全規則（Prototype 聲明）**：[firestore.rules](firestore.rules) 經獨立 `firebase-rules-auditor` v0.5.1 R5 審查評分 **4/5**（0 Critical / 0 Major / 0 Moderate，僅 Minor 項目）並已發布至 `(default)`（ruleset `72e90dda-adc0-4e39-9de8-04598ad817f0`）。在無 Admin SDK 後端的 Spark 純前端架構下，連連看、記憶翻翻樂與掃雷搶旗會將 `seed` 暴露給同房玩家以供本機重繪與重播驗證，**僅適合親友休閒同樂**；若未來開放公開配對或排名賽，須將種子與仲裁邏輯移至可信後端。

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
