# _DEV_PROGRESS.md — 開發進度

> 本檔依 AGENTS.md §4 要求，於每個里程碑完成後更新，記錄「已測項目」與「待辦任務」。

---

## Phase 1 — 核心 PWA 引擎 + Ch 1 / Ch 2（已完成 ✅）

**完成日期**：2026-11-27
**範圍對照**：PLAN.md §1 IN SCOPE（Phase 1 全部項目）

---

### 1. 專案結構

```
HW08-/
├── index.html              # 單頁應用外殼（頂欄 / 章節 pills / 內文 / 舞台 / 檢視器 / 檔案視窗）
├── manifest.json           # PWA manifest（start_url "./"、scope "./"、standalone）
├── sw.js                   # Service Worker：precache 全部 HTML/CSS/JS/JSON/PNG
├── css/
│   └── style.css           # Mobile-first 樣式（CSS custom properties，無框架）
├── js/
│   ├── app.js              # 應用程式外殼：章節切換、fetch trace、模式持久化、檔案視窗、SW 註冊
│   ├── player.js           # SVG 4 節點封包動畫播放器（引擎層，100% 資料驅動）
│   └── inspector.js        # 雙視圖 I/O 檢視器（引擎層，100% 資料驅動）
├── data/
│   ├── chapters.js         # 章節資料（id / 標題 / 三段內文 / trace 路徑）
│   ├── files.js            # 全書共用的 3 個虛擬專案檔案
│   └── traces/
│       ├── ch1.json        # Ch 1 軌跡：6 步
│       └── ch2.json        # Ch 2 軌跡：7 步
└── assets/
    ├── icon-192.png        # 192×192 PWA 圖示
    └── icon-512.png        # 512×512 PWA 圖示（maskable-safe）
```

### 2. 架構遵循情況（AGENTS.md 對照）

| 規則 | 實作方式 | 狀態 |
|---|---|---|
| §1 零編譯純靜態 | 純 HTML/CSS/原生 ES Module；無 Vite/Webpack/React/Vue/Tailwind/CDN | ✅ |
| §1 離線可用 | 所有相依為本地檔案；Service Worker 預先快取全部資源 | ✅ |
| §1 GitHub Pages 子路徑安全 | 全案無任何 `/` 開頭路徑（HTML / fetch / manifest / sw.js 一律 `./`） | ✅ |
| §2 引擎與資料分離 | `player.js`、`inspector.js` 不含任何章節文字、步驟數或 API payload | ✅ |
| §2 新增一章的成本 | 只須加 `data/chapters.js` 一個 entry + `data/traces/chN.json` | ✅ |
| §3 Mobile-First | 375px 為主要設計基準，桌機 max-width 960px 置中；375px 無水平溢出 | ✅ |
| §3 SVG 動畫（禁 canvas） | 純 `<svg>` 節點 + `<line>` 連線 + CSS `@keyframes` 位移封包點 | ✅ |
| §3 雙視圖檢視器 | 每一步都能即時切換「科普白話 / 真實 API JSON」，模式寫入 localStorage | ✅ |
| §3 繁體中文、零廢話 | 全部文案為 zh-TW，具體數字與行為描述 | ✅ |
| §4 狀態持久化 | `last_chapter_id`、`inspector_mode` 皆存於 localStorage，重載可還原 | ✅ |

### 3. 已完成功能

