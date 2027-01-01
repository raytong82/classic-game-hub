# 連連看二人連線對戰 — 技術可行性研究報告

**日期**：2026-12-26  
**範圍**：`classic-game-hub`（`QQ 風格連連看`）  
**部署條件**：靜態 SPA + Vercel Hosting + 離線優先 PWA  
**成本目標**：優先 **\$0／免費額度** 方案，同時評估兩種玩法模式  

---

## 1. 執行摘要（TL;DR 結論）

> **結論：高度可行，可於 \$0 免費額度內上線，且完全不影響現有離線 PWA 體驗。**

- **最推薦玩法（Phase 1 MVP）**：**模式 A — QQ 經典「同種子各自同盤競速＋干擾道具」**。雙方使用同一組隨機種子產生完全相同的棋盤，只需同步輕量級事件（`match` / `progress` / `item` / `win`），網路延遲容忍度極高、**完全不會發生搶消衝突**。
- **最推薦免費架構**：
  1. **首選：Firebase Realtime Database（Spark 免費方案）** 或 **Cloudflare Workers + Durable Objects（免費方案／PartyKit）**。
     - 若重視「開發最快、零維運、永久免費額度不休眠」，優先推薦 **Firebase RTDB Spark**。
     - 若重視「真正低延遲 WebSocket、權威房間伺服器防作弊、未來擴充五子棋與同盤搶消模式」，優先推薦 **Cloudflare Durable Objects / PartyKit**。
  2. **不推薦單獨依賴 Vercel Serverless Functions**（無持久化 WebSocket）或 **無 TURN 的純 WebRTC P2P**（行動網路 4G/5G 與企業防火牆下約有 **10–15%** 連線失敗率）。

---

## 2. 現有部署限制（Vercel Hosting）

本專案部署於 **Vercel 靜態 SPA + Serverless Functions**：
- Vercel 標準 Serverless Functions **不支援長連線 WebSocket**（HTTP 請求有執行時間上限且無共享記憶體房間狀態）。
- 因此任何即時二人連線功能都需要一個「外部輕量即時通道／信令層」——**但前端本身仍繼續免費託管於 Vercel**，無須搬遷整個專案。

---

## 3. 兩種玩法模式比較

### 模式 A：QQ 經典「同種子各自同盤競速 + 互丟干擾道具」（推薦首發）
- 雙方各自操作自己畫面上的棋盤，**開局共用同一組 `seed`**（利用確定性 PRNG 如 Mulberry32），保證起手難度與版面 100% 公平。
- 連擊達標可送出經典 QQ 干擾道具（例如：對手棋盤「重排一次」、「凍結 2 秒」、或「增加一對干擾方塊」）。
- **優點**：零競態衝突（No Race Conditions）、150–300ms 延遲完全無感、封包極小（每步 `< 200 bytes`）、邏輯幾乎完全沿用現有純引擎。
- **缺點**：不能看到對方正在搶點同一個方塊（仍可顯示對手即時剩餘對數進度條／縮圖）。

```mermaid
sequenceDiagram
  participant Host as 房主 (P1)
  participant Relay as 即時通道 (DO / RTDB / Supabase)
  participant Guest as 訪客 (P2)
  Host->>Relay: createRoom(seed, difficulty, shiftMode)
  Guest->>Relay: joinRoom(roomCode)
  Relay-->>Host: start(startAt, seed)
  Relay-->>Guest: start(startAt, seed)
  Host->>Relay: match(pairIndex, remainingPairs, combo, score)
  Relay-->>Guest: opponentProgress(...)
  Host->>Relay: sendItem("freeze" | "shuffle")
  Relay-->>Guest: applyPenalty(...)
  Guest->>Relay: finish(win, elapsedMs, finalScore)
  Relay-->>Host: matchResult(winner)
```

### 模式 B：同盤即時「搶消對戰 / 雙人合作」
- 雙方操作**同一張共享棋盤**，誰先連線成功該對方塊就歸誰消（或合作一起清空棋盤拼最快時間）。
- **技術挑戰**：當 P1 與 P2 在 50ms 內同時點擊同一顆方塊 `(r, c)`，**必須有單一權威仲裁者（Authoritative Sequencer）**決定誰的消除先成立、誰被退回，否則會出現「兩邊畫面方塊不同步」的嚴重 Bug。
- **優點**：互動感最強、非常適合合作破關模式（親子／情侶同樂）。
- **缺點**：需要伺服器端鎖定／序號版本號（`version` / `seq`）或交易（RTDB `runTransaction`／Durable Object 單線程狀態機）；開發複雜度為模式 A 的 **2–3 倍**。

