# _DEV_PROGRESS.md — 開發進度

> 依 AGENTS.md §4 要求，於每個里程碑完成後更新，記錄「已測項目」與「待辦任務」。

---

## v2 重構：閱讀優先的互動式技術書 + 嵌入式 Python 步進除錯器（已完成 ✅）

**完成日期**：2026-11-27
**範圍對照**：PLAN.md v2 §1（Phase 1 全部項目）

> v1 的「短卡 + 菱形飛點動畫」已於本次重構中完全移除（`js/player.js`、`js/inspector.js`、
> `js/app.js`、`data/chapters.js`、`data/traces/` 全數刪除，repo 內無死碼）。

---

### 1. 專案結構（v2）

```
HW08-/
├── index.html              # 閱讀介面外殼：進度條 / 頁首 / 閱讀欄 / 兩個抽屜
├── manifest.json           # PWA manifest（已改為淺色主題 #fcfcfa）
├── sw.js                   # Service Worker：CACHE_NAME = "llm-agent-book-v2"
├── css/
│   └── style.css           # 紙感淺色主題、740px 閱讀欄、除錯器與 JSON 檢視器樣式
├── js/
│   ├── book.js             # 書的外殼與區塊渲染器（engine）
│   ├── debugger.js         # 統一嵌入式步進除錯器（engine）
│   ├── json_view.js        # OpenAI Wire JSON 檢視器（engine）
│   └── highlight.js        # 共用語法高亮（python / json / http）（engine）
├── data/
│   ├── book_index.js       # 7 章 + 附錄的目錄與狀態
│   ├── files.js            # 共用虛擬專案檔案（沿用）
│   └── chapters/
│       ├── ch1.js          # 第一章（內容 + ch1_stateless 除錯器腳本）
│       └── ch2.js          # 第二章（內容 + ch2_structured 除錯器腳本）
└── assets/
    ├── icon-192.png
    └── icon-512.png
```

> `js/highlight.js` 為額外拆出的共用引擎模組：內文程式碼區塊與除錯器的 Python 面板
> 需要同一套高亮邏輯，拆成獨立模組可避免 `book.js` 與 `debugger.js` 互相 import 形成循環依賴。
> 四個引擎檔案皆為 0 章節文字、0 trace payload。

### 2. AGENTS.md v2 對照表

| 規則 | 實作方式 | 狀態 |
|---|---|---|
| §1 零編譯純靜態 | 純 HTML/CSS/原生 ES Module；無框架、無 CDN | ✅ |
| §1 離線可用 | 15 項資源全由 Service Worker 預先快取 | ✅ |
| §1 GitHub Pages 子路徑安全 | 全案無任何 `/` 開頭路徑；章節以 `import("../data/chapters/ch1.js")` 相對載入 | ✅ |
| §1 PWA 快取衛生 | `CACHE_NAME` 升為 `llm-agent-book-v2`；`activate` 清除 `llm-anatomy-v1` 等舊快取；預快取清單與磁碟 100% 一致 | ✅ |
| §2 閱讀優先（75% 散文 / 25% 除錯器） | 章節由 h2/p/ul/ol/code/table/callout 構成；除錯器只佔 1 個區塊 | ✅ |
| §2 長文排版 | 桌面閱讀欄 740px（約 43 CJK 字元/行）、行高 1.78–1.86；手機 375px 滿版可讀 | ✅ |
| §2 無廢話、說明 why / how / 破在哪 | 散文說明設計動機、協定細節與生產環境失效點 | ✅ |
| §2 引擎與資料分離 | `book.js` / `debugger.js` / `json_view.js` 零章節文字、零 payload | ✅ |
| §2 每章獨立 module + book_index 註冊 | `data/chapters/ch*.js` 各自 export `{meta, blocks, debuggers}`；`data/book_index.js` 維護目錄與狀態 | ✅ |
| §2 除錯器嵌入在指定位置 | `{type:"debugger", id:"..."}` 區塊插在 1.3 / 2.3 段落之間，驗證為「前有 3 個 h2」 | ✅ |
| §3 禁 canvas / 禁飛點動畫 | 無 `<canvas>`、無 SVG 節點圖；除錯器為垂直三段式堆疊 | ✅ |
| §3 情境分頁 + 步進控制 | 情境 ≥2 時顯示分頁（Ch 2 有 A/B 兩個情境）；`上一步 / 下一步 / 重設` + `Step X / N` + phase 徽章 | ✅ |
| §3 Python 面板 + 行號高亮 | 行號欄 + `is-active` 行以 `#2563eb` 左側標示與底色高亮，自動捲動至執行行 | ✅ |
| §3 累積 messages[] 堆疊 | 舊回合變淡並標 `[重傳]`、新回合標 `[新增]`，另有 `[錯誤]` 狀態 | ✅ |
| §3 本機輸出區塊 | 僅在有 `console_output` 的步驟顯示（stdout / Traceback） | ✅ |
| §3 Token 狀態列 | 本次 Prompt / 本次 Output / 累積計費 Tokens / finish_reason 四格 | ✅ |
| §3 雙視圖 | `[ 重點解讀 ]` / `[ 原始 OpenAI JSON ]`，wire dump 可點擊欄位展開註解 | ✅ |
| §4 狀態持久化 | `last_chapter_id`、`inspector_mode`（explain｜wire）、`reading_progress`（每章閱讀比例） | ✅ |
| §4 清除過時檔案 | Phase 1 的 5 個檔案已刪除，無死碼 | ✅ |

