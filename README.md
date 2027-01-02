# 經典小遊戲大廳 | Classic Game Hub

收錄 **34 款經典小遊戲**（含 **12 款 MSN 經典**、**6 款微軟視窗經典**、**24 款雙人對戰**）、支援 **完整離線 PWA（飛航模式也能隨時重整遊玩，附「更新版本」一鍵套用按鈕）**、**大廳即時搜尋／我的收藏（★）／最近遊玩**、**全遊戲 `100dvh` 零捲動行動優先版面**（寬版遊戲附可關閉橫向旋轉提示）、**零位移靜態發光特效**與大廳 **獨立 `只看雙人對戰` / `2P Only` 切換開關**。單機與本機雙人遊玩免登入、紀錄全存本機；所有 **24 款雙人遊戲**皆支援可選的 **Firebase Spark（\$0 免綁卡）線上雙人對戰**。介面預設繁體中文（附即時 `繁中 / EN` 切換），電腦與手機觸控皆可流暢遊玩。

An offline-ready, mobile-first zero-scroll (`100dvh`) modular PWA game hub featuring **34 classic games** (**12 MSN Classics**, **6 Windows Classics**, **24 2-Player games**), **bilingual lobby search, favorites (`★`), recently played strip, PWA update button**, **zero-movement glow FX**, a **60-icon high-contrast Lianliankan redesign**, an independent **`2P Only` toggle switch**, and optional **zero-billing Firebase Spark online 2-player rooms** across all 24 2P games.

---

## Lobby Quick Filters & UX Standards / 大廳篩選與設計標準

- **即時搜尋＋收藏＋最近遊玩**：支援中／英文即時關鍵字篩選、每張卡片右上角 `★` 一鍵收藏（儲存在本機 `cgh_v1_lobby_prefs`）與大廳頂部「最近遊玩」快速啟動列。
- **分類分頁**：`全部` (34) · `★ 收藏` · `MSN 經典` (12) · `微軟經典` (6) · `益智` · `棋類` · `街機` · `紙牌`
- **獨立雙人開關 (`只看雙人對戰` / `2P Only`)**：可與任一分類即時組合篩選（例如：`全部 + 2P` = 24、`MSN 經典 + 2P` = 10、`微軟經典 + 2P` = 2），並在開關上顯示目前符合的雙人遊戲數。
- **零位移專注特效（Zero-Movement FX）**：所有按鈕、方塊、棋子與道具僅使用發光、邊框色、明度與透明度回饋，**嚴格禁止懸停／點擊／提示／連鎖時的位移動畫或縮放**，確保競速對戰視線穩定不晃動。
- **行動優先零捲動（`100dvh` Zero-Scroll）**：所有 34 款遊戲在桌面 (`1280×800`)、手機直式 (`390×844`) 與緊湊直式 (`375×667`) 皆完全貼合單一畫面免上下捲動；寬版遊戲（`spider`、`freecell`、`backgammon`、`lianliankan-hard`、`minesweeper-16`、`mahjong`）於窄螢幕直式顯示可關閉的 `LandscapeHintBar` 橫向旋轉提示。

---

## 34 Classic Games / 已上線經典遊戲