```mermaid
sequenceDiagram
  participant P1 as 玩家 1
  participant Auth as 權威房間 (Durable Object)
  participant P2 as 玩家 2
  P1->>Auth: tryMatch(v=12, a, b)
  P2->>Auth: tryMatch(v=12, b, c)
  Auth->>Auth: 驗證 v===12 且路徑合法 → 先到先得
  Auth-->>P1: matchAccepted(v=13, by=P1, a, b)
  Auth-->>P2: matchAccepted(v=13, by=P1, a, b)
  Auth-->>P2: matchRejected(v=13, reason="tile_taken")
```

| 比較項目 | 模式 A：同種子各自競速 | 模式 B：同盤搶消 / 合作 |
| --- | --- | --- |
| 競態衝突風險 | 無 | 高（必須單一權威仲裁） |
| 延遲敏感度 | 低（`< 300ms` 皆順暢） | 高（建議 `< 100ms`） |
| 開發工時預估 | 2–4 天 | 5–9 天 |
| 還原 QQ 連連看經典體驗 | **極高**（原版即各自棋盤＋干擾道具） | 中（創新合作／搶答感） |
| 適合搭配本機引擎 | 幾乎 100% 複用 | 需抽出確定性移動套用器與版本號 |

---

## 4. 五種連線架構與免費額度比較矩陣

| 方案 | 免費額度（約） | 連線穩定度 / 穿透率 | 延遲 | 權威仲裁 / 防作弊 | 主要缺點 / 注意事項 | 推薦度 |
| --- | --- | --- | --- | --- | --- | --- |
| **1. Cloudflare Workers + Durable Objects（含 PartyKit）** | 100k requests/day；支援 Hibernatable WebSockets | **99%+**（全球邊緣節點） | **極低（20–60ms）** | **原生單線程房間狀態機**，完美支援模式 A & B | 需另建獨立小型 Worker Repo/子目錄部署 | ⭐⭐⭐⭐⭐ **技術最佳** |
| **2. Firebase Realtime Database（Spark Free）** | 100 同時連線、1GB 儲存、10GB/月下載 | **99%+** | 低（50–120ms） | 可用 `runTransaction` + Security Rules；複雜路徑驗證仍偏有限 | 超過 100 同時在線需升級；不適合純大量廣播 | ⭐⭐⭐⭐⭐ **最快免維運** |
| **3. Supabase Realtime（Broadcast + Presence）** | 200 同時連線、2M 訊息/月、免費 DB | **99%+** | 低（50–120ms） | Broadcast 本身無伺服器邏輯（需搭 Edge Function） | **免費專案 7 天無活動會自動暫停**，需手動喚醒 | ⭐⭐⭐☆ |
| **4. WebRTC DataChannel P2P（PeerJS / STUN）** | 完全免費（若自備免費 STUN）；含免費 TURN（如 Cloudflare/Metered）有流量上限 | **85–90%**（無 TURN 時 4G CG-NAT／公司防火牆會連不上） | 極低（直連） | 房主即仲裁者（房主可作弊、斷線整局中斷） | NAT 穿透失敗體驗差；必須準備 TURN fallback | ⭐⭐☆ |
| **5. Ably / Pusher Free 或自架 Node WS** | Ably 200 連線/6M msg；Pusher 100 連線/200k msg/天 | **99%+** | 低 | 純 Pub/Sub 無伺服器仲裁（除非自架） | 自架 WS（Fly/Render）免費方案有冷啟動休眠 | ⭐⭐⭐ |

---

## 5. 推薦架構與訊息協定設計

### 推薦路線：**Cloudflare Durable Objects（或 Firebase RTDB Spark 快速 MVP）**

