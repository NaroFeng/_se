# 從 LLM API 到 Agent：系統介面與迴圈設計

> 一本以「閱讀為主、互動為輔」的技術書。用一個極簡 Python 專案（`app.py` / `test_app.py` / `error.log`）貫穿全書，
> 逐章拆解 LLM 應用真正的系統邊界：無狀態協定、Token 計費、結構化輸出、Function Calling、Agent 迴圈、
> 上下文治理、錯誤恢復與安全邊界。

- **純靜態離線 PWA**：Vanilla HTML5 / CSS3 / 原生 ES Module，零框架、零建置、零外部相依。
- **閱讀優先**：約 75% 敘事正文 + 25% 嵌入式步進除錯器，桌面閱讀欄 740px、行高 1.78。
- **雙視圖 I/O 檢視器**：`[ 重點解讀 ]` / `[ 原始 OpenAI JSON ]`，wire dump 可點擊欄位就地展開中文說明。

---

## 書本目錄

| 章節 | 主題 | 你會學到 |
|---|---|---|
| **Ch 1** | API 的物理本質——無狀態協定與 Token 計費 | 模型沒有記憶，記憶是你的 `messages` 陣列；重傳如何讓長對話成本變成平方級 |
| **Ch 2** | 讓文字變成介面——參數控制與結構化輸出 | `temperature` / `max_tokens` / `finish_reason` 決定什麼；JSON Mode 與 Structured Outputs 的保證邊界 |
| **Ch 3** | Function Calling——決策權與執行權分離 | `tools[]` 註冊、`tool_calls`、`tool_call_id` 因果配對；模型永遠碰不到你的電腦 |
| **Ch 4** | Agent 誕生——20 行程式碼的 `while` 迴圈 | Agent = 迴圈 + `MAX_STEPS`；ReAct 與真實封包欄位的一對一對應 |
| **Ch 5** | 記憶的極限——Context Window 與檢索本質 | Context Rot、按需檢索與 Token 預算；整包塞入 vs. 精準注入 94% 的差距 |
| **Ch 6** | 真實世界的失控——錯誤恢復與安全邊界 | 錯誤回饋自我修正、死迴圈熔斷、路徑沙盒與間接提示詞注入防護 |
| **Ch 7** | 架構選型——Prompt、Workflow 還是 Agent？ | 四層光譜與四問檢核；同一任務 Workflow 255 tokens vs. Agent 1,675 tokens |
| **附錄** | 從零手寫——最小可執行 Agent | 55 行純 `requests` 零框架 Agent，含逐段對照全書的地圖 |

---

## 技術特色

- **零建置架構**：原生 ES Module（`<script type="module">`），沒有 Vite、Webpack、React、Tailwind 或任何 CDN。
- **統一嵌入式步進除錯器**：每個除錯器都是「情境分頁 → Python 主機程式碼（行號 + 執行行高亮）→ 即時狀態與 I/O」的垂直堆疊，
  累積顯示 `messages[]` 堆疊（`[重傳]` / `[新增]` 標記）、本機輸出、Token 統計列與雙視圖。
- **Wire JSON 檢視器**：逐行還原 OpenAI Chat Completions 的真實封包，標註欄位可點擊展開說明。
- **純離線 QR Code 編碼器**（`js/qrcode.js`）：自實作 ISO/IEC 18004 Byte Mode（Reed-Solomon、遮罩懲罰評分、格式資訊），
  完全在瀏覽器端運算，**不呼叫任何外部 QR API**。
- **非 PWA 安裝引導**（`js/pwa_install.js`）：右下角低調浮動按鈕 → 離線 QR Code；手機掃碼（`?install=1`）自動滑出安裝確認卡。
- **離線優先 Service Worker**：Network-First + 快取回退，`install` 立即 `skipWaiting`、`activate` 立即 `clients.claim`。
- **全站 `./` 相對路徑**：可直接部署於 GitHub Pages 的子路徑（`https://<user>.github.io/<repo>/`）。

---

## 本機執行

需要 Python 3（僅用於提供靜態檔案）：

```bash
cd HW08-
python -m http.server 8000
```

然後開啟 <http://localhost:8000/>。

> 必須透過 HTTP 伺服器開啟：本書使用原生 ES Module 與動態 `import()` 載入章節，
> 直接雙擊 `index.html`（`file://`）會被瀏覽器的同源政策擋下。

---

## 部署到 GitHub Pages

1. 把整個 `HW08-` 資料夾推上 GitHub（推到 repository 根目錄或任一子目錄皆可）。
2. 到 **Settings → Pages**，在 **Build and deployment** 選擇 **Deploy from a branch**，
   Source 選 `main` 分支與 `/ (root)`（或你的子目錄）。
3. 等幾十秒，網址會是 `https://<user>.github.io/<repo>/`。

部署後請確認：

- `https://<user>.github.io/<repo>/sw.js` 可直接下載（Service Worker 必須同源）。
- `https://<user>.github.io/<repo>/manifest.json` 的 `start_url` 與 `scope` 皆為 `"./"`，子路徑部署才會正常運作。

---

## PWA 手機安裝

**必要條件：HTTPS**（GitHub Pages 預設即為 HTTPS；`localhost` 也視為安全來源）。

1. 用手機瀏覽器打開本站 → 右下角會出現「手機安裝」浮動按鈕。
2. 點開後可看到離線產生的 QR Code，用另一台手機掃碼即可開啟 `?install=1` 網址。
3. 手機進入後會自動滑出安裝確認卡：

   - **Android Chrome / Edge**：點「確認加入主畫面（離線閱讀）」→ 直接呼叫系統安裝流程。
   - **iOS Safari**：依畫面提示「分享 → 加入主畫面」兩步。
   - **其他瀏覽器**：顯示「右上角選單 ⋮ → 安裝應用程式 / 加入主畫面」提示。

4. 安裝完成後以 standalone 模式開啟，網站會**自動隱藏**所有安裝引導元素。

---

## 專案結構

```
HW08-/
├── index.html            # 閱讀介面外殼（進度條 / 頁首 / 抽屜）
├── manifest.json         # PWA manifest
├── sw.js                 # Service Worker（Network-First + 快取回退）
├── README.md
├── css/style.css         # 紙感淺色主題、閱讀排版、除錯器與 QR 樣式
├── js/
│   ├── book.js           # 書的外殼與語意化區塊渲染器
│   ├── debugger.js       # 統一嵌入式步進除錯器
│   ├── json_view.js      # OpenAI Wire JSON 檢視器（可展開註解）
│   ├── highlight.js      # 共用語法高亮（python / json / http）
│   ├── qrcode.js         # 純離線 QR Code 編碼器（ISO/IEC 18004）
│   └── pwa_install.js    # 非 PWA 浮動安裝引導
├── data/
│   ├── book_index.js     # 全書目錄與狀態
│   ├── files.js          # 共用虛擬專案檔案
│   └── chapters/         # ch1 … ch7 + appendix（各自獨立 ES module）
└── assets/               # PWA 圖示
```

新增一章只需要：`data/chapters/chN.js`（export `{ meta, blocks, debuggers }`）
＋ 在 `data/book_index.js` 加一筆（`status: "ready"` 與 `module` 路徑）
＋ 在 `sw.js` 的預快取清單補上檔案並提升 `CACHE_NAME`。引擎不需修改。

---

## 授權與用途

本教材為課程作業用途。書中所有 API 請求範例皆為離線重播的模擬資料，不會對外發出任何真實呼叫。