- [x] **PWA 外殼**：`manifest.json`（`start_url: "./"`、`scope: "./"`、`display: standalone`）、`sw.js`（13 項相對路徑預先快取、導覽回退、舊快取清理）
- [x] **PNG 圖示**：以 Python + Pillow 程式化產出 `icon-192.png` / `icon-512.png`（深色漸層 + 4 色節點連至白色 hub 的幾何圖，maskable 安全區）；產圖用暫存腳本 `tools/make_icons.py` **已於產出後刪除**
- [x] **章節切換**：水平捲動 pills，顯示 `Ch N 標題` + 副標；選擇寫入 `last_chapter_id`
- [x] **內文卡**：每章 3 段（生活直覺 / 核心機制 / 操作觀察重點），支援 `行內碼` 樣式
- [x] **SVG 播放器**：4 個固定節點（User / Host / LLM API / Local Tool）菱形版面，節點依 `active_nodes` 淡化（Ch 1 的 Local Tool 為停用態）；連線依目前步驟高亮、其餘淡化
- [x] **封包動畫**：封包點沿 SVG 連線由 `step.from` 移動到 `step.to`，動畫由 JS 動態注入 `@keyframes` + CSS animation（可用 `animation-play-state` 真正暫停）
- [x] **封包標籤**：`packet_label` 標籤自動量測文字寬度並挑選離四個節點最遠的連線中點側，絕不遮住節點
- [x] **Token / Payload 計量表**：`prompt_tokens`、`completion_tokens` 兩條進度條對照 `context_limit` 成長，並顯示合計佔比
- [x] **控制列**：`上一步`、`播放 / 暫停`、`下一步`、`重播` + `Step N / M` 進度指示
- [x] **科普白話視圖**：`title` / `summary` / `takeaway`（重點框）+ `messages[]` 累積清單（最新一筆高亮）
- [x] **真實 API JSON 視圖**：HTTP 方向徽章（POST / HTTP 200 / 本機）、token 條、**逐行 wire dump**（縮排、逗號、括號、引號、語法高亮）
- [x] **可點擊展開的欄位註解**：具註解的欄位以琥珀色底線標示，點擊（或 Enter/Space）就地展開「欄位說明」框；支援 `完整路徑`（如 `messages[2]`、`tool_calls[0].id`）與 `單純欄位名`（如 `content`）兩種標註鍵
- [x] **虛擬專案檔案視窗**：3 個固定檔案（`app.py`、`test_app.py`、`error.log`）分頁 + 行號
- [x] **持久化**：`last_chapter_id`、`inspector_mode`（重載後章節與視圖模式皆還原）

### 4. 章節內容完成度

**Ch 1 失憶的問答機（Stateless API 與 messages 陣列）— 6 步 ✅**

| # | from → to | 內容 | token |
|---|---|---|---|
| 1 | user → host | 只貼 ZeroDivisionError，無程式碼 | 0 / 0 |
| 2 | host → llm | `POST /v1/chat/completions`，`messages: [system, user(1)]` | 65 / 0 |
| 3 | llm → host | `HTTP 200`，assistant 盲猜（看不到本機檔案） | 65 / 55 |
| 4 | user → host | 使用者手動貼上 `app.py` | 0 / 0 |
| 5 | host → llm | **關鍵步**：重貼全部 4 條 `[system, user(1), assistant(1), user(2)]` | 185 / 0 |
| 6 | llm → host | `HTTP 200`，正確修正 `if not nums: return 0` | 185 / 70 |

**Ch 2 誰在按按鈕？（Function Calling 與控制權邊界）— 7 步 ✅**

| # | from → to | 內容 | token |
|---|---|---|---|
| 1 | user → host | 求助 + 錯誤位置 | 0 / 0 |
| 2 | host → llm | `POST` 帶 `tools: [{type:"function", function:{name:"read_file", parameters:{path:string}}}]` | 160 / 0 |
| 3 | llm → host | **關鍵步**：`content: null` + `tool_calls[{id:"call_read_01", arguments:"{\"path\":\"app.py\"}"}]`，`finish_reason: "tool_calls"` | 160 / 28 |
| 4 | host → tool | **關鍵步**：Host 解析 JSON 並執行 `read_file`（無 HTTP，LLM 閒置） | 0 / 0 |
| 5 | tool → host | 本機回傳 `app.py` 兩行內容 | 0 / 0 |
| 6 | host → llm | **關鍵步**：`POST` 同時附上 assistant(tool_calls) 與 `role:"tool"` + `tool_call_id:"call_read_01"` | 245 / 0 |
| 7 | llm → host | `HTTP 200`，最終文字答案（指出空清單讓 `len(nums)` 為 0） | 245 / 80 |