1. **QQ 風格連連看 (Classic Lianliankan)** `[2P / 線上雙人]` — 經典兩轉折＋外框繞行消除、三段難度、7 種 QQ 移位規則、無計時模式、指南針提示 (`H`)、重列 (`S`)、炸彈 (`B`)。60 款高辨識扁平向量圖庫（如柑橘切片 vs 咬口紅蘋果）搭配彩色外框與幾何角落標記；行動版紀錄彈窗採零捲動卡片格線。支援 **線上雙人同種子競速＋冰凍／重列干擾道具（模式 A）**。
2. **經典五子棋 (Gomoku)** `[2P / 線上雙人]` — `15×15` 棋盤、三段 AI、執黑／執白、本機雙人、悔棋與建議，**支援線上雙人對弈**。
3. **黑白棋 (Othello / Reversi)** `[MSN 經典 / 2P / 線上雙人]` — `8×8` 棋盤、三段 AI（Hard depth-3 Alpha-Beta）、自動讓手、本機雙人與 **線上雙人對弈**。
4. **西洋跳棋 (Checkers)** `[MSN 經典 / 2P / 線上雙人]` — `8×8` 強制吃子、多重連跳、封王回頭跳、40 回合無吃子和局，支援三段 AI、本機雙人與 **線上雙人對弈**。
5. **四子棋 (Four in a Row)** `[MSN 經典 / 2P / 線上雙人]` — `7×6` 重力投子、三段 AI、建議與悔棋，支援本機雙人與 **線上雙人對弈**。
6. **井字過三關／無限過三關 (Tic Tac Toe Classic & Infinity)** `[MSN 經典 / 2P / 線上雙人]` — 「經典 3×3」與「無限過三關（每人最多 3 枚棋子，第 4 枚淘汰最早舊棋）」，雙規則皆支援 AI、本機與 **線上雙人對弈**。
7. **奇雞連連 (Gobblet Gobblers)** `[2P / 線上雙人]` — `3×3` 套娃疊棋！大中小棋子可覆蓋對手或移位（揭露對手連線判對方勝），支援 AI、本機與 **線上雙人對弈**。
8. **西洋雙陸棋 (Backgammon)** `[MSN 經典 / 2P / 線上雙人]` — 24 點暖木棋盤、吃子進 Bar、豹子四步與終局收子（Bearing Off），線上雙人採同種子確定性擲骰與全程重播驗證。
9. **海戰棋 (Battleship)** `[MSN 經典 / 2P / 線上雙人]` — `10×10` 艦隊部署、Hunt/Target 三段 AI、本機雙人隱私交接，**線上雙人採用 SHA-256 雜湊承諾＋終局公開驗證**。
10. **蜂巢寶石 (Hexic)** `[MSN 經典 / 2P / 線上雙人]` — `7×7` 六角蜂巢，旋轉三顆寶石凑出三角形與 6 連星寶石花環；支援單人、本機 15 回合對決與 **線上雙人 120 秒同種子競速**。
11. **記憶翻翻樂 (Memory Flip)** `[2P / 線上雙人]` — 沿用 60 款高對比圖庫＋角落標記、`3×4` / `4×4` / `4×6`、開局速記，支援 **本機雙人與線上雙人輪流翻牌**。
12. **經典掃雷 (Minesweeper)** `[微軟經典 / MSN 經典 / 2P / 線上雙人]` — `9×9` / `12×12` / `16×16`、首擊安全、1 次防爆撤銷，並內建 MSN **「雙人掃雷搶旗」（本機與線上 2P，先搶到 10／26 雷勝出！）**。
13. **新接龍 (Klondike Solitaire)** `[微軟經典 / MSN 經典]` — 抽 1／抽 3、四色花色切換、點一下智慧移牌、提示、悔步與自動收牌慶祝。
14. **空當接龍 (FreeCell)** `[微軟經典 / 2P / 線上雙人]` — 4 個暫存格＋4 個收牌疊＋8 列全明牌、牌局編號、智慧多重移動、安全自動收牌與悔步；**`v0.8.0` 新增線上 120 秒同牌局編號雙人競速**。
15. **蜘蛛紙牌 (Spider Solitaire)** `[微軟經典]` — 104 張牌與 10 列牌疊、單色／雙色／四色模式、自動收納 K→A、空列發牌防呆與提示（窄螢幕附橫向提示）。
16. **紅心大戰 (Hearts)** `[微軟經典]` — 四人對局（玩家＋3 AI）、傳牌階段、50/100 分賽制、黑桃 Q 警示與豬羊變色逆轉。
17. **2048 數字方塊 (2048)** — `3×3` / `4×4` / `5×5`、鍵盤／觸控滑動／方向鈕、5 步悔棋、方向建議與達成後繼續挑戰。
18. **寶石對對碰 (Gem Swap / Bejeweled)** `[MSN 經典 / 2P / 線上雙人]` — 零位移發光／雷射／彩虹閃電特效升級、本機 20 步雙人對決與 **線上雙人 120 秒同種子競速**。
19. **經典數獨 (Sudoku)** `[2P / 線上雙人]` — 離線即時產生保證唯一解的 `9×9` 題目、筆記草稿（自動消候選）、衝突紅底與單格提示；**`v0.8.0` 新增線上 120 秒同種子雙人競速**。
20. **經典俄羅斯方塊 (Tetris)** `[2P / 線上雙人]` — 7-bag 公平發牌、暫存 (Hold)、落點預覽 (Ghost)、滑動與觸控按鍵，**支援線上 120 秒同種子競速（休閒親友賽）**。
21. **點格棋 (Dots and Boxes)** `[MSN 經典 / 2P / 線上雙人]` — `4×4` / `5×5` 連環圈地對戰、三段 AI、**悔棋與 AI 建議提示**、本機雙人與 **線上雙人對弈（`4×4` 支援和棋提議）**。
22. **暗棋／象棋翻翻棋 (Banqi / Half-Board)** `[2P / 線上雙人]` — 32 子台灣暗棋、`4×8` / `8×4` 直橫自適應棋盤、首翻定色、兵卒剋將帥、砲隔山打牛、**悔棋與提示**與 50 步和局，含 AI、本機與 **線上雙人（休閒親友賽）**。
23. **麻將接龍 (Mahjong Solitaire)** `[微軟經典]` — 42 款高辨識扁平向量牌面（零 `<defs>`）、龜陣／金字塔／堡壘三種立體牌局、反向建牌保證可解、提示與洗牌（窄螢幕附橫向提示）。
24. **鋤大 D／大老二 (Big Two)** — 四人紙牌（玩家＋3 AI）、方塊 3 先出、單張／對子／三條／五張牌型（順子／同花／葫蘆／鐵支／同花順）、免捲動單排扇形手牌、排序與提示。
25. **泡泡龍 (Bubble Shooter)** `[MSN 經典]` — 牆壁反彈瞄準線、交換泡泡、色盲輔助圖案與懸空墜落加分，支援單手觸控、滑鼠與**鍵盤方向鍵／空白鍵發射／Shift 交換**。
26. **珠璣妙算／猜密碼 (Mastermind)** `[2P / 線上雙人]` — 三段難度、每色獨立幾何符號（色盲友善）、本機雙人隱私出題與 **線上 120 秒同種子競速（休閒親友賽）**。
27. **西洋棋 (Chess)** `[新登場 / 2P / 線上雙人]` — 完整規則（王車易位、吃過路兵、兵底線升變彈窗、將死／逼和／50 步和局）、三段 AI、悔棋與提示、本機雙人與 **線上雙人對弈**。
28. **中國象棋 (Xiangqi)** `[新登場 / 2P / 線上雙人]` — `9×10` 楚河漢界木質棋盤、完整規則（蹩馬腿、塞象眼、將帥照面、炮隔山打子）、三段 AI、悔棋與提示、本機雙人與 **線上雙人對弈**。
29. **快艇骰子 (Yahtzee)** `[新登場 / 2P / 線上雙人]` — 5 顆骰子、每回合最多擲 3 次、13 格計分板（上區 63 分加贈 +35、快艇 +50）、單人／AI／本機雙人與 **線上雙人確定性擲骰對戰**。
30. **中國跳棋 (Chinese Checkers)** `[新登場 / 2P / 線上雙人]` — 六芒星 121 洞棋盤、多段連續跳躍（BFS 路徑探索）、三段 AI、悔棋與提示、本機雙人與 **線上雙人對弈**。
31. **數字華容道 (15 Puzzle)** `[新登場 / 2P / 線上雙人]` — `3×3` / `4×4` / `5×5` 保證可解洗牌、支援點擊與鍵盤方向鍵滑動，以及 **線上 120 秒同種子雙人競速**。
32. **貪食蛇 (Snake)** `[新登場]` — 經典／穿牆模式、三段速度、零捲動 Canvas 棋盤、鍵盤 WASD／方向鍵＋行動觸控十字鍵與滑動手勢。
33. **數織／邏輯拼圖 (Nonogram / Picross)** `[新登場]` — `5×5`（6 題）與 `10×10`（6 題）經典像素圖庫、填色／打叉 (`×`) 切換、完成行列提示自動變淡、悔步與單格提示。
34. **打磚塊 (Breakout)** `[新登場]` — 多關卡彩色磚塊陣列、道具掉落（加寬擋板／多球／慢速）、3 條生命、滑鼠／觸控拖曳與鍵盤控制。

