# 從 LLM API 到 Agent：系統介面與迴圈設計

> 現代軟體工程 · HW8 · 一本採 **「閱讀優先、互動為輔」** 設計的純靜態離線 PWA 互動式技術書。以一個 3 檔極簡 Python 專案（`app.py` / `test_app.py` / `error.log`）貫穿全書 7 章與附錄，透過嵌入式步進除錯器與可點擊展開註解的 OpenAI Wire JSON 檢視器，逐章拆解 LLM 應用程式真正的系統邊界：無狀態協定、Token 計費、結構化輸出、Function Calling、Agent 迴圈、上下文治理、錯誤恢復、安全邊界與架構選型。

> **開源與靜態 PWA 說明**：本專案為 **零框架、零建置、零外部相依** 的純靜態網頁應用（Vanilla HTML5 / CSS3 / 原生 ES Module + Service Worker），所有 API 封包皆為離線重播的結構化模擬資料，全程不呼叫任何外部 API 或 CDN。由於使用原生 ES Module 與動態 `import()` 載入章節，**本機體驗需透過靜態 HTTP 伺服器開啟**（不可直接以 `file://` 雙擊開啟）；全站資源皆採 `./` 相對路徑，可直接部署至 GitHub Pages 根目錄或子路徑，並支援離線快取與手機安裝至主畫面。

---

## 目錄

