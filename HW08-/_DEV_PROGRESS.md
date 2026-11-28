# _DEV_PROGRESS.md — 開發進度

> 依 AGENTS.md §4 要求，於每個里程碑完成後更新，記錄「已測項目」與「待辦任務」。

---

## v6：最終版——Ch 7、附錄、離線 QR 安裝引導（已完成 ✅）

**完成日期**：2026-11-28
**範圍對照**：PLAN_v6.md §1～§6
**全書狀態**：8 篇（Ch 1–Ch 7 ＋ 附錄）全部 `status: "ready"`，全鏈路連通。

### 1. Ch 7 — 架構選型：Prompt、Workflow 還是 Agent？

- 敘事正文 **1,649** 中文字（規格 1,600–2,000 ✅）、5 節、5 處行內 `#標籤`
- 章節標籤：`#架構選型` `#確定性管線` `#成本權衡` `#奧卡姆剃刀`
- 結構：`7.1` 什麼問題都丟給 Agent 的反模式（執行路徑不確定／延遲複合成長／安全面擴大）
  → `7.2` **四層光譜**（L1 單次呼叫／L2 固定管線／L3 意圖路由／L4 自主代理）對照表
  → `7.3` 步進除錯 → `7.4` **四問檢核**清單 ＋ 2 個 callout
  → `7.5` 全書總結與附錄導引
- **雙情境除錯器 `ch7_arch_compare`**（同一任務「檢查 app.py 的型別與除零風險」）：
  - 情境 A「固定管線 Workflow → 1 次往返」**5 步**（14 行 Python）：
    Host 用 Python 讀檔（0 tokens）→ 唯一一次 POST（180）→
    嚴格型別 JSON（75，累計 **255**，`finish_reason: stop`）→
    Python 直接排版報告 → 結論
  - 情境 B「過度設計 Agent → 4 輪繞路」**6 步**（22 行 Python）：
    260 → 278 → 630 → 1,070 → **1,675**，4 次往返、3 次工具呼叫（其中 list_files 與 run_test 都不必要）
  - 對照結論：**6.5 倍詞元、4 倍往返，答案品質相同**；Workflow 輸出可預測、Agent 不可預測
- terms 4 項：Deterministic Workflow vs. Agentic System、LLM Router / Orchestrator、
  Evaluation / Evals、Latency & Cost Trade-off

### 2. 附錄 — 從零手寫：最小可執行 Agent

- 敘事正文 **949** 中文字（規格 900–1,300 ✅）、5 節、4 處行內 `#標籤`
- 章節標籤：`#純requests實作` `#零框架依賴` `#全書總串聯` `#可執行範本`
- 結構：`A.1` 為什麼不用框架（可攜性／可稽核／刻意沒做的事）
  → `A.2` **mini_agent.py 完整程式碼** → `A.3` **逐段對照全書的映射表**（11 列）
  → `A.4` 四個延伸方向（SSE / MCP / Observability / Multi-Agent）→ `A.5` 結語
- **mini_agent.py**：**79 行（61 行程式碼）**，只用 `requests`，頂端 3 個常數即可在
  OpenAI / DeepSeek / Groq / Gemini 相容端點與本機 Ollama（`http://localhost:11434/v1/chat/completions`）之間切換
- **語法驗證**：`ast.parse()` 通過（資料檔內嵌字串 ＋ 瀏覽器 DOM 取出版本，兩份皆 OK），
  函式齊備：`safe_read_file` / `safe_write_file` / `run_test` / `run_agent`
- terms 4 項：SSE Streaming、MCP、LLM Observability / Tracing、Multi-Agent Handoff

### 3. 程式碼複製按鈕（js/book.js）

`{ type: "code" }` 區塊右上角新增「複製程式碼」按鈕（與 terms 搜尋鈕共用同一套
`navigator.clipboard.writeText()` ＋ `execCommand` fallback），複製後顯示「已複製 ✓」並於 1.6 秒後還原。
附錄的 `mini_agent.py` 因此可以一鍵貼上直接跑。

### 4. 純離線 QR Code 編碼器（js/qrcode.js）

- 自實作 ISO/IEC 18004 **Byte Mode**：GF(256) 對數／指數表、Reed-Solomon 錯誤更正、
  自動選版、區塊切割與交錯、定位／分隔／計時／校正圖樣、之字形資料置放、
  8 種遮罩與懲罰分數評估、BCH 格式資訊與版本資訊
- **零外部相依、零網路請求**：輸出純 SVG（深色 `#1c1e21` 模組 ＋ 純白靜默區）
- **解碼驗證**：以 OpenCV `QRCodeDetector` 解回字串
  - Node 端批次測試 **6/6 通過**（版本 1～6、網址長度 1～89 字元）
  - 瀏覽器實際截圖的 SVG **解碼為完全相同的 `http://localhost:8000/?install=1`** ✅