1. **為何優先考慮 Cloudflare Durable Objects？**
   - 單一房間對應一個 Durable Object，天生就是 **Single-Threaded Authoritative Server**，同時通吃：
     - 模式 A（連連看各自競速＋干擾道具）
     - 模式 B（連連看同盤搶消／雙人合作）
     - 未來延伸：**五子棋線上對戰**（本專案已實作 `gomoku`！）
   - 專案原本的 `pathfinder.ts` 是純 TypeScript 零依賴模組，**可以直接被 Cloudflare Worker import 共用**，伺服器端驗證每一步連線合法性（防外掛／作弊）。
2. **極簡 JSON 協定草案（`v1`）**

```ts
// Client -> Server
type ClientMsg =
  | { type: 'room:create'; difficulty: 'easy' | 'normal' | 'hard'; shiftMode: ShiftMode; duelMode: 'race' | 'shared'; name: string }
  | { type: 'room:join'; roomCode: string; name: string }
  | { type: 'room:ready'; ready: boolean }
  | { type: 'game:match'; seq: number; a: GridPos; b: GridPos }
  | { type: 'game:item'; item: 'freeze' | 'shuffle' }
  | { type: 'game:ping'; ts: number };

// Server -> Client
type ServerMsg =
  | { type: 'room:state'; roomCode: string; players: PlayerInfo[]; hostId: string; status: 'waiting' | 'countdown' | 'playing' | 'ended' }
  | { type: 'game:start'; seed: number; startAt: number; seq: number; duelMode: 'race' | 'shared' }
  | { type: 'game:progress'; playerId: string; remainingPairs: number; score: number; combo: number }
  | { type: 'game:sharedMatch'; seq: number; byPlayerId: string; a: GridPos; b: GridPos }
  | { type: 'game:reject'; seq: number; reason: 'tile_taken' | 'invalid_path' }
  | { type: 'game:penalty'; fromPlayerId: string; item: 'freeze' | 'shuffle' }
  | { type: 'game:over'; winnerId: string | 'draw'; summary: Record<string, PlayerSummary> };
```

### 防作弊、公平性與斷線處理
- **公平性**：由伺服器生成 32-bit `seed`，透過確定性 PRNG（如 Mulberry32）取代 `Math.random()`；重列洗牌也走同一 PRNG 序列。
- **防作弊**：模式 A 與模式 B 皆可於伺服器端直接執行 `findConnectionPath(board, a, b)` 驗證；若為純 Firebase RTDB 方案，則搭配最短間隔節流（min 120ms/pair）與結果交叉確認。
- **斷線重連**：保留 15–30 秒寬限期（Grace Window）；玩家重開網頁帶回 `sessionToken` 即可拉取目前 `seq` 快照與雙方分數續玩；逾時則判定對手勝出。
- **開房體驗**：4–6 碼大寫英數房號＋一鍵複製邀請連結（`/games/lianliankan?room=AB3K9Q`），免登入即可與親友對戰。

---

## 6. 與現有「完整離線 PWA」的共存策略

- **完全分離、零污染離線功能**：
  - 所有單人與本機雙人遊戲（連連看單機、五子棋、記憶翻翻樂、掃雷、2048、寶石對對碰、數獨）**永遠不依賴任何網路請求**。
  - 在「連連看 → 二人連線」入口直接檢查 `isOnline`：
    - 離線時按鈕停用並顯示「需要網際網路連線（單機模式可離線遊玩）」。
    - Workbox **絕不快取** WebSocket / API 即時連線端點。
  - 動態載入（Lazy Load）連線 SDK，未開啟連線模式的玩家不增加首屏體積。

---

## 7. 分階段實作路線圖（待使用者審閱確認）

1. **Phase 0（前置重構，約 0.5 天）**：
   - 在 `src/games/lianliankan/engine/board.ts` 抽離確定性 `createSeededRng(seed)`（順便支援每日挑戰種子）。
2. **Phase 1 — MVP：模式 A 同種子競速對戰（約 2–4 天）**：
   - 建立房號大廳、準備狀態、3-2-1 倒數同步、即時對手剩餘對數條、連擊干擾道具（凍結／重排）、斷線倒數與再戰一局。
3. **Phase 2 — 同盤搶消／雙人合作 + 五子棋連線（約 4–6 天）**：
   - 以 Durable Object 單線程版本號仲裁（`seq`）支援同盤搶消與雙人合作破關。
   - 複用相同房間框架，順勢解鎖 **五子棋線上雙人對弈**！