> 所有 payload 皆為合法 **OpenAI Chat Completions** 格式：請求為 `{model, messages[], tools[], temperature, stream}`，回應為 `{id, object, created, model, choices[].message, usage{prompt_tokens, completion_tokens, total_tokens}}`。

### 5. 已測項目（自動化驗證）

驗證方式：Headless Chrome + DevTools Protocol（375×812 行動視窗 / 1280×900 桌機視窗），另以 Python 檢查檔案與 JSON。

- [x] 58/58 斷言通過，**0 筆 console error / exception / 失敗請求**
- [x] `index.html`、CSS、3 個 JS module、2 個 trace JSON、2 個 PNG 全部 HTTP 200
- [x] Ch 1 載入：標題、3 段內文、4 節點、2 條連線、`Local Tool` 節點正確淡化、`Step 1 / 6`
- [x] 375px 無水平溢出（`scrollWidth === clientWidth`）；1280px 桌機 `main` 寬度 = 960px
- [x] `下一步` / `上一步` / `重播` / `播放` / `暫停` 全部正確改變步驟與動畫
- [x] 自動播放會前進步驟；暫停會凍結按鈕標籤與動畫
- [x] Token 計量表數值與 `token_usage` 一致（65 → 185 → 245）
- [x] 切換 API 模式後徽章正確區分 `POST` / `HTTP 200` / `本機執行`
- [x] 畫面上的 JSON 逐行組回後可被 `JSON.parse` 成功解析（wire format 合法）
- [x] 具註解欄位可點擊展開，說明框插入於該行正下方且縮排正確
- [x] Ch 2 Step 3 驗證：`content` 為 `null`、`finish_reason` 為 `tool_calls`、`arguments` 為字串化 JSON
- [x] Ch 2 Step 4 為本機執行步，徽章不顯示 HTTP
- [x] Ch 2 Step 5 `tool_call_id` 與 `call_read_01` 相符
- [x] 重載後章節與檢視器模式皆由 localStorage 還原
- [x] Service Worker 註冊成功（狀態 `active`），快取 `llm-anatomy-v1` 建立
- [x] 檔案視窗：3 個分頁、切換正常、`error.log` 內容正確
- [x] `manifest.json` 圖示尺寸與宣告相符（192×192 / 512×512，皆為合法 PNG）
- [x] `sw.js` 預先快取清單與實際檔案 100% 對應，無多無缺
- [x] 全案掃描無根路徑（`/` 開頭）、無 CDN／外部相依、無 `<canvas>`／框架

### 6. 待辦任務（Phase 2，尚未實作）

- [ ] **Ch 3**：Agent Loop（模型自行決定下一個動作的多步迴圈）
- [ ] **Ch 4**：Context Overflow 與 Search（視窗塞爆、摘要與檢索策略）
- [ ] **Ch 5**：LLM vs Workflow vs Agent Sandbox（執行沙箱與權限邊界）
- [ ] 新增上述章節時，只需在 `data/chapters.js` 加 entry + `data/traces/ch3~5.json`，**引擎不需修改**
- [ ] 離線首次載入後的安裝提示（`beforeinstallprompt`）與更新提示
- [ ] 鍵盤操作優化（左右方向鍵切換步驟、空鍵播放/暫停）
- [ ] 將 `context_limit` 改為各章可調（Phase 2 會讓 Ch 4 的視窗溢出比例成為主軸）
- [ ] 檔案視窗加入 Python 語法高亮（純前端、零相依）
- [ ] Lighthouse / 效能檢測與圖示細修

### 7. 本地執行方式

```bash
cd HW08-
python -m http.server 8000
# 開啟 http://localhost:8000/
```

> 必須透過 HTTP 伺服器開啟：本專案使用原生 ES Module 與 `fetch()` 讀取 JSON，
> 直接以 `file://` 開啟會被瀏覽器的同源政策擋下（App 內已顯示對應提示）。