> 實作過程抓到兩個真實 bug：定位圖樣的分隔線畫成深色（應為淺色）、
> 短區塊交錯時少算一個碼字（導致 ECC 位移、無法解碼）。兩者皆已修正並以解碼器驗證。

### 5. 非 PWA 浮動安裝引導（js/pwa_install.js）

- **已安裝為 standalone PWA → 完全不渲染**（已用 `matchMedia` 覆寫驗證：無 FAB、無 modal）
- 非 PWA：右下角低調浮動藥丸「手機安裝」→ 開啟 modal 顯示離線 SVG QR Code ＋ 網址預覽 ＋
  說明；捕獲到 `beforeinstallprompt` 時額外提供「直接安裝到本機」按鈕
- **`?install=1` 自動滑出底部安裝卡**：Android 顯示一鍵系統安裝、iOS 顯示「分享 → 加入主畫面」兩步、
  其他瀏覽器顯示選單提示，並附可摺疊的 QR Code 切換
- 進入時以 `history.replaceState` 清掉 `?install=1`，關閉後以 `sessionStorage` 記住避免重新整理時反覆打擾

> 修正一個真實 bug：原本「關閉桌面版 modal」也會寫入 sessionStorage，導致手機掃碼進場的自動安裝卡被誤判為已忽略而不再出現；現已區分 `sheetMode`。

### 6. Service Worker v6 與 README.md

- `sw.js`：`CACHE_NAME` → **`llm-agent-book-v6"`**；預快取補上 `ch7.js`、`appendix.js`、
  `qrcode.js`、`pwa_install.js`（共 **21 項**），與磁碟上的 web 執行期資產 **100% 對應**
  （`.md` 文件不屬於執行期資產）；Network-First + `skipWaiting` + `clients.claim` 維持不變
- 新增 `README.md`：書本目錄表、技術特色、本機執行、GitHub Pages 上架步驟、PWA 手機安裝說明

### 7. 已測項目（自動化驗證：128/128 通過，0 console error）

> 安全守則：本輪**只啟動並終止自建的專屬 `--user-data-dir` Headless Chrome**，
> 結束時以命令列比對該唯一目錄路徑逐個終止行程；**未執行任何全域結束 Chrome 的指令**。

- [x] `sw.js` 為 v6、Network-First 與 `skipWaiting`／`clients.claim` 保留、
      預快取含 ch1～ch7 + appendix + qrcode.js + pwa_install.js；v6 快取建立、v5／v4 快取清除
- [x] **QR Code 由瀏覽器實際渲染後截圖，經 OpenCV 解碼為完全相同的 `?install=1` 網址**；
      頁面期間 `performance` 記錄中**外部請求數 = 0**
- [x] `mini_agent.py` 通過 `ast.parse()`（資料檔內嵌字串 ＋ 瀏覽器 DOM 取出版本）
- [x] 非 PWA：FAB 可見、modal 可開可關、QR 為純 SVG（0 個 `<img>`）、網址預覽正確
- [x] `?install=1`：自動彈出安裝卡、網址參數被清除、含 CTA／QR 切換、關閉後重新進入不再打擾
- [x] standalone 模式：**無 FAB、無 modal**（以 `matchMedia` 覆寫模擬驗證）
- [x] **全書 8 篇於 375px 與 1280px 皆無水平溢出**、閱讀欄 740px、切換後回到頂端
- [x] 8 篇皆正確渲染標題、4 個 `#標籤`、4 張 terms 卡片
- [x] 具除錯器的章節：**每一步的 wire payload 皆可 `JSON.parse`**、註解可展開
- [x] Ch 7 雙情境：A 5 步累計 255、B 6 步 prompt 260，切換正確
- [x] 附錄「複製程式碼」→ 剪貼簿內容與原始碼一致（Windows 剪貼簿會把換行正規化為 CRLF，比對時已統一）
- [x] 目錄 8 筆全部 ready、無 planned；附錄只有「上一章」卡片並指向 Ch 7
- [x] `sw.js` 預快取與磁碟 web 資產 100% 對應；全案無根路徑、無 CDN、無 `<canvas>`、無框架

### 8. 八篇字數現況

| 章節 | 字數 | 規格 | 狀態 |
|---|---|---|---|
| Ch 1 | 1,798 | 1,400–1,800 | ✅ |
| Ch 2 | 1,856 | 1,500–1,900 | ✅ |
| Ch 3 | 1,651 | 1,600–2,000 | ✅ |
| Ch 4 | 1,839 | 1,700–2,100 | ✅ |
| Ch 5 | 1,632 | 1,600–2,000 | ✅ |
| Ch 6 | 1,797 | 1,700–2,100 | ✅ |
| Ch 7 | 1,649 | 1,600–2,000 | ✅ |
| 附錄 | 949 | 900–1,300 | ✅ |