### 3. 章節內容完成度

**Ch 1 — API 的物理本質：無狀態協定與 Token 計費**（散文 **1,787** 中文字，規格 1,400–1,800 ✅）

| 節 | 內容 | 區塊 |
|---|---|---|
| 1.1 | 打破錯覺：ChatGPT Web UI 的後端 session vs. 原始 API 的無狀態 | 4 段 + rule callout |
| 1.2 | messages 陣列與三種角色 | 角色比較表 + 完整 `requests.post` 範例 + 說明段 |
| 1.3 | 步進觀察：重傳與 Token 膨脹 | **除錯器 `ch1_stateless`**（單情境、7 步、14 行 Python） |
| 1.4 | 平方級陷阱：N(N+1)/2 的具體算術 + 三種治理策略 | pitfall callout + concept callout + SDK 等價片段 |
| 1.5 | 小結與銜接至 Ch 2 | 3 段 |

**Ch 2 — 讓文字變成介面：參數控制與結構化輸出**（散文 **1,753** 中文字，規格 1,500–1,900 ✅）

| 節 | 內容 | 區塊 |
|---|---|---|
| 2.1 | 從「給人看」到「給程式讀」的斷層 | 4 段 |
| 2.2 | temperature / max_tokens / finish_reason 三參數 | 參數表 + 3 段深入 + rule callout |
| 2.3 | 步進對照：自由文字崩潰 vs. Structured Outputs | **除錯器 `ch2_structured`**（**雙情境**、各 5 步、12／18 行 Python） |
| 2.4 | JSON Mode 與 Structured Outputs 的保證邊界 | 比較表 + pitfall callout + concept callout |
| 2.5 | 小結與銜接至 Ch 3 | 3 段 |

**Ch 3 – Ch 7 + 附錄**：於 `data/book_index.js` 以 `status: "planned"` 登記，
目錄中顯示為停用條目並附 roadmap 摘要，不可點擊。

### 4. 除錯器腳本

**`ch1_stateless`（單情境「2 輪除錯對話」，7 步，14 行 Python）**

| # | phase | 內容 | prompt / output / 累計 |
|---|---|---|---|
| 1 | host | 初始化 messages（system + user(1)） | 0 / 0 / 0 |
| 2 | request | 第一次 `requests.post` | 65 / 0 / 65 |
| 3 | response | 收到盲猜的 assistant 回覆並 append | 65 / 55 / 120 |
| 4 | host | 使用者貼上 app.py，append user(2) | 0 / 0 / 120 |
| 5 | request | **關鍵**：第二次 POST，前 3 則 `[重傳]`、第 4 則 `[新增]` | 185 / 0 / 305 |
| 6 | response | 收到正確修正 `if not nums: return 0` | 185 / 70 / 375 |
| 7 | done | Host 印出答案並結算 375 vs. 120 tokens | 0 / 0 / 375 |

**`ch2_structured`（雙情境，各 5 步）**