---

## 8. 已採納決策與零扣費啟動步驟（`v0.3.0` 更新）

> **使用者已選定方案：嚴守零扣費風險 — Firebase Cloud Firestore（Spark 永久免費方案，不綁定信用卡）**

- **已完成的準備工作（`v0.3.0`）**：
  - 已確認既有 GCP 專案 `project-for-ray` 為 **`billingEnabled: true`**，因此**未在該專案啟用任何 Firebase / Firestore API**，亦已移除本地 `.firebaserc` 與 `firebase` 暫時依賴，確保零扣費風險。
  - 已於 `src/games/lianliankan/engine/board.ts` 抽出確定性 Mulberry32 PRNG **`createSeededRng(seed)`**，支援連連看模式 A（同種子各自同盤競速＋干擾道具）與未來每日挑戰。
  - 已於 `vite.config.ts` 的 Workbox 設定加入 `navigateFallbackDenylist: [/^\/__/]`，避免未來整合 Firebase Auth/OAuth 保留路徑時受到 SPA fallback 幹擾。
- **首發對戰範圍**：**連連看（模式 A 同種子競速）＋五子棋線上雙人對戰** 共用同一套房號系統與 Firebase Anonymous Auth（或 Google Sign-In）＋ Firestore Security Rules。
- **套件相容性備註**：`firebase@12+` 在 Node.js 22 會顯示 `EBADENGINE` 警告（要求 Node `>=24.12.0`）；後續正式接入時將鎖定 `firebase@^11` 或確認 CI Node 版本。

### 只需 3 步驟建立「免信用卡、永久免費 Spark」Firebase 專案