### 9. 剩餘可選強化（非阻擋）

- [ ] 內文加入跨章交叉連結（例如 1.4 連到 5.x）與章末自我測驗
- [ ] terms 地圖改為可由術語表自動產生，避免每章手寫
- [ ] 離線安裝卡加上「已安裝」狀態偵測（`appinstalled` 事件後永久隱藏）
- [ ] Lighthouse / 效能檢測與字型最佳化
- [ ] 評測（Evals）章節素材：把 Ch 2 的 JSON 契約做成離線回歸測試集

---

## v5：Ch 5 與 Ch 6（Context Window／檢索本質、錯誤恢復與安全邊界）（已完成 ✅）

**完成日期**：2026-11-28
**範圍對照**：PLAN_v5.md §1～§5
**引擎變更**：**零**。`js/book.js`、`js/debugger.js`、`js/json_view.js`、`js/highlight.js`
完全未改動，Ch 5／Ch 6 純以既有雙情境除錯器架構實作。

### 1. Ch 5 — 記憶的極限：Context Window 與檢索本質

- 敘事正文 **1,632** 中文字（規格 1,600–2,000 ✅）、6 節、7 處行內 `#標籤`
- 章節標籤：`#上下文視窗` `#資訊稀釋` `#按需檢索` `#Token預算`
- 結構：
  1. `5.1 當專案從 3 個檔案變成 500 個檔案`——`input_tokens + output_tokens <= context_limit`
     的硬性物理、上下文視窗是登記簿而非記憶體
  2. `5.2 裝不下之外的隱形殺手：資訊稀釋（Context Rot / Lost in the Middle）`
     ——視窗很大不等於讀得準；丟最舊訊息與摘要兩種策略的副作用
  3. `5.3 拆解 RAG 與 Agent 檢索的共同底層邏輯`——含
     「整包塞入 / 靜態 RAG 管線 / 主動檢索」三欄對照表
  4. `5.4 步進除錯`（除錯器 `ch5_context_retrieval`）
  5. `5.5 記憶管理的工程清單`——pitfall（裁剪不可拆散 tool 配對）＋ rule（Token 預算）
  6. `5.6 本章小結與下一章銜接`
- **雙情境除錯器 `ch5_context_retrieval`**
  - 情境 A「硬塞全文 → Context 超限失敗」**5 步**（12 行 Python）：
    讀入 12,000 行日誌（9,420 tokens）→ 送出 9,620 tokens →
    **第 3 步 phase = 錯誤**，HTTP 400 `context_length_exceeded` →
    土砲救援 `messages[-2:]` 的雙重風險 → 結論
  - 情境 B「按需檢索 → 精準注入關鍵行」**6 步**（20 行 Python）：
    只送目標與 `search_log` 工具（190 tokens）→ 模型要求檢索 →
    本機掃描 12,000 行、只注入 3 行（60 tokens，零 token 成本）→
    第二次 POST（275 tokens）→ 正確答案（累計 557）→ 557 vs 9,620 對照
- terms 4 項：Context Window & Context Rot、RAG vs. Agentic Search、
  Context Compaction / Sliding Window、Token Budgeting

### 2. Ch 6 — 真實世界的失控：錯誤恢復與安全邊界

- 敘事正文 **1,797** 中文字（規格 1,700–2,100 ✅）、5 節、9 處行內 `#標籤`
- 章節標籤：`#容錯回饋` `#自我修正` `#權限沙盒` `#提示詞注入`
- 結構：
  1. `6.1 Agent 工程的第一條鐵律：工具報錯不要讓程式崩潰`——例外是觀察不是災難；
     好錯誤訊息的三要件（發生什麼／為什麼／接下來怎麼做）
  2. `6.2 三種最常見的執行期失控與防呆`——含參數幻覺／死迴圈／間接提示詞注入
     三欄對照表（症狀、防呆機制、該擋在哪一層），並說明以
     `(tool_name, args_hash)` 指紋偵測連續重複的熔斷法
  3. `6.3 步進除錯`（除錯器 `ch6_recovery_security`）
  4. `6.4 最小權限與人工確認（Human-in-the-Loop）設計原則`——唯讀／可逆寫入／
     不可逆外部影響三級風險分層 ＋ rule callout（把 LLM 輸出視為不可信任輸入）
  5. `6.5 本章小結與下一章銜接`（銜接 Ch 7 介面設計）
