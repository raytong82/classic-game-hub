# 經典小遊戲大廳 | Classic Game Hub

以經典 **QQ 遊戲連連看** 為首發作品打造的模組化網頁遊戲平台。介面採繁體中文為主（支援即時 `繁中 / EN` 切換），結合懷舊遊戲大廳手感與現代高對比扁平設計，電腦與手機觸控皆可流暢遊玩。

An extensible modular web game hub launching with **QQ-style Lianliankan**. Built with React 19, TypeScript, Vite, and Tailwind CSS — designed for crisp desktop & mobile play with zero login required.

---

## Features / 核心特色

### 擴充式遊戲平台 (Modular Game Hub)
- 採標準化 `GameManifest` 註冊機制 (`src/platform/registry.ts`)，首版收錄 **1 款可遊玩遊戲（連連看）**，未來新增遊戲只需建立模組並登記清單即可自動顯示於大廳。
- 大廳內建本地最高分／最高關卡／通關次數摘要與「未來擴充專區」。
- 支援 `繁體中文`／`English` 即時切換與音效靜音記憶（`LocalStorage`）。

### QQ 風格連連看 (Classic Lianliankan)
- **經典兩轉折消除**：支援直線（0 轉）、L 型（1 轉）、兩折（2 轉）以及**繞行棋盤外框**連線，配對時顯示動態閃電連線軌跡。
- **三段難度設定**：
  - **簡單 (`6×8`, 24 對)**：10 種圖案、150 秒、每對 +3s、**無限提示 (`∞`)**、5 重列、3 炸彈
  - **普通 (`8×10`, 40 對)**：16 種圖案、180 秒、每對 +2.5s、5 提示、3 重列、2 炸彈
  - **困難 (`8×12`, 48 對)**：20 種圖案、180 秒、每對 +2s、3 提示、2 重列、1 炸彈
  - 連擊可補充道具次數（簡單每 4 連擊／普通每 5 連擊／困難每 6 連擊）。
- **兩種玩法模式**：
  - **自由對局 (Quick Play)**：自由選擇難度與 7 種經典移位規則（靜止、向下沉降、向左靠攏、向上浮動、向右靠攏、上下分離、向中靠攏）。
  - **QQ 闖關 (Stage Campaign)**：7 種移位關卡循環挑戰並附帶關卡獎勵分。
- **無計時休閒模式 (Relaxed Mode)**：隨時關閉倒數計時，改以正計時輕鬆破關，紀錄獨立保存。
- **智慧輔助與經典道具組**：
  - **指南針 / 提示 (`H`)**：高亮一對可連線方塊並描繪金色虛線路徑。
  - **重列 / 洗牌 (`S`)**：原地重排剩餘方塊（保留空格）並數學保證至少有一組可消解。
  - **炸彈 (`B`)**：直接消除一組相同圖案（優先消除目前被阻擋的配對）。
  - **無解自動重列**：每次消除或移位後自動偵測死局，免費重排並跳出提示。
  - **防偷看暫停 (`P` / `Space`)**：暫停時停止計時與連擊衰減並遮蔽棋盤。
- **3 套高辨識度扁平 SVG 圖庫（共 60 個客製圖示）**：
  - **鮮果自然 (Fresh Classic)**
  - **可愛動物 (Cute Animals)**
  - **高對比符號 (Bold Symbols — 色盲友善輪廓)**
  - 支援**對局中即時切換圖案主題**而不重置進度。
- **本地紀錄與統計**：自動儲存各難度（計時／休閒）最高分、最快通關時間、最高連擊、勝場數與最高闖關進度。
- **Web Audio 合成音效**：無需外部音檔，依連擊數自動升調。

---

## Controls / 操作與快捷鍵

- **滑鼠 / 觸控**：點擊兩個相同圖案方塊即可連線消除；點擊不同圖案會立即切換選取。
- **`H`**：指南針提示 (Hint)
- **`S`**：重列洗牌 (Shuffle)
- **`B`**：炸彈消除 (Bomb)
- **`P` / `Space`**：暫停 / 繼續 (Pause / Resume)
- **`Esc`**：關閉設定或紀錄視窗

---

## Development / 本機開發

```bash
npm install
npm run dev       # 啟動開發伺服器
npm test          # 執行 Vitest 單元與元件測試
npm run build     # TypeScript 型別檢查與 Vite 正式建置
npm run preview   # 預覽建置結果
```

---

## Documentation / 專案文件

- [AGENTS.md](AGENTS.md) — AI Agent 協作規範、架構不變量與新增遊戲步驟
- [CONTRIBUTING.md](CONTRIBUTING.md) — 協作指南、圖庫規範與 PR 流程
- [PROGRESS.md](PROGRESS.md) — 開發進度追蹤、部署資訊與後續路線圖
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — 平台架構、演算法與資料儲存說明

---

## CI/CD & Vercel Deployment

- `.github/workflows/ci.yml`：PR 與非 `main` 分支自動執行 `npm test` + `npm run build`。
- `.github/workflows/deploy-vercel.yml`：推送至 `main` 分支時自動測試、建置並部署至 Vercel Production。需於 GitHub Repo 設定以下 Secrets：
  - `VERCEL_TOKEN`
  - `VERCEL_ORG_ID`
  - `VERCEL_PROJECT_ID`