- 情境 A「無約束自由文字 → 解析失敗」（12 行）：`temperature: 0.7`、無 `response_format` →
  回應被包在 ``` 圍欄且帶前綴 → **第 4 步 phase = error**，本機輸出真實
  `json.decoder.JSONDecodeError: Expecting value: line 1 column 1 (char 0)` → 第 5 步診斷。
- 情境 B「Structured Outputs → 穩定入庫」（18 行）：`temperature: 0.0` +
  `response_format: {type:"json_schema", json_schema:{name:"bug_diagnosis", strict:true, schema:{…}}}`
  → 回應為純 JSON → `assert finish_reason == "stop"` → `json.loads` 成功，輸出
  `Parsed OK -> file='app.py', line=2, severity='high'`。

> 情境切換會重設步驟索引並重建 Python 面板；`wire_view.payload` 全部為合法 JSON。

### 5. 已測項目（自動化驗證）

驗證方式：Headless Chrome + DevTools Protocol（375×812 / 1280×900），
另以 Python 檢查檔案、JSON 與快取清單。

- [x] **98/98 斷言通過，0 筆 console error / exception / 失敗請求**
- [x] 全部 15 個資源 HTTP 200（HTML、CSS、4 個 JS module、3 個資料 module、2 個 JSON、2 個 PNG）
- [x] Ch 1：5 個 h2、1 個比較表、3 個 callout、2 個程式碼區塊、5 筆本章大綱、inline code 正常
- [x] Ch 2：5 個 h2、2 個比較表、3 個 callout、2 個情境分頁
- [x] **除錯器確實嵌在 1.3 / 2.3 段落之間**（其前方有 3 個 h2），非置頂
- [x] 步進：`上一步 / 下一步 / 重設` 正確改變步驟；執行行高亮並自動捲動至可視區
- [x] 累積 messages[]：第 5 步正確顯示 3 個 `[重傳]` + 1 個 `[新增]`
- [x] Token 狀態列隨步驟更新（65 → 185；累計 65 → 120 → 305 → 375）
- [x] 本機輸出區塊僅在有資料的步驟出現；A 情境第 4 步顯示 JSONDecodeError、B 情境第 4 步顯示解析成功
- [x] 情境切換：切到 B 時步驟重設為 1/5、Python 面板換成 18 行、wire 模式保持
- [x] **所有 wire dump 逐行組回後皆可被 `JSON.parse` 成功解析**
- [x] 具註解欄位可點擊展開，說明框插入於該行正下方
- [x] 目錄抽屜：8 筆（2 ready + 6 planned）、planned 不可點擊且附 roadmap
- [x] 範例檔案抽屜：3 個分頁、切換正常
- [x] **抽屜關閉後視覺上確實消失**（`getComputedStyle(...).display === "none"`）
- [x] 375px 無水平溢出；桌面閱讀欄實寬 740px（約 43 CJK 字元/行）
- [x] 重載後章節、`inspector_mode`、每章閱讀進度皆由 localStorage 還原
- [x] Service Worker 轉為 active；快取 `llm-agent-book-v2` 建立（14 筆）；
      舊快取 `llm-anatomy-v1` 已被清除
- [x] `sw.js` 預快取清單與磁碟實際檔案 100% 對應（無多無缺）
- [x] 全案掃描無根路徑、無 CDN、無 `<canvas>`、無框架

### 6. 待辦任務（後續階段）

- [ ] **Ch 3** 讓模型動手：Function Calling 與控制權邊界（`tool_calls` / `tool_call_id`）
- [ ] **Ch 4** 從單次呼叫到迴圈：Agent Loop、工具執行與終止條件
- [ ] **Ch 5** 上下文爆炸：Context Window、摘要與檢索
- [ ] **Ch 6** 生產環境的真相：延遲、成本、失敗模式與守衛機制
- [ ] **Ch 7** 設計你的介面：把 LLM 當成不可靠的子系統
- [ ] 附錄：API 欄位速查、術語對照、重現環境
- [ ] 新增章節只需：`data/chapters/chN.js`（export `{meta, blocks, debuggers}`）
      ＋ `data/book_index.js` 加一筆（status: "ready", module: "../data/chapters/chN.js"）；
      `js/*` 引擎與 `sw.js` 預快取清單外，**引擎不需修改**
- [ ] 鍵盤操作：左右方向鍵切換步驟、Esc 關閉抽屜（Esc 已實作）
- [ ] 除錯器：可拖曳的步驟時間軸、逐行「為什麼是這一步」的補充說明
- [ ] 內文：跨章交叉連結（例如 1.4 連到 5.x）、章末自我測驗題
- [ ] Lighthouse / 效能檢測與字型最佳化
- [ ] 離線安裝提示（beforeinstallprompt）

### 7. 本地執行方式

```bash
cd HW08-
python -m http.server 8000
# 開啟 http://localhost:8000/
```

> 必須透過 HTTP 伺服器開啟：本書使用原生 ES Module 與動態 `import()` 載入章節，
> 直接以 `file://` 開啟會被瀏覽器的同源政策擋下。

---

## 歷史紀錄

### v1 Phase 1 — 核心 PWA 引擎 + Ch 1 & Ch 2（已於 v2 重構中取代）

已交付並通過驗證的內容：`index.html`、`manifest.json`、`sw.js`（v1）、`css/style.css`、
`js/{app,player,inspector}.js`、`data/{chapters,files}.js`、`data/traces/{ch1,ch2}.json`、
`assets/icon-{192,512}.png`。
其中的 SVG 封包動畫播放器與菱形節點圖已於 v2 依 AGENTS.md §3 移除，改以 Python 步進除錯器取代；
`data/files.js`、`manifest.json`、PNG 圖示則沿用至今。