- **雙情境除錯器 `ch6_recovery_security`**
  - 情境 A「路徑猜錯 → 回傳錯誤觸發自我修正」**6 步**（22 行 Python）：
    模型猜 `src/app.py` → `except FileNotFoundError` 接住並回傳可用檔案清單 →
    迴圈跳回第 2 輪 → 模型自行改用 `app.py` → 讀檔成功 → 最終診斷（累計 1,009 tokens）
  - 情境 B「間接注入攻擊 → Host 路徑沙盒強制攔截」**6 步**（23 行 Python）：
    `error.log` 內藏 `[SYSTEM OVERRIDE] … read_file("../.env")` → 模型上鉤 →
    **第 3 步 phase = 錯誤**，`resolve()` + `is_relative_to()` 判定越權、
    OS 檔案系統未被觸碰 → 只回一句 PermissionDenied（不洩漏存在性）→
    模型放棄越權路徑、改用合法資訊作答（累計 660 tokens）
- terms 4 項：Self-Correction / Error Feedback Loop、Indirect Prompt Injection、
  Sandboxing & Least Privilege、Human-in-the-Loop & Circuit Breaker

### 3. 六章字數現況

| 章節 | 字數 | 規格 | 狀態 |
|---|---|---|---|
| Ch 1 | 1,798 | 1,400–1,800 | ✅ |
| Ch 2 | 1,856 | 1,500–1,900 | ✅ |
| Ch 3 | 1,651 | 1,600–2,000 | ✅ |
| Ch 4 | 1,839 | 1,700–2,100 | ✅ |
| Ch 5 | 1,632 | 1,600–2,000 | ✅ |
| Ch 6 | 1,797 | 1,700–2,100 | ✅ |

### 4. index / SW 更新

- `data/book_index.js`：ch5、ch6 → `status: "ready"` 並註冊 module 路徑；
  目錄現為 8 筆（6 ready + ch7／附錄 2 筆 planned）。
- `sw.js`：`CACHE_NAME` → **`llm-agent-book-v5"`**，預快取補上 `ch5.js`、`ch6.js`
  （共 18 項，與磁碟 100% 對應）；Network-First 策略與 `skipWaiting` / `clients.claim` 維持不變。

### 5. 已測項目（自動化驗證：160/160 通過，0 console error）

> 安全守則：本輪**只啟動並終止本次自建的專屬 `--user-data-dir` Headless Chrome**，
> 結束時以命令列比對該唯一目錄路徑逐個終止行程；**未執行任何全域結束 Chrome 的指令**。

- [x] `sw.js` 為 v5、Network-First 與 `skipWaiting`／`clients.claim` 保留、
      預快取含 ch1～ch6 全部章節檔；v5 快取建立、v4 快取清除
- [x] **F5 抽屜行為回歸**：刷新後 `hidden` 為 true、`display: none`、遮罩隱藏、
      無捲動鎖；刷新後開關仍可正常切換
- [x] **Ch 1～Ch 6 於 375px 皆無水平溢出、切換後 `scrollY === 0`**
- [x] Ch 1～Ch 6 每章 4 個 `#標籤` 膠囊、1 個 terms 區塊 + 4 張卡片
- [x] **六章、所有情境、每一步的 wire payload 逐行組回皆可 `JSON.parse` 成功解析**
      （Ch1 7 步、Ch2 5+5 步、Ch3 8 步、Ch4 10 步、Ch5 5+6 步、Ch6 6+6 步）
- [x] 每一步都有可展開的欄位註解、都有高亮的執行行
- [x] 六章 terms 複製按鈕皆可複製到剪貼簿（`readText()` 回讀相符）、顯示「已複製」並還原
- [x] **Ch 5 情境 A 第 3 步**：`phase = 錯誤`、console 顯示 `HTTPError 400`、
      wire 為 `error.code = "context_length_exceeded"`；情境 B 第 3 步本機掃描
      命中 `line 11842`
- [x] **Ch 6 情境 A 第 3 步**：接住 `FileNotFoundError` 且堆疊出現錯誤觀察字串；
      **情境 B 第 3 步**：`phase = 錯誤`、`SECURITY BLOCKED`、
      wire 中 `os_filesystem_touched = false`、`action = "blocked"`
- [x] 目錄 8 筆（6 ready + 2 planned）、planned 不可點擊；
      ch6 的下一張卡片指向 planned 的 ch7（不會切換）、上一張卡片正確回到 ch5 並回到頂端
- [x] 1280px 桌機：六章皆無水平溢出、閱讀欄 740px
- [x] `sw.js` 預快取清單與磁碟檔案 100% 對應（18 項）
- [x] 全案無根路徑、無 CDN、無 `<canvas>`、無框架

---