---

## Full Offline PWA / 完整離線與安裝方式

- **自動預快取**：透過 `vite-plugin-pwa` (Workbox) 預快取所有 **109 個建置資產（1980.60 KiB）**，包含所有 34 款遊戲與 24 個線上對戰延遲載入 chunks。
- **雙站自動部署（全球＋中國大陸可訪）**：
  - **GitHub Pages**：https://raytong82.github.io/classic-game-hub/（透過 `.github/workflows/deploy-pages.yml` 自動建置 `/classic-game-hub/` 子路徑與 `404.html` SPA 退路）
  - **Vercel**：https://classic-game-hub.vercel.app
- **行動優先手指手勢**：所有鍵盤操作遊戲皆完整支援觸控手勢 — 俄羅斯方塊（拖曳左右移、下拉軟降、快速下滑硬降、點擊旋轉、上滑暫存）、數字華容道（四方向滑動＋點擊）、貪食蛇（連續滑動即時轉向）、打磚塊（拖曳擋板＋點擊發球）、泡泡龍（按住拖曳瞄準＋放開發射）、2048（四方向滑動）。
- **離局存檔與接續遊玩（Save & Resume on Exit）**：全 34 款單機／本機雙人遊戲於中途離開時自動彈出確認視窗，可選擇「儲存進度並離開（`Save & Exit`，大廳卡片顯示 `可繼續 / Resume` 徽章）」、「重設遊戲並離開（`Reset & Exit`）」或「繼續遊玩（`Keep Playing`）」。
- **一鍵套用更新**：頂部導覽列偵測新版本 Service Worker 時顯示 `更新版本` / `Update` 按鈕，點擊即套用最新快取。
- **零負擔延遲載入**：Firebase Auth / Firestore SDK 僅在使用者開啟「線上雙人」時載入（主打包 `index-*.js` 不含任何 Firebase 程式碼，`MAIN_BUNDLE_CLEAN`）。
- **離線狀態提示**：頂部導覽列自動顯示 `可離線` (`Offline Ready`) 或 `離線模式` (`Offline`)。
- **加入主畫面當 App**：Chrome / Edge / Android 點擊 `安裝 App`；iOS Safari 透過「分享 → 加入主畫面」。
- **Vercel 快取策略**：`vercel.json` 對 `/sw.js` 與 `/manifest.webmanifest` 設定 `max-age=0, must-revalidate`。