1. 前往 [Firebase Console](https://console.firebase.google.com/?utm_source=antigravity)，點擊 **建立 Firebase 專案（Create a project）**。
2. 輸入專案名稱（例如 `classic-game-hub-free`），可關閉 Google Analytics，**過程中完全不綁定任何帳單帳戶或信用卡**（確認方案顯示為 **Spark** `$0/月`）。
3. 進入專案設定複製 **Project ID** 回傳給我，下一輪即可一鍵完成 Firestore 資料庫、Security Rules 稽核部署、連連看與五子棋線上對戰房號大廳！

---

## 9. `v0.4.0` 正式接入與安全審查紀錄（2026-12-27）

> **已完成零扣費 Firebase Spark 上線**：所有功能皆使用免綁卡專案 **`classic-game-hub-7fa8f`**（`billingEnabled: false`），原有計費專案 `project-for-ray` 完全未觸碰。

- **雲端資源**：
  - Project ID：`classic-game-hub-7fa8f`（`.firebaserc` 已綁定）
  - Firestore Native `(default)`：`asia-east2`（香港）、`STANDARD`、`freeTier: true`、`REALTIME_UPDATES_MODE_ENABLED`
  - Web App ID：`1:393117603283:web:738d4ca4308fe176d9cb26`（設定檔 `firebase-applet-config.json`）
  - Firebase Auth：**Google Sign-In**（`signInWithPopup`），授權網域：`classic-game-hub-7fa8f.firebaseapp.com`、`classic-game-hub-7fa8f.web.app`、`localhost`、`classic-game-hub.vercel.app`
- **套件與離線隔離**：
  - 鎖定 `firebase@^11`（Node 22 零 `EBADENGINE` 警告）。
  - 所有 Firebase 匯入僅存在於 `src/platform/online/` 與延遲載入的 `*OnlineView.tsx`；主打包 `index-*.js`（`306.48 kB`）**零 Firebase 程式碼**，確保離線單機完全不受影響。
- **Security Rules 與審查結果**：
  - `firestore.rules` 經獨立 `firebase-rules-auditor` 三輪審查（R1: 2/5 → R2: 2/5 → **R3: 4/5，0 Critical / 0 Major，僅 Minor 建議**）。
  - 已發布 ruleset：`projects/classic-game-hub-7fa8f/rulesets/70ea7131-55fd-4a1e-95d3-e7b993cf97e6`（`2026-12-27T01:09:49.968424Z`）。
  - 主要防護：未登入拒絕存取、零 PII 儲存（僅暱稱）、房間成員限定讀取／列表、原子化開房與刪房（防孤立 `players` 文件）、獨立 `lastClearAt` (+200ms) 與攻擊 `1000ms` 冷卻、精確 `180s` 伺服器時鐘逾時邊界、連擊階梯式分數上限、`pending_outcome` 雙邊勝負驗證與不可竄改的 `/moves`、`/clears`、`/attacks` 日誌。
  - **Prototype 備註（R3 Minor 項目）**：在無 Admin SDK 後端的 Spark 純前端架構下，連連看 `viaBomb` 上限、逾時結算與種子隨機性無法進行伺服器端完整重播仲裁；目前適合親友休閒對戰，若未來開放大規模公開排名賽，建議改用 Cloud Functions 或 Cloudflare Durable Objects 作為權威仲裁層。

---

## 10. `v0.5.0` 第一波雙人擴充與安全加固紀錄（2026-12-27）

- **新增雙人模式（共用 `classic-game-hub-7fa8f` Spark 零扣費架構）**：
  - **黑白棋線上雙人**（`othelloRooms` + `/moves`）：支援自動讓手、和棋提議、認輸、`+20/-19` 翻子上下界與 `lastMoveBy` 即時重播驗證。
  - **記憶翻翻樂本機／線上雙人**（`memoryRooms` + `/turns`）：共用 60 款扁平 SVG、配對成功連翻、`matchedMask` 零讀取一致性檢查與 `/turns` 完整重播驗證。
  - **掃雷搶旗本機／線上雙人**（`mineFlagsRooms` + `/moves`）：MSN 經典 `10×10`（19 雷先搶 10）／`16×16`（51 雷先搶 26）、踩雷 +1 分連踩、`revealedMask` 零讀取檢查與安全展開重播驗證。
- **統一安全強化**：
  - **終止式爭議流程（`void`/`disputed`）**：所有 5 款線上遊戲（含五子棋）於 `pending_outcome` 驗證失敗或主動檢舉異常時，皆終止於 `completed` / `winner: 'void'`（或 `winnerId: 'void'`）/ `endReason: 'disputed'`，杜絕駁回後死鎖與抹除勝局攻擊。
  - **連連看確定性重播與雙邊逾時驗證**：新增 `src/games/lianliankan/engine/onlineReplay.ts`（`deriveLlkShuffleRng` + `replayLlkClears`，7 項單元測試通過）、`shufflesBefore`（`0..12`）、`bombsUsed`（`0..1`）、10 秒伺服器連擊連續上限（本機 9 秒提前重置）、干擾重列攻擊時間戳排序，並將 180 秒逾時改經 `pending_outcome`（`pendingEndReason: 'timeout'`）重播驗證雙方 `/clears` 前綴（棄置滿 15 秒則作廢）。
  - **非同步競態與隱私強化**：`OthelloOnlineView` 與 `MineFlagsOnlineView` 加入 `liveVerifyPending` 鎖定、精簡依賴陣列與暫時落後重試；`generateRoomCode` 改用 `crypto.getRandomValues`；`handleFirestoreError` 移除主控台錯誤中的 Email 欄位。
- **獨立安全審查與發布**：
  - `firebase-rules-auditor` 四輪審查：R1 (`3/5`) → R2 (`3/5`) → R3 (`3/5`) → **R4 (`4/5`，0 Critical / 0 Major / 0 Moderate，僅 Minor 項目)**。
  - 已發布並驗證啟用 ruleset：`projects/classic-game-hub-7fa8f/rulesets/b27a7f07-ce67-42c8-8a71-4130cfdc0b92`（`2026-12-27T05:31:10.384990Z`）。
- **Prototype 限制聲明**：在 Spark 純前端無 Admin SDK 的架構下，`llkRooms`、`memoryRooms` 與 `mineFlagsRooms` 需將 `seed` 提供給同房玩家以利本機重建與驗證棋盤，且雙方皆具備作廢爭議權（不會竊取勝局）。**僅適合親友休閒同樂**；未來若需公開配對或排名競賽，請將種子與權威仲裁遷移至 Cloud Functions 或 Cloudflare Durable Objects。

---

## 11. `v0.5.1` 審查補強與雙人可用道具視覺回饋（2026-12-27）

- **R4 建議補強項目完成**：
  - `src/platform/online/llkService.ts` 新增 `fetchLlkPlayers(roomCode)`；`LianliankanOnlineView.tsx` 的 `verifyPendingOutcome` 與 `handleClaimTimeout` 改直接向伺服器讀取權威玩家文件（與 `/clears`、`/attacks` 平行載入），並加入未完成伺服器時間戳重試、缺漏攻擊時間戳 fail-closed（`Number.POSITIVE_INFINITY`）、`!==` 筆數不一致重試與 `busy` 防連點鎖。
  - `firestore.rules`（`validLlkClearProgressDelta`）於 `viaBomb == true` 分支補上 10 秒連擊連續上限；前端 `serverComboStale` 門檻收緊至 `8000ms`（預留 2 秒網路 RTT 與重試緩衝），過期使用炸彈同步將本機 `combo` 歸零。
  - `src/games/lianliankan/engine/onlineReplay.ts` 於傳入 `receivedShuffleAttackTimesMs` 時強制要求每筆清除具備有限數值 `createdAtMs`（否則回傳 `missing_timestamp`），並新增單元測試。
  - `firestore.rules`（`validGomokuMove`）限制棋盤滿 225 子時不得留在 `active`，強制轉入 `pending_outcome`。
- **獨立安全審查（R5）與發布**：
  - `firebase-rules-auditor` R5 審查評分：**`4/5`（0 Critical / 0 Major / 0 Moderate，零迴歸）**。
  - 已發布並驗證啟用 ruleset：`projects/classic-game-hub-7fa8f/rulesets/72e90dda-adc0-4e39-9de8-04598ad817f0`（`2026-12-27T09:55:12.533997Z`）。
- **雙人對戰可用道具視覺回饋**：
  - 新增純 UI（零 Firebase 匯入）的 `LlkDisruptToolbar.tsx`：3 格連擊充能進度、發動提示膠囊 (`⚡ 可發動 ×N` / `READY ×N`)、冰凍／重列雙按鈕發光外框與斜向微光掃過、解鎖彈跳動畫、冷卻中狀態與 `10/10` 上限狀態。
  - `PowerUpDock.tsx` 升級發光／微光／綠點狀態提示並新增 `versusMode` 模式；五子棋與黑白棋之本機雙人 `建議`/`悔棋`、線上讓手與和棋提議橫幅亦統一套用 `data-tool-ready` 與 `@media (prefers-reduced-motion: reduce)` 無障礙靜態回饋。

---

## 12. `v0.6.0` MSN 經典遊戲擴充與全 13 款雙人連線紀錄（2026-12-27）

- **遊戲總數擴充至 19 款（10 款 MSN 經典、5 款微軟經典、13 款雙人遊戲皆支援本機／線上 2P）**：
  - 新增 7 款完整可玩遊戲：**西洋跳棋 (Checkers)**、**四子棋 (Four in a Row)**、**井字過三關／無限過三關 (Tic Tac Toe Classic & Infinity)**、**奇雞連連 (Gobblet Gobblers)**、**西洋雙陸棋 (Backgammon)**、**海戰棋 (Battleship)**、**蜂巢寶石 (Hexic)**。
  - 升級 **寶石對對碰 (Gem Swap / Bejeweled)**：保留特效升級並新增 **本機 20 步共享棋盤雙人對決** 與 **線上 120 秒同種子競速**。
  - 大廳新增 **`MSN 經典`** 分類分頁與可跨分類組合的獨立 **`只看雙人對戰` / `2P Only`** 切換開關。
- **新增 3 組共用 Firestore 集合（總計 8 大房間集合，沿用零扣費 `classic-game-hub-7fa8f` Spark 專案）**：
  - **`boardRooms` + `/moves/{turnIndex}`**：共用服務 `boardRoomService.ts` 支援西洋跳棋、四子棋、井字／無限過三關、奇雞連連與西洋雙陸棋（確定性 `deriveBackgammonDice` 擲骰重播）；加入 `isValidInitialBoardState` 鎖定 5 款遊戲初始盤面、`createdAt` 奇偶公平隨機先後手、跨遊戲加房防護與非奇雞連連禁止宣稱對方獲勝。
  - **`battleshipRooms` + `/shots/{turnIndex}`**：採用 **SHA-256 雜湊承諾＋終局公開驗證**（`runTransaction` 防止雙邊同時鎖定競態、`localStorage` `cgh_v1_bs_secret_<roomCode>` 防重整遺失、`sunkShip` 列舉約束、單格網格變化驗證、900ms 射擊紀錄重試、非勝方確認、20 秒公開逾時與 120 秒棄局作廢）。
  - **`raceRooms` + `/players/{uid}` + `/moves/{uid}_{moveIndex}`**：共用服務 `raceRoomService.ts` 支援蜂巢寶石與寶石對對碰 120 秒同種子競速（`syncBusyRef`＋170ms 用戶端冷卻＋RNG 狀態回滾防競態、150ms 伺服器冷卻、房主即時／房客 3 秒備援逾時結算與 15 秒棄置作廢）。
- **獨立安全審查（R6→R7）與發布**：
  - `firebase-rules-auditor` R6 (`2/5`) → R7 (**`4/5`，0 Critical / 0 Major / 0 Moderate**，僅 5 項 Minor 建議)；並將 `validBsReply` 的 12 個 `let` 拆分為輔助函式以符合 Firestore 單函式 10 個 `let` 上限（語意完全相同，`154,475` bytes）。
  - 已發布並驗證啟用 ruleset：**`projects/classic-game-hub-7fa8f/rulesets/87dff8de-f508-407a-b1b1-0a6f1458fb35`**（`2026-12-27T10:49:44.846016Z`）。
- **Prototype 限制聲明**：在 Spark 純前端無 Admin SDK 的架構下，`llkRooms`、`memoryRooms`、`mineFlagsRooms`、西洋雙陸棋（`boardRooms`）與 `raceRooms`（蜂巢寶石／寶石對對碰）會將 `seed` 提供給同房玩家以供本機重建與驗證棋盤／骰點，**僅適合親友休閒同樂**。若未來開放公開配對或排名賽，請將種子、海戰棋驗證與權威仲裁遷移至 Cloud Functions 或 Cloudflare Durable Objects。

---

## 13. `v0.7.0` 7 款新遊戲擴充、零位移視覺與規則 R9 加固紀錄（2026-12-29）

- **遊戲總數擴充至 26 款（12 款 MSN 經典、6 款微軟經典、17 款雙人遊戲皆支援線上 2P）**：
  - 新增 7 款遊戲：**經典俄羅斯方塊 (Tetris)**（`raceRooms` 120s）、**點格棋 (Dots and Boxes)**（`boardRooms` `4x4`/`5x5`）、**暗棋／象棋翻翻棋 (Banqi)**（`boardRooms` `standard`）、**麻將接龍 (Mahjong Solitaire)**（微軟經典單機）、**鋤大 D／大老二 (Big Two)**（四人 AI 單機）、**泡泡龍 (Bubble Shooter)**（MSN 經典單機）、**珠璣妙算／猜密碼 (Mastermind)**（`raceRooms` 120s）。
  - 全面落實 **零位移發光特效**（禁止 hover/active/match 移動元件）、**連連看 60 款高辨識圖示＋外框色＋幾何角標**，以及全遊戲 **`100dvh` 零捲動行動版面＋`LandscapeHintBar`**。
- **共用房間擴充與安全加固（沿用零扣費 `classic-game-hub-7fa8f` Spark 專案）**：
  - `boardRooms` 擴充至 7 款遊戲：新增 `isValidBoardStateFormat` 逐遊戲正則格式驗證（更新與建立皆套用）、`boardState`/`stateAfter`/`payload` `trim()` 非空白檢查、`dotsboxes` `5x5` 最少勝利回合修正為 `36`、和棋提議僅開放 `checkers`/`connect4`/`banqi`/`tictactoe(classic)`/`dotsboxes(4x4)`，並於全部 5 個回合制房間集合補上 20 秒 `pending_outcome` 棄置作廢退路（`BanqiOnlineView` / `DotsBoxesOnlineView` 已接出按鈕）。
  - `battleshipRooms`：補上 `hit == true || sunkShip == ''` 不變量，並將公開格式收緊為單行 `{"fleet":[...],"salt":"<24-hex>"}`。
  - `raceRooms` 擴充至 4 款遊戲（新增 Tetris / Mastermind）：修正 **1-indexed `moveIndex` (`1..300`)**、加入 `validRaceScoreDelta` 分遊戲單步分數上限（Mastermind `<= 3000`、Tetris `<= 12000`、Hexic/Gem Swap `<= 25000`）、將 `lastSentAtRef`/`lastLockSentAtRef` 移至 `await` 後的 `finally`、將 Tetris 鎖塊移出 React `setState` updater（改用 `stateRef`），並加入 1500ms 逾時結算重試。
  - `llkRooms`：補上 `iconId.trim().size() >= 1`，並同步更新 `firebase-blueprint.json`（`LlkClear.iconId` 與 `BoardRoom.boardState` `minLength: 1`）。
- **獨立安全審查（R8→R9）與發布**：
  - `firebase-rules-auditor` R8 (`3/5`) → **R9 (`4/5`，0 Critical / 0 Major / 0 Moderate，僅 5 項 Minor 建議)**。
  - 已發布並驗證啟用 ruleset：**`projects/classic-game-hub-7fa8f/rulesets/8f447629-1799-49c9-94a4-8d246255c309`**（`2026-12-29T06:10:51.577001Z`，`157,759` bytes）。
- **Prototype 休閒親友賽聲明**：俄羅斯方塊（未來 7-bag 方塊序列）、暗棋（未翻開棋子位置）與珠璣妙算（每回合密碼）與其他種子對戰一樣會將 `seed` 公開給同房玩家以供用戶端重播驗證，**僅適合親友休閒同樂**；公開配對或排名賽前必須將種子與仲裁邏輯遷移至可信後端。

---

## 14. `v0.8.0` 34 款遊戲／24 款線上 2P 擴充與規則 R11 滿分（5/5）紀錄（2027-01-01）

- **遊戲總數擴充至 34 款（12 款 MSN 經典、6 款微軟經典、24 款雙人遊戲皆支援線上 2P）**：
  - **2 款既有單機升級線上 2P 競速 (`raceRooms`)**：**經典數獨 (`sudoku`)**、**空當接龍 (`freecell`)**（120 秒同種子／同牌局編號競速，Windows + 2P 擴充至 2 款）。
  - **4 款全新回合制桌遊／骰子 (`boardRooms`)**：**西洋棋 (`chess`)**、**中國象棋 (`xiangqi`)**、**快艇骰子 (`yahtzee`)**、**中國跳棋 (`chinesecheckers`)**。
  - **4 款全新益智／街機**：**數字華容道 (`sliding15`，含 `raceRooms` 120 秒線上 2P 競速)**、**貪食蛇 (`snake`)**、**數織 (`nonogram`)**、**打磚塊 (`breakout`)**。
- **規則與同步全面加固（完整關閉 R9 全部 5 項 Minor 建議與 R10 3 項 Major）**：
  - `llkRooms`：將 180 秒時間門檻移入 `status == 'playing'` 分支，確保 `pending_outcome` 逾時 15 秒後可順利作廢。
  - `battleshipRooms`：公開格式收緊為精確 5 艦 `PlacedShip`（`{id,r,c,horizontal}`）正則檢查。
  - `raceRooms`（擴充至 7 款）：新增 `validRaceMaxComboDelta` 連擊步幅上限，並於 `TetrisOnlineView` / `MastermindOnlineView` 加入 `syncHaltedRef` 雙重失敗停佇、`seededRoomRef`/`remainingMsRef` 防護、`triggerClaim` `cancelled` 旗標與 `submitLockRef`。
  - `boardRooms`（擴充至 11 款）：補齊 `drawOk`（納入 `chess`/`xiangqi`/`yahtzee`）與 `winOk`（納入 `yahtzee` 雙邊終局計分），並確保全部 4 款新棋類線上檢視統一使用 Firebase Auth UID（`room.p1Id`/`room.p2Id`）。
- **獨立安全審查（R10→R11）與發布**：
  - `firebase-rules-auditor` R10 (`2/5`) → **R11 (`5/5`，0 Critical / 0 Major / 0 Moderate / 0 Minor)**。
  - 已發布並驗證啟用 ruleset：**`projects/classic-game-hub-7fa8f/rulesets/416acbdc-b925-4acf-b3bb-b1d9d05a0103`**（`2027-01-01T01:47:56.469134Z`，`160,090` bytes）。