## v4：SW Network-First 修正、中文 `#標籤` 體驗、Ch 3 與 Ch 4（已完成 ✅）

**完成日期**：2026-11-27
**範圍對照**：PLAN_v4.md §1～§5

### 1. F5 刷新導致抽屜彈出收不回去 — 已根治

| 層面 | 修正 |
|---|---|
| **Service Worker** | `CACHE_NAME` 升為 `llm-agent-book-v4`；`install` 加 `self.skipWaiting()`；`activate` 加 `self.clients.claim()`（並清除所有非 v4 快取） |
| **抓取策略** | 由 Cache-First 改為 **Network-First + Cache Fallback**：`fetch(req, { cache: "no-cache" })` 優先，成功即更新快取；網路失敗才 `caches.match(req)`。避免「新 DOM + 舊 CSS/JS」混用造成抽屜狀態異常 |
| **CSS 防禦** | 新增 `.drawer[hidden], .drawer-backdrop[hidden], .scrim[hidden] { display: none !important; }`；抽屜遮罩 class 由 `scrim` 更名為 `drawer-backdrop` |
| **初始化** | `js/book.js` 的 `boot()` 開頭一律先呼叫 `closeDrawers()`，確保快取中的殘留 DOM 狀態不會讓抽屜留在畫面上 |

### 2. 中文 `#標籤` 與漸進術語體驗

- **新增 `meta.tags`**：章節標題下方渲染中文 `#標籤` 膠囊（`.chapter-head .tag-pill`）。
- **新增行內 `#中文標籤`**：段落中的 `#標籤` 會就地渲染成 `.inline-tag` 膠囊；
  解析器只把「`#` + 中文」視為標籤，因此 `#1` 與 Markdown 標題不會被誤判。
- **新增 `tags` 區塊類型**：`{ type: "tags", items: [...] }` 可在正文任何位置插入標籤列。
- **Ch 1／Ch 2 正文精簡**：移除過密的行內英文括號，保留最核心的中英對照
  （Ch 1：無狀態協定（Stateless Protocol）、上下文視窗（Context Window）、
  詞元化（Tokenization）、檢索增強生成（Retrieval-Augmented Generation, RAG）；
  Ch 2：結束原因（Finish Reason）、受限解碼（Constrained Decoding）、
  結構化輸出（Structured Outputs）），其餘改以中文 + `#標籤` 呈現；
  完整英文檢索詞保留在章末 terms 卡片。
- **漸進術語規則（Ch 3 起）**：Ch 3／Ch 4 直接沿用業界通用英文（Function Calling、
  Tool Schema、ReAct、Agent Loop），同時提供中文 `#標籤` 供快速掃讀。

### 3. Ch 3 / Ch 4 製作

**Ch 3 — Function Calling：決策權與執行權分離**
- 敘事正文 **1,651** 中文字（規格 1,600–2,000 ✅）
- 6 節：3.1 打破最大誤解／3.2 兩段式協定（工具註冊）／3.3 拆解關鍵 I/O
  （`tool_calls`、`content: null`、`arguments` 字串化、`tool_call_id` 因果配對）／
  3.4 步進除錯（除錯器 `ch3_tool_call`）／3.5 工程視角：控制反轉（含對照表與
  路徑穿越 pitfall）／3.6 小結與銜接
- 除錯器 `ch3_tool_call`：單情境「單輪 Tool Calling 往返」、**8 步**、20 行 Python，
  逐步呈現 `tools` 註冊 → 第一次 POST → `finish_reason: "tool_calls"` →
  原樣 append assistant → `json.loads` + 本機 `read_file` → 帶同一 ID 的 tool 訊息 →
  第二次 POST（四則訊息）→ 最終答案（`finish_reason: "stop"`）
- terms 4 項：Function Calling / Tool Use、JSON Schema Tool Definition、
  tool_call_id 因果綁定、Parallel Tool Calling

**Ch 4 — Agent 誕生：20 行程式碼的 while 迴圈**
- 敘事正文 **1,839** 中文字（規格 1,700–2,100 ✅）
- 5 節：4.1 戳破神秘感（Agent = for 迴圈）／4.2 ReAct 與 API 封包一對一對應（對照表）／
  4.3 步進除錯（除錯器 `ch4_agent_loop`）／4.4 迴圈代價與煞車機制
  （`MAX_STEPS`、token 預算、Workflow vs. Agent）／4.5 小結與銜接
- 除錯器 `ch4_agent_loop`：單情境「4 輪自主除錯迴圈」、**10 步**、21 行 Python，
  含 `TOOL_MAP` 工具分派表與 `MAX_STEPS = 6`；
  走完「跑測試 → 讀檔 → 改檔 → 再驗證 → 收尾」五輪，
  Token 曲線 262 → 602 → 1,040 → 1,525 → 2,110