---

## Online 2-Player Multiplayer / 線上雙人對戰（`v0.8.0` 已上線）

詳見完整技術報告：[docs/MULTIPLAYER_FEASIBILITY.md](docs/MULTIPLAYER_FEASIBILITY.md)
- **零扣費 Firebase Spark 專案**：`classic-game-hub-7fa8f`（`billingEnabled: false`，`\$0` 方案），Firestore Native `(default)` 位於 `asia-east2`（香港，`freeTier: true`）。
- **8 大 Firestore 房間集合涵蓋 24 款線上雙人遊戲**：
  - 專屬集合：`gomokuRooms`、`llkRooms`（含 `LlkDisruptToolbar` 與 `PowerUpDock`）、`othelloRooms`、`memoryRooms`、`mineFlagsRooms`。
  - 共用集合：
    - `boardRooms` + `/moves/{turnIndex}`（11 款）：西洋跳棋、四子棋、井字／無限過三關、奇雞連連、西洋雙陸棋、點格棋 (`4×4`/`5×5`)、暗棋 (`standard`)、**西洋棋 (`chess`)**、**中國象棋 (`xiangqi`)**、**快艇骰子 (`yahtzee`)**、**中國跳棋 (`chinesecheckers`)**。
    - `battleshipRooms` + `/shots/{turnIndex}`：海戰棋 SHA-256 雜湊承諾＋終局公開驗證（`hit`/`sunkShip` 約束、精確 5 艦 `PlacedShip` 公開格式、`localStorage` 斷線重整恢復）。
    - `raceRooms` + `/players/{uid}` + `/moves/{uid}_{moveIndex}`（7 款）：蜂巢寶石、寶石對對碰、俄羅斯方塊、珠璣妙算、**經典數獨 (`sudoku`)**、**空當接龍 (`freecell`)** 與 **數字華容道 (`sliding15`)** 120 秒同種子競速（1-indexed `moveIndex`、150ms 伺服器冷卻、序列化 200ms 用戶端節流、分遊戲單步分數與連擊上限）。
- **帳號與隱私**：僅於線上模式使用 Firebase Auth **Google Sign-In** 驗證 UID（不儲存或公開 Email）；單機與本機雙人遊戲完全免登入、可離線遊玩。
- **安全規則（Prototype 聲明）**：[firestore.rules](firestore.rules)（`160,090` bytes）經獨立 `firebase-rules-auditor` **`v0.8.0` R11 審查評分 5/5**（0 Critical / 0 Major / 0 Moderate / 0 Minor），已發布至 `(default)`（ruleset **`416acbdc-b925-4acf-b3bb-b1d9d05a0103`**）。在無 Admin SDK 後端的 Spark 純前端架構下，種子對戰房間會將 `seed` 暴露給同房玩家以供本機重繪與重播驗證，**僅適合親友休閒同樂**；未來若開放公開配對或排名賽，須將種子與仲裁邏輯遷移至可信後端。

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
- [docs/MULTIPLAYER_FEASIBILITY.md](docs/MULTIPLAYER_FEASIBILITY.md) — 連連看與 24 款遊戲二人連線技術研究報告