- [學習目標與迭代脈絡](#學習目標與迭代脈絡)
- [全書章節與互動除錯器一覽](#全書章節與互動除錯器一覽)
- [技術棧](#技術棧)
- [前端架構與 PWA 離線快取機制](#前端架構與-pwa-離線快取機制)
- [功能畫面展示與講解導覽](#功能畫面展示與講解導覽)
- [驗證檢查項目與結果](#驗證檢查項目與結果)
- [快速啟動與部署方式](#快速啟動與部署方式)
- [檔案結構](#檔案結構)
- [已知限制與延伸方向](#已知限制與延伸方向)
- [參考資料](#參考資料)

---

## 學習目標與迭代脈絡

1. 以真實工程視角拆解 LLM 應用底層協定：從無狀態 HTTP `POST /v1/chat/completions`、多輪重傳的 Token 平方級膨脹，一路延伸到 JSON Schema 受限解碼、Function Calling 控制反轉與 `while` Agent 迴圈。
2. 實踐 **「引擎層與資料層完全分離」** 的純前端靜態架構：閱讀渲染器、步進除錯器、Wire JSON 檢視器與語法高亮器皆為 100% 資料驅動，新增章節只需補上獨立 ES Module 並於索引檔註冊。
3. 打造真正的 **離線優先 PWA（Progressive Web App）**：實作 Network-First Service Worker 快取策略、瀏覽器端純離線 ISO/IEC 18004 QR Code 編碼器，以及非 PWA 環境的浮動安裝引導。
4. 實踐漸進式版本迭代（`v2` → `v6`），於每個階段留下明確規格文件（`PLAN*.md`）與驗證紀錄（`_DEV_PROGRESS.md`）。

| 版本 | 迭代範圍 | 狀態 |
|---|---|---|
| v2 | 閱讀優先重構：書本外殼（`book.js`）、統一嵌入式步進除錯器（`debugger.js`）、Wire JSON 檢視器（`json_view.js`）、語法高亮（`highlight.js`）與 Ch 1–Ch 2 完稿 | ✅ |
| v3 | UX 與內容強化：章節切換強制回頂、進度還原防護、章末「專有名詞與延伸搜尋地圖（`terms`）」無外連卡片與一鍵複製搜尋詞 | ✅ |
| v4 | Service Worker 改採 Network-First + `skipWaiting`/`clients.claim` 防混合版本快取、抽屜防禦性隱藏、中文 `#標籤` 膠囊語法與 Ch 3–Ch 4 完稿 | ✅ |
| v5 | 零引擎改動擴充生產環境核心章節：Ch 5（Context Window 與檢索本質）與 Ch 6（錯誤恢復、死迴圈熔斷與路徑沙盒）完稿 | ✅ |
| v6 | 最終收尾：Ch 7（架構選型對決）、附錄（79 行純 `requests` `mini_agent.py` 與程式碼複製按鈕）、純離線 QR Code 編碼器（`qrcode.js`）、非 PWA 安裝引導（`pwa_install.js`）與 SW v6 | ✅ |

---

## 全書章節與互動除錯器一覽

全書 8 篇（`ch1`–`ch7` + `appendix`）皆已於 `data/book_index.js` 標記為 `status: "ready"`，合計內建 **7 組嵌入式步進除錯器、11 個互動情境、69 個步進狀態（含 69 份真實結構 OpenAI Wire JSON 封包）**，以及每章 4 張專有名詞延伸搜尋卡片（共 32 張）。

| 章節 | 主題 | 核心工程觀念 | 內建互動元件 |
|---|---|---|---|
| **Ch 1** | API 的物理本質——無狀態協定與 Token 計費 | 模型沒有記憶，記憶是 Host 維護的 `messages[]`；多輪重傳導致成本呈平方級成長 | `ch1_stateless`（單情境 7 步） |
| **Ch 2** | 讓文字變成介面——參數控制與結構化輸出 | `temperature`、`max_tokens`、`finish_reason` 與 Structured Outputs 受限解碼邊界 | `ch2_structured`（雙情境共 10 步：自由文字崩潰 vs. 嚴格 Schema） |
| **Ch 3** | Function Calling——決策權與執行權分離 | `tools[]` 註冊、`tool_calls`、`arguments` JSON 字串解析與 `tool_call_id` 因果配對 | `ch3_tool_call`（單情境 8 步） |
| **Ch 4** | Agent 誕生——20 行程式碼的 `while` 迴圈 | Agent = 迴圈 + `MAX_STEPS`；ReAct（Thought / Action / Observation）對應真實封包 | `ch4_agent_loop`（單情境 10 步：4 輪自動查錯→讀檔→改檔→驗證） |
| **Ch 5** | 記憶的極限——Context Window 與檢索本質 | Context Rot、資訊稀釋與 Token 預算；整包塞入爆表 vs. 按需檢索節省 94% 詞元 | `ch5_context_retrieval`（雙情境共 11 步） |
| **Ch 6** | 真實世界的失控——錯誤恢復與安全邊界 | 工具異常轉 `role: "tool"` 自我修正、死迴圈熔斷、路徑沙盒與間接提示詞注入攔截 | `ch6_recovery_security`（雙情境共 12 步） |
| **Ch 7** | 架構選型——Prompt、Workflow 還是 Agent？ | 四層光譜（L1–L4）與四問檢核；同任務 Workflow 255 tokens vs. Agent 1,675 tokens | `ch7_arch_compare`（雙情境共 11 步） |
| **附錄** | 從零手寫——最小可執行 Agent | 79 行純 `requests` 零框架 `mini_agent.py`，附逐段對照 Ch 1–Ch 7 地圖與延伸方向 | 語法高亮完整範本 + 一鍵複製按鈕（無除錯器） |

---

## 技術棧

- **核心語言**：原生 HTML5、CSS3（CSS Custom Properties 紙感淺色主題與暗色程式碼區塊）、原生 JavaScript ES Modules（`<script type="module">` + 動態 `import()`）
- **架構原則**：零框架、零建置工具（無 Vite / Webpack / Node 執行期依賴）、零外部 CDN 或圖片 API
- **離線與 PWA**：Web App Manifest（`manifest.json`）、Service Worker（`sw.js`，Network-First + 快取回退）、自實作純離線 SVG QR Code 編碼器（ISO/IEC 18004 Byte Mode + GF(256) Reed-Solomon）
- **瀏覽器狀態持久化**：`localStorage`（最後閱讀章節 `last_chapter_id`、全書同步視圖模式 `inspector_mode`、各章捲動進度 `reading_progress`）與 `sessionStorage`（單次工作階段安裝卡關閉記錄 `llm_pwa_install_dismissed`）

---

## 前端架構與 PWA 離線快取機制

### 1. 前端引擎層與資料層分離架構

```mermaid
flowchart LR
    subgraph Shell["介面外殼 (index.html + css/style.css)"]
        Header["頂部進度條 / 頁首 / 左右抽屜"]
        Article["閱讀欄 #article + 章節導覽"]
    end

    subgraph Engine["引擎層 (js/ · 零硬編碼內文)"]
        Book["book.js - 區塊渲染 / 抽屜 / 進度持久化"]
        Dbg["debugger.js - 步進狀態機 / 雙視圖切換"]
        JsonView["json_view.js - OpenAI Wire JSON 與註解展開"]
        HL["highlight.js - Python / JSON / HTTP DOM 高亮"]
        PWA["pwa_install.js - 浮動安裝引導 / ?install=1 卡片"]
        QR["qrcode.js - 離線 ISO/IEC 18004 SVG 編碼"]
    end

    subgraph Data["資料層 (data/ · 獨立 ES Modules)"]
        Index["book_index.js - 全書目錄與相鄰路由"]
        Files["files.js - 共用虛擬 3 檔案例"]
        Chapters["chapters/ch1..ch7 + appendix.js"]
    end

    Store[("localStorage / sessionStorage")]

    Header --> Book
    Book --> Article
    Book --> Index
    Book --> Files
    Book -- "dynamic import()" --> Chapters
    Book --> Dbg
    Book --> HL
    Book --> PWA
    Book --> Store
    Dbg --> JsonView
    Dbg --> HL
    PWA --> QR
    PWA --> Store
```

### 2. Service Worker（`sw.js` v6）Network-First 離線快取流程

```mermaid
flowchart TD
    Install["install 事件: 預快取 PRECACHE_ASSETS 22 項"] --> Skip["self.skipWaiting() 立即進入啟用"]
    Skip --> Activate["activate 事件: 刪除所有舊版快取"]
    Activate --> Claim["self.clients.claim() 接管頁面"]

    Req["同源 GET 請求攔截"] --> Fetch["fetch(req, cache: no-cache)"]
    Fetch -- "網路成功且 HTTP 200 basic" --> Put["寫入 llm-agent-book-v6 快取並回傳最新回應"]
    Fetch -- "離線或網路失敗" --> Match["caches.match(req, ignoreSearch: true)"]
    Match -- "快取命中" --> Cached["回傳離線快取資源"]
    Match -- "未命中且為頁面導覽" --> Fallback["回退回傳 ./index.html 應用外殼"]
    Match -- "未命中且非導覽" --> Err["回傳 HTTP 504 Offline"]
```

### 3. 核心模組與資料串接邏輯（講解重點）

1. **語意化區塊渲染器（`js/book.js`）**
   - 每章 ES Module 匯出 `{ meta, blocks, debuggers }`；`book.js` 依序將 `h2`、`h3`、`p`、`ul`、`ol`、`code`、`table`、`callout`、`terms`、`tags`、`debugger` 等語意區塊轉換為 DOM 節點，同時自動蒐集 `h2`/`h3` 生成「本章大綱」與平滑錨點捲動。
   - 行內格式（`` `code` ``、`**bold**`、`#中文標籤`）全程以 `document.createElement` 與 `TextNode` 建構，不注入原始 HTML；超過 32 字元的行內程式碼自動加上 `.inline-code--wrap` 防止撐破手機版面。
   - 每個 `{ type: "code" }` 區塊與 `terms` 卡片皆共用 `copyToClipboard()`（優先 `navigator.clipboard.writeText()`，非安全來源則退回 `document.execCommand("copy")`）。

2. **統一嵌入式步進除錯器與雙視圖同步（`js/debugger.js` + `js/json_view.js`）**
   - 除錯器採「情境分頁 → 步進控制（上一步 / 下一步 / 重設）→ Python Host 程式碼面板（行號與執行行高亮）→ 即時狀態與 I/O（Token 指標、雙視圖切換、Host `messages[]` 堆疊與本機輸出）」垂直結構。
   - `[重點解讀]` 與 `[原始 OpenAI JSON]` 視圖模式為全書共用：切換任一除錯器後會寫入 `localStorage("inspector_mode")` 並即時同步同章其他實例。
   - `json_view.js` 依 HTTP 方向顯示 `POST` / `HTTP 200` / `本機行為` 徽章，並逐行渲染縮排 JSON；註解查詢先比對完整欄位路徑（如 `messages[2]`、`tool_calls[0].id`），再回退比對欄位名稱（如 `content`），點擊黃色底線欄位即可就地展開中文說明框。

3. **無注入語法高亮器（`js/highlight.js`）**
   - 針對 `python` / `py`、`json`、`http`（含 `bash`/`sh`）與純文字回退，全部以 `DocumentFragment` 與 `<span class="tok-*">` 建構，供文章程式碼區塊與步進除錯器共用。

4. **純離線 QR Code 編碼與非 PWA 安裝引導（`js/qrcode.js` + `js/pwa_install.js`）**
   - `qrcode.js` 完整實作 ISO/IEC 18004 Byte Mode（GF(256) 對數/指數查表、Reed-Solomon 錯誤更正、自動選版 v1–v40、區塊交錯、功能圖樣、8 種遮罩懲罰分數評估與 BCH 格式/版本資訊），直接輸出 Crisp-Edge `<svg>`，零外部請求。
   - `pwa_install.js` 啟動時先檢查 `display-mode: standalone` / `fullscreen` / `navigator.standalone`，若已是已安裝的 PWA 則完全不渲染；否則在右下角顯示「手機安裝」浮動按鈕，動態組裝 `${origin}${pathname}?install=1` QR Code。手機掃碼以 `?install=1` 進入後自動滑出底部安裝確認卡，依環境提供 `beforeinstallprompt` 一鍵安裝、iOS Safari「分享 → 加入主畫面」兩步說明或瀏覽器選單提示，並以 `history.replaceState` 清除網址參數、於使用者關閉確認卡後寫入 `sessionStorage` 避免重整反覆打擾。

5. **離線快取衛生與防禦性狀態管理（`sw.js` + `css/style.css` + `js/book.js`）**
   - `sw.js` 採 Network-First（`fetch(request, { cache: "no-cache" })`）避免 F5 重整拿到新舊混合的 HTML/CSS/JS；`PRECACHE_ASSETS` 共 22 項與磁碟上所有執行期靜態資產 100% 一致。
   - `css/style.css` 明訂 `[hidden]` 與 `.drawer[hidden], .drawer-backdrop[hidden]` 為 `display: none !important`，且 `book.js` 啟動時優先呼叫 `closeDrawers()`，確保抽屜絕不因快取殘留。

---

## 功能畫面展示與講解導覽

### 1. 首頁與 Ch 1 閱讀版面（紙感主題、中文 `#標籤` 與本章大綱）
> **講解重點**：採 740px 置中閱讀欄與 1.78 舒適行高；頂部為捲動同步閱讀進度條與極簡頁首（「目錄」、「範例檔案」），章節標題下方自動呈現中文 `#標籤`、估計閱讀時間與自動收集生成的「本章大綱」，右下角為非 PWA 環境低調浮動的「手機安裝」按鈕。

![首頁與 Ch 1 閱讀版面](docs/screenshots/01-home-ch1-desktop.png)

---

### 2. 左側章節目錄抽屜（全書 8 篇完稿導覽）
> **講解重點**：點擊頁首「目錄」開啟左側抽屜，依 `data/book_index.js` 渲染 Ch 1–Ch 7 與附錄全部 8 篇完稿章節；主動切換章節會關閉抽屜、動態 `import()` 對應章節模組並將捲動與進度條歸零。

![章節目錄抽屜](docs/screenshots/02-toc-drawer.png)

---

### 3. 右側範例專案檔案抽屜（全書共用 3 檔虛擬案例）
> **講解重點**：點擊頁首「範例檔案」開啟右側抽屜，呈現貫穿全書的 3 份共同案例檔（`app.py`、`test_app.py`、`error.log`），可隨時切換分頁對照行號與 bug 位置。

![範例專案檔案抽屜](docs/screenshots/03-files-drawer.png)

---

### 4. Ch 1 嵌入式步進除錯器（`[重點解讀]` 視圖與 Token 膨脹追蹤）
> **講解重點**：步進至 Step 5 時，Python Host 程式碼自動高亮執行行（第 12 行第二次 `requests.post`），即時指標顯示 `prompt_tokens` 跳升至 185、累積計費 305，下方同步列出 Host 記憶體 `messages[]` 中前 3 則 `[重傳]` 與第 4 則 `[新增]` 的差異。

![Ch 1 步進除錯器重點解讀](docs/screenshots/04-ch1-debugger-explain.png)

---

### 5. Ch 4 除錯器切換至 `[原始 OpenAI JSON]` 與就地欄位註解展開
> **講解重點**：切換至 `原始 OpenAI JSON` 視圖後，上方顯示 HTTP 方向徽章（`POST /v1/chat/completions`），下方逐行呈現真實結構封包；點擊具黃色底線的標註欄位（如 `"messages"`、`"id"`）可就地展開中文「欄位說明」卡片。

![Ch 4 Wire OpenAI JSON 檢視器](docs/screenshots/05-ch4-debugger-wire-json.png)

---

### 6. Ch 7 架構選型雙情境對照除錯器（Workflow vs. Agent）
> **講解重點**：支援多情境分頁切換（情境 A 固定管線 255 tokens / 1 次往返 vs. 情境 B 過度設計 Agent 1,675 tokens / 4 次往返）；程式碼面板標頭固定於頂部便於捲動閱讀，重點解讀區亦支援行內粗體、程式碼與 `#標籤` 膠囊標示。

![Ch 7 雙情境除錯器對決](docs/screenshots/06-ch7-compare-scenarios.png)

---

### 7. 附錄：`mini_agent.py` 語法高亮與一鍵複製程式碼
> **講解重點**：附錄提供完整 79 行純 `requests` 零框架最小可執行 Agent（涵蓋路徑沙盒、工具分派與 `MAX_STEPS` 煞車），右上角「複製程式碼」按鈕可直接寫入剪貼簿並顯示回饋，讓讀者複製即用。

![附錄程式碼與一鍵複製](docs/screenshots/07-appendix-code-copy.png)

---

### 8. 章末「本章專有名詞與延伸搜尋地圖」卡片
> **講解重點**：為維持 100% 離線 PWA 體驗，章末不放外部超連結，改以雙欄卡片統整中英文專有名詞、工程定位與延伸切入角度，並提供可一鍵複製英文搜尋關鍵字的按鈕。

![專有名詞與延伸搜尋地圖](docs/screenshots/08-terms-map-and-nav.png)

---

### 9. 純離線 SVG QR Code 安裝視窗（零外部請求）
> **講解重點**：點擊右下角「手機安裝」後，由 `js/qrcode.js` 在瀏覽器端即時運算 ISO/IEC 18004 QR Code 並渲染為銳利 `<svg>`（無 `<img>`、零外部網路呼叫），指向帶 `?install=1` 參數的目前站台網址，同時顯示折疊式手機安裝步驟。

![純離線 SVG QR Code 視窗](docs/screenshots/09-pwa-qr-modal.png)

---

### 10. 手機響應式版面與 `?install=1` 自動底部安裝確認卡（390×844）
> **講解重點**：手機掃碼開啟 `?install=1` 網址後，在 390px 窄螢幕下無任何水平溢出，並自動滑出底部安裝確認卡（同時以 `history.replaceState` 清除網址參數避免重整重複彈出），內含依作業系統切換的安裝引導與可分享給他人的折疊 QR Code。

![手機版與自動安裝確認卡](docs/screenshots/10-mobile-install-sheet.png)

---

## 驗證檢查項目與結果

本專案為純靜態零建置教材應用，**專案內未包含既有的自動化單元測試套件（如 Jest / pytest）**。本次整理與檢核實際執行了「靜態語法、快取資產一致性、資料完整性與 Playwright 真實瀏覽器實機驗證」，結果如下：

| 驗證項目 | 驗證方式 | 實測結果 |
|---|---|---|
| **JavaScript 語法檢查** | `node --check` 逐一掃描全專案 17 支 `.js` 檔（含 `sw.js`、`js/*.js`、`data/*.js`、`data/chapters/*.js`） | ✅ 17/17 通過 |
| **SW 快取清單一致性** | 比對 `sw.js` `PRECACHE_ASSETS`（22 項）與磁碟執行期靜態檔案 | ✅ 0 遺失、0 漏快取（100% 對應） |
| **Wire JSON 與資料結構驗證** | Node 匯入全部 8 篇模組，檢查 7 組除錯器 / 11 情境 / 69 步的 `wire_view.payload` 皆為合法 JSON | ✅ 69/69 通過 |
| **附錄 Python 範本語法驗證** | 匯出 `data/chapters/appendix.js` 內嵌 `mini_agent.py`（79 行）並以 Python `ast.parse()` 檢查 | ✅ 語法正確通過 |
| **Playwright 瀏覽器全章載入與互動驗證** | 本機 Python HTTP 伺服器（`127.0.0.1:18088`）+ Chromium 走訪 8 篇章節、抽屜、除錯器步進、Wire JSON 註解展開、QR Modal、`?install=1` 與 standalone 模擬 | ✅ 0 console error、0 page error、0 筆 HTTP ≥ 400 資源、0 筆外部請求；Service Worker 啟用正常；1280px 與 375px/390px 皆無水平溢出 |

### 檢查期間同步完成之最小修正

1. **`js/book.js`**：修正附錄（`number: 0`）標題上方 kicker 誤顯示為 `第 0 章` 的問題，改為顯示 `附錄篇`。
2. **`js/debugger.js`**：除錯器「重點解讀」文字補上與正文相同的安全 DOM 行內格式渲染（支援 `` `code` ``、`` ```lang ``、`**bold**` 與中文 `#標籤`），修正原先直接顯示原始 `**...**` 與 `#標籤` 字串的問題。
3. **`js/highlight.js`**：補齊 `default` 分支（純文字／未指定語言）回傳原始文字節點，避免傳入 `text` 時回傳空 `DocumentFragment`。
4. **`css/style.css`**：將除錯器程式碼面板標題 `.dbg-code .dbg-pane-head` 設為 `position: sticky; top: 0`，避免捲動長程式碼時標頭被切半。

### 本機自行重跑靜態語法檢查指令

```powershell
# Windows PowerShell：驗證全專案 17 支 JS 檔案語法
Get-ChildItem -Filter *.js -Recurse | ForEach-Object { node --check $_.FullName }
```

---

## 快速啟動與部署方式

### 本機執行（靜態 HTTP 伺服器）

需使用 Python 3（或其他任一靜態伺服器）提供 HTTP 服務：

```bash
cd HW08-
python -m http.server 8000
```

接著在瀏覽器開啟 <http://localhost:8000/>。

> **注意**：本書以原生 ES Module 與動態 `import()` 載入章節，直接雙擊 `index.html`（`file://` 協定）會被瀏覽器同源政策攔截，必須透過 HTTP/HTTPS 伺服器開啟。

### 部署至 GitHub Pages

1. 將 `HW08-` 目錄推送至 GitHub（放於 repository 根目錄或子目錄皆可，全站皆為 `./` 相對路徑）。
2. 前往 repository 的 **Settings → Pages**，在 **Build and deployment** 選擇 **Deploy from a branch** 與目標分支／路徑。
3. 上線後確認 `sw.js` 可同源載入，且 `manifest.json` 維持 `"start_url": "./"` 與 `"scope": "./"`。

### 手機 PWA 安裝流程

> **必要條件**：需於 **HTTPS**（例如 GitHub Pages）或本機 `localhost` 環境開啟，瀏覽器才會啟用 Service Worker 與 PWA 安裝能力。

1. 在電腦或手機瀏覽器開啟本站 → 點擊右下角「手機安裝」浮動按鈕。
2. 掃描離線產生的 SVG QR Code（指向 `?install=1` 網址），手機進入後會自動滑出底部安裝確認卡：
   - **Android Chrome / Edge**：點擊「確認加入主畫面（離線閱讀）」觸發系統安裝對話框。
   - **iOS Safari**：依提示點擊底部「分享」→「加入主畫面」。
   - **其他瀏覽器**：依提示由右上角選單 `⋮` 選擇「安裝應用程式 / 加入主畫面」。
3. 安裝完成後以 standalone 模式啟動時，浮動按鈕與安裝視窗會自動隱藏。

---

## 檔案結構

```text
HW08-/
├── index.html                  # 閱讀介面外殼（進度條、頁首、左右抽屜）
├── manifest.json               # PWA Web App Manifest（./ 相對路徑設定）
├── sw.js                       # Service Worker（llm-agent-book-v6，Network-First + 離線回退）
├── README.md                   # 專案說明、架構圖、實機畫面導覽與驗證報告
├── AGENTS.md                   # 開發規範（零建置架構、文體與術語紀律）
├── PLAN.md                     # v2 閱讀優先重構規劃書
├── PLAN_v4.md                  # v4 SW Network-First、#標籤與 Ch 3–Ch 4 規劃書
├── PLAN_v5.md                  # v5 Ch 5–Ch 6 規劃書
├── PLAN_v6.md                  # v6 Ch 7、附錄與離線 QR 安裝引導規劃書
├── _DEV_PROGRESS.md            # v2–v6 各里程碑開發與驗證紀錄
├── assets/
│   ├── icon-192.png            # PWA 圖示 192×192
│   └── icon-512.png            # PWA 圖示 512×512（any maskable）
├── css/
│   └── style.css               # 紙感淺色主題、響應式閱讀排版、除錯器、Wire JSON 與 PWA Modal 樣式
├── js/
│   ├── book.js                 # 書本外殼、語意區塊渲染器、抽屜與閱讀進度持久化
│   ├── debugger.js             # 統一嵌入式步進除錯器（情境分頁、行高亮、指標、messages[] 堆疊）
│   ├── json_view.js            # OpenAI Wire JSON 逐行檢視器（可點擊展開欄位註解）
│   ├── highlight.js            # 輕量無注入語法高亮器（Python / JSON / HTTP / 純文字回退）
│   ├── qrcode.js               # 純離線 ISO/IEC 18004 Byte Mode SVG QR Code 編碼器
│   └── pwa_install.js          # 非 PWA 浮動安裝引導、離線 QR Modal 與 ?install=1 確認卡
├── data/
│   ├── book_index.js           # 全書中繼資料、8 篇章節清單與相鄰導覽工具
│   ├── files.js                # 全書共用 3 檔虛擬案例（app.py / test_app.py / error.log）
│   └── chapters/
│       ├── ch1.js              # Ch 1：API 的物理本質（含 ch1_stateless 除錯器）
│       ├── ch2.js              # Ch 2：讓文字變成介面（含 ch2_structured 除錯器）
│       ├── ch3.js              # Ch 3：Function Calling（含 ch3_tool_call 除錯器）
│       ├── ch4.js              # Ch 4：Agent 誕生（含 ch4_agent_loop 除錯器）
│       ├── ch5.js              # Ch 5：記憶的極限（含 ch5_context_retrieval 除錯器）
│       ├── ch6.js              # Ch 6：真實世界的失控（含 ch6_recovery_security 除錯器）
│       ├── ch7.js              # Ch 7：架構選型（含 ch7_arch_compare 除錯器）
│       └── appendix.js         # 附錄：79 行純 requests 最小可執行 Agent
└── docs/
    └── screenshots/            # README 實機操作與響應式截圖（01 ~ 10）
```

---

## 已知限制與延伸方向

- **目前設計邊界**：
  - 書中所有除錯器步驟與 OpenAI API 封包皆為離線預錄的教學模擬資料，不會向任何外部 LLM 服務發出真實請求（若需實際呼叫模型，可複製附錄的 `mini_agent.py` 於本機搭配雲端 API Key 或本機 Ollama 執行）。
  - 專案未內建自動化單元測試框架；目前依賴 `node --check` 靜態語法檢查與瀏覽器實機驗證。
  - 頁首目錄抽屜底部的提示文字仍保留「規劃中章節」說明（目前 8 篇皆已完稿），且 `manifest.json` 應用名稱維持簡短版「LLM 呼叫解剖書 / LLM解剖書」以利手機主畫面顯示。
- **後續可延伸方向（目前尚未實作）**：
  - 內文加入跨章超連結（例如 Ch 1 成本分析直接跳轉至 Ch 5 上下文治理）與章末互動自我測驗。
  - 建立統一術語表（glossary），讓各章 `terms` 卡片可集中維護與跨章檢索。
  - 為非同步離線安裝體驗增加已安裝狀態的持久化標記，以及支援深色閱讀主題切換。

---

## 參考資料

- [OpenAI Chat Completions API Reference](https://platform.openai.com/docs/api-reference/chat)
- [OpenAI Structured Outputs & Function Calling Guide](https://platform.openai.com/docs/guides/function-calling)
- [MDN Service Worker API](https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API)
- [MDN Web App Manifest](https://developer.mozilla.org/en-US/docs/Web/Manifest)
- [ISO/IEC 18004 QR Code Specification Overview](https://www.nayuki.io/page/creating-a-qr-code-step-by-step)