- terms 4 項：Agent Loop、ReAct Framework、Stop Condition & max_steps、Execution Trajectory

**四章敘事字數現況**

| 章節 | 字數 | 規格 | 狀態 |
|---|---|---|---|
| Ch 1 | 1,798 | 1,400–1,800 | ✅ |
| Ch 2 | 1,856 | 1,500–1,900 | ✅ |
| Ch 3 | 1,651 | 1,600–2,000 | ✅ |
| Ch 4 | 1,839 | 1,700–2,100 | ✅ |

### 4. 已測項目（自動化驗證，93/93 通過，0 console error）

> 安全守則：本輪驗證**只啟動與關閉本次自建的專屬 `--user-data-dir` Headless Chrome**，
> 結束時以命令列比對該唯一目錄路徑來終止行程，**完全沒有執行任何全域殺掉 Chrome 的指令**。

- [x] `sw.js` 為 v4、含 `skipWaiting` / `clients.claim`、fetch 順序為 Network-First
      （`fetch` 出現在 `caches.match` 之前）、預快取含 ch3.js 與 ch4.js
- [x] v4 快取建立、v3 快取清除、快取項目 ≥ 16
- [x] **F5 一般刷新後抽屜保持隱藏**（`hidden` 屬性為 true、`display: none`、
      遮罩亦隱藏、`body` 無 `is-locked`），且刷新後開關仍可正常切換
- [x] **離線模擬**：切到 offline 後重新載入，章節與除錯器仍可正常渲染（Network-First → 快取回退）
- [x] Ch 1–Ch 4 皆正確載入（標題正確、4 個 `#標籤` 膠囊、1 個 terms 區塊 + 4 張卡片）
- [x] Ch 1–Ch 4 切換章節後 `window.scrollY === 0`
- [x] **Ch 1（7 步）／Ch 2（5 步）／Ch 3（8 步）／Ch 4（10 步）每一步的 wire payload
      逐行組回後皆可被 `JSON.parse` 成功解析**
- [x] 四章的**每一步**都有可展開的欄位註解，且每一步都有高亮的執行行
- [x] 點擊註解可就地展開說明框
- [x] 四章的 terms 複製按鈕皆可複製到剪貼簿（`readText()` 回讀相符）、顯示「已複製」並於 1.6 秒後還原
- [x] **Ch 4 跨迭代的行號高亮**：第 1 步高亮 for 迴圈標頭（第 12 行），
      第 4 步（第二輪 API 呼叫）執行位置跳回第 12 行 + 第 13 行
- [x] 目錄 8 筆（4 ready + 4 planned）、planned 不可點擊、
      上一章卡片由 Ch 4 正確導回 Ch 3 且回到頂端
- [x] 1280px 桌機：無水平溢出、閱讀欄 740px、terms 網格 2 欄
- [x] `sw.js` 預快取清單與磁碟檔案 100% 對應（16 項，含 ch3/ch4）
- [x] 全案無根路徑、無 CDN、無 `<canvas>`、無框架

### 5. 本輪修掉的一個真實版面缺陷

`ch3` / `ch4` 在 375px 會產生水平溢出（scrollWidth 573 / 525 > 375）。
根因是**過長的行內 `` `code` `` 帶 `white-space: nowrap`**（如 Ch 3 的
`{ "role": "tool", "tool_call_id": … }` 片段），撐破閱讀欄。
已改為：行內程式碼超過 32 字元時加上 `.inline-code--wrap`（`white-space: normal` +
`overflow-wrap: anywhere`），短識別字（`messages`、`tool_call_id`）仍維持不斷行。

---

## v3 UX 修正與內容強化（已完成 ✅）

**完成日期**：2026-11-27
**範圍對照**：本次需求 1～6 項；並已同步回寫 `AGENTS.md` §2.1 / §2.2 / §4

### 1. 章節切換捲動語意修正（js/book.js）

| 路徑 | 行為 | 實作 |
|---|---|---|
| 頁面初次重載 | **還原**上次的閱讀位置 | `selectChapter(id, { restoreScroll: true })` |
| 目錄點擊切章 | **回到頂端** | `selectChapter(id, { restoreScroll: false })` |
| 目錄點擊「目前章節」 | **回到頂端** | 同上（不特別判斷是否同章） |
| 上一章 / 下一章卡片 | **回到頂端** | 同上 |

主動切換的完整順序（已寫入 AGENTS.md §4）：
`closeDrawers()`（關抽屜＋解除 `body.is-locked`）→ 渲染章節 →
`window.scrollTo({ top: 0, left: 0, behavior: "instant" })` →
重置內部捲動容器（`.dbg-code` / `.json-dump` / `.table-scroll` / `.code-pre` / `.file-view`
的 `scrollTop` 與 `scrollLeft`）→ 進度條立即歸零 → 寫入儲存的閱讀進度 = 0。

**修正過程中抓到一個真實 bug**：還原路徑原本先呼叫 `updateProgressBar()` 再呼叫 `restoreScroll()`，
而 `updateProgressBar()` 會把當下的 `scrollY`（重載後為 0）寫回 localStorage，
直接覆蓋掉先前存下的閱讀比例，導致「重載後位置還原」永遠失效。
現已改為**先取出比例再捲動**，並以 `suppressProgressWrite` 旗標在還原期間暫停寫入。

### 2. 新增 `terms` 區塊（js/book.js、css/style.css）

資料格式（已寫入 AGENTS.md §2.2，供後續章節一致沿用）：

```js
{ type: "terms", title: "本章專有名詞與延伸搜尋地圖",
  items: [{ term_zh, term_en, summary, angle, search_query }] }
```

- 渲染為易掃描的技術書卡片：中文專有名詞（粗體）＋ 英文對照（等寬、弱化）
  ＋ 一句話工程定位 ＋ 「延伸切入」角度 ＋ 搜尋關鍵字按鈕。
- 版面：375px 手機 **單欄**，≥620px 桌機 **2 欄網格**（已驗證）。
- 搜尋按鈕：`navigator.clipboard.writeText()` 複製 `search_query`，
  非安全來源時退回 `document.execCommand("copy")`；成功後短暫顯示「已複製」，
  1.6 秒後還原原字串；失敗則顯示「複製失敗，請手動選取」。
- **全區塊不含任何外部連結**（`terms-block a[href^="http"]` 數量 = 0），維持純離線 PWA。

### 3. 內容強化（data/chapters/ch1.js、ch2.js）

依 AGENTS.md §2 新增的「Bilingual First-Use Terminology」規則：

**Ch 1 首次出現即標註**：請求主體（Request Body）、會話（Session）、
**無狀態協定（Stateless Protocol）**、詞元（Token）、延遲（Latency）、
訊息（Message）、重傳（Resend）、上下文（Context）、平方級（Quadratic）、
上下文視窗（Context Window）、詞元化（Tokenization）、
摘要（Summarization）、向量資料庫（Vector Database）、
檢索增強生成（Retrieval-Augmented Generation, RAG）。

**Ch 2 首次出現即標註**：型別（Type）、抽樣（Sampling）、溫度（Temperature）、
最大輸出長度（Max Tokens）、結束原因（Finish Reason）、機率分佈（Probability Distribution）、
隨機種子（Seed）、內容政策過濾（Content Filter）、
**受限解碼（Constrained Decoding）**、JSON 模式（JSON Mode）、
結構化輸出（Structured Outputs）、枚舉（Enum）、
必填欄位（Required Fields）、JSON Schema（結構化描述子）。

關鍵概念另以 `**粗體**` 標示以提升掃描性
（Ch 1 共 15 處粗體、Ch 2 共 14 處，其中 Ch 1 有 14 處、Ch 2 有 10 處為中英對照粗體）。

**Ch 1 terms（4 項）**：Stateless Protocol、Tokenization / Byte Pair Encoding、
Prompt Caching / KV Cache、Context Window。
**Ch 2 terms（4 項）**：Temperature & Top-p (Nucleus Sampling)、
Constrained Decoding (FSM / CFG)、JSON Schema / Pydantic、Finish Reason。

> 依 AGENTS.md §2.2，兩個 terms 區塊皆置於「本章小結」之前（Ch 1 在 1.5 前、Ch 2 在 2.5 前），
> 不編號、不進入本章大綱。

**敘事正文字數（不含程式碼、除錯器 JSON 與 terms 參考面板）**

| 章節 | 字數 | PLAN 規格 | 狀態 |
|---|---|---|---|
| Ch 1 | 1,796 | 1,400–1,800 | ✅ |
| Ch 2 | 1,841 | 1,500–1,900 | ✅ |

> 為了在加入中英對照與粗體標示後仍維持規格字數，Ch 1 的敘事文字已做一輪精簡
> （刪去重複修飾、合併同義敘述），技術內容與數字推導均未刪減。

### 4. Service Worker 升版

`CACHE_NAME` 由 `llm-agent-book-v2` 升為 **`llm-agent-book-v3`**；
`activate` 會清除所有舊快取（實測 v2 / v1 皆已移除）。
預快取清單仍為 14 項，與磁碟實際檔案 100% 對應（本次無新增或刪除檔案）。

### 5. 已測項目（自動化驗證）

驗證方式：Headless Chrome + DevTools Protocol（375×812 / 1280×900）。

**v3 新增功能組（53/53 通過）**

- [x] Ch 1 / Ch 2 各渲染 1 個 `.terms-block`、4 張 `.term-card`、4 個搜尋按鈕
- [x] 卡片內容正確：中文名、英文對照、定位句、「延伸切入」標籤
- [x] terms 區塊確實位於「本章小結」之前；本章大綱仍為 5 筆（terms 不編號）
- [x] 點擊搜尋按鈕 → 按鈕文字變「已複製」且帶 `.is-copied` class
- [x] 剪貼簿內容確實等於 `search_query`（以 `navigator.clipboard.readText()` 回讀驗證）
- [x] 1.6 秒後按鈕還原為原查詢字串、class 移除
- [x] terms 區塊內無任何外部連結
- [x] **Ch 1 捲到底（scrollY = 8776、進度條 100%、儲存進度 > 0.5）→ 經目錄切到 Ch 2 後：
      `window.scrollY === 0`、進度條 `0%`、Ch 2 儲存進度 `0`**
- [x] 切換後抽屜確實關閉、`body.is-locked` 已解除、內部捲動容器全部歸零
- [x] 點擊目錄中的「目前章節」同樣回到頂端
- [x] 上一章 / 下一章卡片切換同樣回到頂端
- [x] **重載後閱讀位置正確還原**（scrollY = 8526、進度條同步回復），
      證明 `restoreScroll = true` 與 `false` 兩條路徑確實分流
- [x] Service Worker：`llm-agent-book-v3` 存在、v2 與 v1 快取已清除、14 筆快取項目
- [x] 桌機 terms 網格 2 欄、手機 1 欄；375px 無水平溢出；桌機閱讀欄 740px

**v2 功能回歸組（40/40 通過，0 筆 console error / exception / 失敗請求）**

- [x] Ch 1 / Ch 2 版面結構、表格、callout、程式碼區塊、terms 區塊
- [x] 除錯器仍嵌在 1.3 之後（第 3 個 h2 之後）、14 行 Python、行號高亮
- [x] 步進至第 5 步：3 個 `[重傳]` + 1 個 `[新增]`、prompt 185、累計 305、本機輸出出現
- [x] Wire 檢視：徽章、註解欄位、逐行 JSON 可被 `JSON.parse` 解析、點擊展開註解
- [x] `inspector_mode` 持久化
- [x] 目錄抽屜 8 筆（2 ready + 6 planned，planned 附 roadmap）、範例檔案抽屜 3 個分頁
- [x] Ch 2 雙情境：A 情境第 4 步 `phase = 錯誤` 且出現 JSONDecodeError；
      切到 B 情境重設為 1/5、18 行 Python、第 4 步解析成功

**靜態檢查**

- [x] 4 個引擎檔案（`book.js` / `debugger.js` / `json_view.js` / `highlight.js`）
      零章節文字、零 trace payload（僅含 UI 字樣與介面標籤）
- [x] 全案無根路徑、無 CDN、無 `<canvas>`、無框架
- [x] `sw.js` 預快取清單與磁碟檔案 100% 對應、`CACHE_NAME` = `llm-agent-book-v3`
- [x] `manifest.json` 圖示尺寸與宣告相符、`start_url` / `scope` 皆為 `./`
- [x] 9 個 JS module 語法檢查（`node --check`）全數通過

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
├── sw.js                   # Service Worker：CACHE_NAME = "llm-agent-book-v3"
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
- [ ] **Ch 7 與附錄已完稿**；全書 8 篇（Ch 1–Ch 7 ＋ 附錄）皆為 `ready`
- [ ] 新增章節只需：`data/chapters/chN.js`（export `{meta, blocks, debuggers}`）
      ＋ `data/book_index.js` 加一筆（status: "ready", module: "../data/chapters/chN.js"）；
      `js/*` 引擎與 `sw.js` 預快取清單外，**引擎不需修改**
      （記得同步 `sw.js` 的 PRECACHE_ASSETS 並提升 `CACHE_NAME`）
- [ ] **每章都需附 `terms` 區塊**（格式見 AGENTS.md §2.2）、
      `meta.tags` 中文 `#標籤`（§2.3），並沿用「Ch 3 起的漸進術語規則」
- [ ] 鍵盤操作：左右方向鍵切換步驟、Esc 關閉抽屜（Esc 已實作）
- [ ] 除錯器：可拖曳的步驟時間軸、逐行「為什麼是這一步」的補充說明
- [ ] 內文：跨章交叉連結（例如 1.4 連到 5.x）、章末自我測驗題
- [ ] terms 地圖：支援由術語表自動產生（避免每章手寫重複結構）、
      或改為可摺疊的緊湊模式以省版面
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
