/* ============================================================
   專案展示資料（單一事實來源，內容皆對照各專案實測後之 README）
   順序即 Modal / 簡報頁碼順序：
   hw1(1) hw2(2) hw3(3) hw4(4) hw5(5) hw6(6) hw7(7) hw8(8) hw9(9) pos(10)
   僅負責資料本身，不含任何互動邏輯。
   ============================================================ */
(function () {
  "use strict";

  var PROJECTS = [
    {
      id: "hw1",
      badge: "HW1",
      pillar: "foundation",
      pillarLabel: "① 協定與開發基建",
      concept: "網路四層模型 · HTTP/1.1 協定無關性",
      modeTag: "🌐 線上互動頁 + CLI",
      title: "寫一個 curl",
      position: "以 Bash、Python Socket 與 PowerShell .NET 三版本手刻同一個 HTTP GET 工具，證明協定與語言無關。",
      highlights: [
        "<strong>三個漸進版本同一個 GET request</strong>：<code>fetch.sh</code>（Bash 呼叫系統 <code>curl</code> 黑盒子）、<code>fetch_raw.py</code>（Python 原生 <code>socket</code> + <code>ssl</code> 手組 HTTP/1.1 與 <code>chunked</code> 解碼）、<code>fetch_raw.ps1</code>（PowerShell .NET <code>TcpClient</code> + <code>SslStream</code>）。",
        "<strong>核心論點</strong>：v2 與 v3 的邏輯完全對等 —— 證明 HTTP/1.1 與 TLS 是純文字與位元組的跨語言契約，換語言只是換底層實作。",
        "<strong>靜態教學展示頁</strong>：內建 HTTP Request 封包語法高亮拆解、網路四層架構圖、<code>curl -v</code> 真實抓封包動畫（<code>assets/curl-v-animation.gif</code>）與深淺色主題切換。"
      ],
      tech: ["Bash", "Python socket/ssl", "PowerShell .NET", "TCP/TLS", "HTTP/1.1"],
      metrics: [
        { v: "33 項", k: "跨語言自動化測試（10 Shell／9 Python／14 PowerShell）" },
        { v: "3 種語言", k: "同一 GET request 從黑盒子到白盒子" },
        { v: "0 依賴", k: "全數使用系統標準庫，零第三方套件" }
      ],
      screenshots: [
        { src: "./HW01-curl/docs/screenshots/04-http-packet-anatomy.png", caption: "HTTP/1.1 請求封包語法高亮與逐行拆解" },
        { src: "./HW01-curl/docs/screenshots/03-network-layers.png", caption: "黑盒子 vs. 白盒子與四層網路分層架構" },
        { src: "./HW01-curl/docs/screenshots/06-dark-mode-curl-v.png", caption: "深色模式與 curl -v 真實交握封包過程" }
      ],
      notes: {
        duration: "~40 秒",
        pitch: "一開學老師要我們別把工具當黑盒子，所以我把同一個 GET 請求用 Bash、Python socket、PowerShell .NET 各手刻一次，自己走 TCP、TLS 握手跟 chunked 解碼，證明協定跟語言完全無關。",
        keywords: ["TCP/TLS 握手", "HTTP/1.1 \\r\\n\\r\\n", "Transfer-Encoding: chunked", "協定無關性"]
      },
      links: [
        { label: "互動展示頁 ↗", href: "./HW01-curl/index.html", primary: true },
        { label: "GitHub 原始碼 ↗", href: "https://github.com/NaroFeng/_se/tree/main/HW01-curl" }
      ]
    },
    {
      id: "hw2",
      badge: "HW2",
      pillar: "architecture",
      pillarLabel: "② 分層、微服務與上雲",
      concept: "四層架構 · RBAC 權限 · AJAX Partial · 三層測試",
      modeTag: "💻 本機全端 + 實機截圖",
      title: "金門大學校務系統",
      position: "以 Python Flask + SQLite + 原生 Vanilla JS 重構校務系統，支援 3000+ 使用者規模、資料驅動選單與三層自動化測試。",
      highlights: [
        "<strong>四層清晰分層</strong>：資料層（<code>models/db.py</code>）、服務層（<code>services/</code>）、路由層（<code>routes/</code>）、前端 ES Modules 組件（<code>static/js/</code>）互不越界。",
        "<strong>資料驅動選單與雙模式路由</strong>：左側 44 節點選單存於 SQLite 並依角色過濾；<code>/page/&lt;subpath&gt;</code> 依 <code>X-Requested-With</code> 切換 AJAX Partial 局部載入或 SSR 完整頁，並支援瀏覽器上一頁與即時搜尋高亮。",
        "<strong>人員管理 2.0 與防呆</strong>：3 級 RBAC（student／teacher／admin）加 Demo 角色切換、年級班級依學年即時推算不存冗餘欄位、CSV（UTF-8 BOM）批次匯入匯出，且禁止刪除自己或停用最後一位 admin。"
      ],
      tech: ["Flask 3", "SQLite", "Vanilla JS (ESM)", "pytest", "node:test", "Playwright"],
      metrics: [
        { v: "126 passed", k: "後端 pytest（含 3000+ 規模索引壓測）" },
        { v: "17 passed", k: "前端純函數 node:test 單元測試" },
        { v: "5 支 E2E", k: "Playwright Chromium 瀏覽器旅程" },
        { v: "44 節點", k: "資料驅動遞迴選單 + 3 大後台 CMS" }
      ],
      screenshots: [
        { src: "./HW02-school_system/docs/screenshots/02-home-student.png", caption: "系統首頁、三欄 Header 與即時 Demo 角色切換" },
        { src: "./HW02-school_system/docs/screenshots/08-admin-users.png", caption: "人員管理 2.0：多條件篩選、即時年級推算與 CSV 批次匯入" },
        { src: "./HW02-school_system/docs/screenshots/10-test-results.png", caption: "三層自動化測試實測結果（126 pytest + 17 node:test + E2E）" }
      ],
      notes: {
        duration: "~60 秒",
        pitch: "校務系統的重點是『把變動關進資料表，把職責切進四層』：選單、公告、人員全做資料驅動，前端用原生 JS 實作 AJAX Partial 路由兼顧 F5 重整，最後用 126 個後端測試跟 3000 人索引壓測當安全網。",
        keywords: ["四層分層架構", "AJAX Partial / SSR 雙模式", "RBAC 最後管理員防呆", "3000+ SQLite 索引"]
      },
      links: [
        { label: "GitHub 原始碼與完整圖說 ↗", href: "https://github.com/NaroFeng/_se/tree/main/HW02-school_system", primary: true }
      ]
    },
    {
      id: "hw3",
      badge: "HW3",
      pillar: "ai",
      pillarLabel: "④ LLM 介面與 Agent 迴圈",
      concept: "情境編譯 · 防禦性 JSON 解析 · 事件驅動衰減",
      modeTag: "🌐 線上互動模擬 + 本機",
      title: "記憶圖譜 SynapseBrain",
      position: "個人情境編譯器與本機記憶圖譜 —— 實現「圖譜建模 → Prompt 編譯 → AI 回寫 → 權重衰減」閉環。",
      highlights: [
        "<strong>記憶是編譯給模型，不是塞給模型</strong>：<code>compiler.py</code> 依權重與焦點節點（含 1-hop 鄰居釘選）編譯 Top-N 系統提示，並附上 <code>brain-update</code> 回寫協議。",
        "<strong>防禦性解析與 Best-effort 萃取</strong>：實測 8B 小模型常忽略格式，解析器同時容錯自訂 fence、無標籤 fence 與 Ollama <code>format=&quot;json&quot;</code> 裸 JSON 並正規化去重；記憶萃取跑在獨立 <code>asyncio.Task</code> 附 SSE <code>busy</code> 心跳，失敗絕不中斷回覆。",
        "<strong>事件驅動權重衰減與零建置畫布</strong>：每次加權或匯入讓其他 <code>topic</code>／<code>skill</code> 乘 <code>0.98</code>（保護 <code>persona</code>／<code>rule</code> 永不衰減）；前端內嵌 <code>force-graph</code> v1.52.0 離線繪圖，動態掃描埠號 <code>8800–8820</code> 寫入 <code>.port</code>。"
      ],
      tech: ["FastAPI", "SQLite", "force-graph v1.52", "Ollama (SSE)", "pytest"],
      metrics: [
        { v: "38 passed", k: "pytest 沙盒隔離測試（0 failed）" },
        { v: "12 條路由", k: "圖譜／編譯／匯入／SSE 串流聊天" },
        { v: "2 張表", k: "nodes / edges（FK ON DELETE CASCADE）" },
        { v: "8800–8820", k: "自動避埠掃描 + .port 真相來源" }
      ],
      screenshots: [
        { src: "./HW03-/docs/screenshots/01-overview-graph.png", caption: "2D 力導向記憶圖譜總覽（主節點／衛星自動判定與方向粒子）" },
        { src: "./HW03-/docs/screenshots/03-compile-prompt.png", caption: "編譯 Prompt：焦點節點 + 1-hop 鄰居釘選與回寫協議" },
        { src: "./HW03-/docs/screenshots/06-test-results.png", caption: "pytest 38/38 全數通過實測輸出" }
      ],
      notes: {
        duration: "~50 秒",
        pitch: "LLM 每次新對話都失憶，所以我做了記憶圖譜：把重點編譯成系統提示給外部 AI，再把回覆裡的 brain-update 寫回 SQLite。最大心得是小模型輸出不乖，必須寫防禦性解析跟獨立萃取 task。",
        keywords: ["Context Compiler", "1-hop 鄰居釘選", "防禦性 JSON 解析", "事件驅動衰減 (×0.98)"]
      },
      links: [
        { label: "互動演示 →", href: "./demos/hw3-synapse.html", primary: true },
        { label: "GitHub 原始碼 ↗", href: "https://github.com/NaroFeng/_se/tree/main/HW03-" }
      ]
    },
    {
      id: "hw4",
      badge: "HW4",
      pillar: "foundation",
      pillarLabel: "① 協定與開發基建",
      concept: "分散式版本控制 · Fork/PR/Rebase · Git Submodule",
      modeTag: "🌐 線上 GitHub Pages 教材",
      title: "Git & GitHub 協作流程視覺化指南",
      position: "結合真實雙倉庫（Upstream／Fork）PR #1 實戰紀錄與 5 頁純靜態 Inline SVG 圖解教材，並以 Git Submodule 整合管理。",
      highlights: [
        "<strong>真實雙倉庫 PR #1 閉環</strong>：將上游 <code>se-111410545/git-examples</code> Fork 至 <code>NaroFeng/git-examples</code>，刻意從 <code>upstream/main</code> 切出乾淨的 <code>feat/fork-tutorial</code>（避開個人 <code>main</code> 的 <code>myfork.md</code>）送出並合併 PR #1。",
        "<strong>5 頁純靜態 HTML + 10 張手寫 Inline SVG</strong>：零框架、零 JS 依賴，涵蓋分支流程（<code>gitBranchFlow</code>）、完整協作（<code>gitCompleteTutorial</code>）、Fork 上下游同步（<code>forkTutorial</code>）與 10 步驟實戰時間軸（<code>practiceFlow</code>）。",
        "<strong>Git Submodule 實作掛載</strong>：於主課程 repo 的 <code>.gitmodules</code> 同時鎖定上游成品（<code>515c6e2</code>）與個人 Fork 快照（<code>8869a59</code>），完整保留對照歷史。"
      ],
      tech: ["Git", "GitHub Fork / PR", "Git Submodules", "HTML5", "CSS3", "Inline SVG"],
      metrics: [
        { v: "5 頁教材", k: "純靜態 HTML5 + 10 張手寫 SVG 圖表" },
        { v: "2 組 Submodule", k: "git-examples（上游）vs. my-fork-examples（Fork）" },
        { v: "PR #1", k: "真實 Fork → Rebase → Merge 演練紀錄" }
      ],
      screenshots: [
        { src: "./HW04-github/docs/screenshots/01-index.png", caption: "GitHub Pages 教學索引首頁（4 張有效教材入口）" },
        { src: "./HW04-github/docs/screenshots/05-fork-upstream-sync.png", caption: "origin vs. upstream 上下游雙向同步 SVG 圖解" },
        { src: "./HW04-github/docs/screenshots/06-practice-flow.png", caption: "本次作業真實 Fork / PR #1 實戰流程時間軸" }
      ],
      notes: {
        duration: "~35 秒",
        pitch: "協作開發最容易搞混的是 origin 跟 upstream。這份作業我真的跑了一遍雙倉庫 Fork、從 upstream/main 開乾淨分支避開個人 commit、發 PR #1，再畫成 5 頁純 SVG 教材並用 Submodule 掛進課程 repo。",
        keywords: ["origin vs. upstream", "從 upstream/main 切分支", "fetch + rebase", "Git Submodule"]
      },
      links: [
        { label: "開啟線上教材 ↗", href: "https://se-111410545.github.io/git-examples/", primary: true },
        { label: "Fork 實作倉庫 ↗", href: "https://github.com/NaroFeng/git-examples" },
        { label: "課程目錄 ↗", href: "https://github.com/NaroFeng/_se/tree/main/HW04-github" }
      ]
    },
    {
      id: "hw5",
      badge: "HW5",
      pillar: "architecture",
      pillarLabel: "② 分層、微服務與上雲",
      concept: "Docker 微服務 · 9 狀態 FSM · HAL 自動降級 · Digital Twin",
      modeTag: "🌐 線上 FSM 模擬 + Docker",
      title: "ROS 2 跨樓層巡檢機器人",
      position: "以 Docker Compose 編排 4 容器微服務，結合 9 狀態 FSM、視覺＋觸覺雙重確認、中央大腦線上學習與 HAL 雲邊分離。",
      highlights: [
        "<strong>4 微服務 + 雲邊分離</strong>：Nginx 1.25（延遲 DNS 代理 <code>/api/</code> 與 WebSocket <code>/rosbridge</code>）、FastAPI、PostgreSQL 15 與 ROS 2 Humble；另附 <code>docker-compose.edge.yml</code> 支援車載端單容器連線中央伺服器。",
        "<strong>9 狀態 FSM 與視覺／觸覺雙重確認</strong>：<code>IDLE → APPROACHING → WAITING → ENTERING → MOVING → EXITING → INSPECTING</code>（含 <code>PAUSED</code> / <code>ERROR</code>）；按鈕重試失敗 ≤3 次退回重對準，並觸發中央大腦 EMA 調整按壓時長與信心門檻（附雙向基準收斂防漂移）。",
        "<strong>HAL 四模式與 Digital Twin</strong>：<code>hardware_hal.py</code> 支援 <code>mock / hybrid / gazebo / real</code> 且無硬體自動降級 mock（本機實測 <code>test_hal.py</code> 通過）；<code>elevator_sim_node</code> 提供偽 LiDAR 與偽相機供 Headless 7 階段閉環驗證。"
      ],
      tech: ["ROS 2 Humble", "FastAPI", "PostgreSQL 15", "Nginx", "Docker Compose", "OpenCV"],
      metrics: [
        { v: "4 微服務", k: "標準編排 + 車載 Edge 單容器模式" },
        { v: "9 狀態 FSM", k: "對應 9 種控制指令與 13 個 ROS 2 Topic" },
        { v: "7 樓 / 49 鈕", k: "PostgreSQL 種子資料 + 中央大腦自適應" },
        { v: "4 種 HAL", k: "mock / hybrid / gazebo / real 自動降級" }
      ],
      screenshots: [
        { src: "./HW05-/docs/screenshots/02-dashboard-seed-preview.png", caption: "三欄監控儀表板預覽（樓層地圖、中央大腦策略與巡檢事件日誌）" },
        { src: "./HW05-/docs/screenshots/03-dashboard-active-policy.png", caption: "FSM 運行中按鈕聯動與中央大腦「僅已學習」策略篩選" },
        { src: "./HW05-/docs/screenshots/01-dashboard-offline.png", caption: "未連線後端時之純前端離線降級畫面" }
      ],
      notes: {
        duration: "~65 秒",
        pitch: "這題把微服務跟機器人狀態機結合在一起：前端透過 Nginx 同源走 REST 跟 WebSocket；機器人用 9 狀態 FSM 搭電梯，靠視覺加觸覺雙重確認防止誤按，失敗了還會回報中央大腦調參數，且 HAL 讓我們沒實機也能先用 mock 跟 Digital Twin 驗證。",
        keywords: ["Nginx 雙通道反代", "9 狀態 FSM", "EMA 雙向基準收斂", "HAL 自動降級"]
      },
      links: [
        { label: "互動演示 →", href: "./demos/hw5-ros2-fsm.html", primary: true },
        { label: "GitHub 原始碼 ↗", href: "https://github.com/NaroFeng/_se/tree/main/HW05-" }
      ]
    },
    {
      id: "hw6",
      badge: "HW6",
      pillar: "quality",
      pillarLabel: "③ 測試金字塔與形式化驗證",
      concept: "三層測試金字塔 · 零污染沙盒隔離 · 文件即產品",
      modeTag: "🌐 線上互動模擬 + 本機",
      title: "履歷問卷蒐集系統",
      position: "以極簡 FastAPI + SQLite 系統落實 Unit／Web API／E2E 三層測試金字塔（97 案例、94% 覆蓋率）與網頁互動測試控制台。",
      highlights: [
        "<strong>三層共用同一份純函式規則</strong>：<code>app/validators.py</code> 刻意不 import FastAPI，驗證 Email、年資（嚴格 <code>int</code> 排除 <code>bool</code>、0–50）、最後一段副檔名白名單（擋下 <code>photo.jpg.exe</code>）與 UUID4 安全檔名。",
        "<strong>零污染沙盒隔離</strong>：<code>create_app(db_path, upload_dir)</code> 工廠搭配 <code>tmp_path</code> 與 <code>RESUME_DB_PATH</code>，三層測試全程不碰正式 <code>data/resume.db</code> 與 <code>uploads/</code>。",
        "<strong>互動式測試控制台（<code>/test-docs</code>）</strong>：頁面內建三層金字塔說明、43 函式對照表與即時測試執行器（<code>POST /api/run-tests</code>），並以 <code>RESUME_RUN_TESTS_ACTIVE=1</code> 回傳 <code>409</code> 防止巢狀遞迴測試。"
      ],
      tech: ["FastAPI", "sqlite3", "pytest", "httpx", "Playwright", "pytest-cov"],
      metrics: [
        { v: "97 passed", k: "67 Unit ＋ 21 Web API ＋ 9 Chromium E2E" },
        { v: "94% 覆蓋率", k: "database.py 與 validators.py 皆 100%" },
        { v: "43 測試函式", k: "全數列於 /test-docs 並由 E2E 驗證同步" },
        { v: "409 防呆", k: "防測試子行程遞迴呼叫 /api/run-tests" }
      ],
      screenshots: [
        { src: "./HW06-/docs/screenshots/03-home-submitted-cards.png", caption: "表單送出與免重整動態履歷卡片（UUID4 大頭照載入）" },
        { src: "./HW06-/docs/screenshots/05-test-docs-console.png", caption: "/test-docs 互動式測試控制台（網頁一鍵執行單元測試綠燈）" },
        { src: "./HW06-/docs/screenshots/07-pytest-results.png", caption: "三層測試 97 passed 與 94% 覆蓋率實測總覽" }
      ],
      notes: {
        duration: "~60 秒",
        pitch: "HW6 是測試金字塔的代表作：最底層 67 個純函式單測跑幾毫秒、中間 21 個 API 測 HTTP 400/422 契約跟沙盒落地、最上面 9 個 Playwright 真實開瀏覽器填表。總共 97 passed、94% 覆蓋率，而且做了一個 /test-docs 頁面讓測試文件本身也被 E2E 測過。",
        keywords: ["Testing Pyramid", "純函式隔離", "tmp_path 沙盒", "409 防遞迴"]
      },
      links: [
        { label: "互動演示 →", href: "./demos/hw6-test-pyramid.html", primary: true },
        { label: "GitHub 原始碼 ↗", href: "https://github.com/NaroFeng/_se/tree/main/HW06-" }
      ]
    },
    {
      id: "hw7",
      badge: "HW7",
      pillar: "foundation",
      pillarLabel: "① 協定與開發基建",
      concept: "AST 編譯管線 · Offset-Safe 替換 · npm CLI 封裝",
      modeTag: "📦 npm CLI + 線上模擬",
      title: "html-block-assembler",
      position: "已發佈至 npm 的建置期 HTML 區塊組裝 CLI —— 單層平鋪、直接輸出根目錄、DOM/AST 驅動與 watch 防無限迴圈。",
      highlights: [
        "<strong>初學者零門檻設計</strong>：<code>src/pages/</code> 與 <code>src/blocks/</code> 採單層平鋪，組裝後單點覆寫輸出至專案根目錄，絕不刪除既有檔案也不必改動 <code>css/</code>、<code>images/</code> 相對路徑。",
        "<strong>DOM/AST + 字元掃描雙軌引擎</strong>：以 <code>node-html-parser</code> 展開 <code>&lt;block&gt;</code>、<code>&lt;slot&gt;</code> 與 <code>{{key | 預設值}}</code>，搭配不可變原始碼前向位移替換與 <code>scanBlockSyntax</code> 精準攔截自閉合 <code>&lt;block /&gt;</code>、未閉合與循環引用。",
        "<strong>跨平台 CLI 與 Watch 防護</strong>：僅 3 個執行期依賴（<code>node-html-parser</code>、<code>chokidar</code>、<code>picocolors</code>），<code>watch</code> 排除輸出目錄防無限重編並設 80ms 防抖；全目錄鎖定 LF 保護 shebang。"
      ],
      tech: ["Node.js 18+ ESM", "node-html-parser", "chokidar", "picocolors", "node:test"],
      metrics: [
        { v: "24 passed", k: "node --test 自動化單元與整合測試" },
        { v: "npm 已上線", k: "html-block-assembler v1.0.0（MIT）" },
        { v: "3 個指令", k: "init / build / watch（含 ESM API 匯出）" },
        { v: "3 項依賴", k: "參數解析與測試皆採 Node 內建模組" }
      ],
      screenshots: [],
      notes: {
        duration: "~40 秒",
        pitch: "寫靜態網頁不想為了共用 Navbar 就裝 React，所以我自己寫了一個組裝 CLI 並發上 npm。重點是不靠 Regex 硬拆 HTML，改用 AST 加字元掃描器抓未閉合與循環引用，watch 模式也特別過濾輸出目錄防止無限迴圈。",
        keywords: ["AST vs. Regex", "Offset-Safe 替換", "Watch 防無限迴圈", "npm bin / exports"]
      },
      links: [
        { label: "互動演示 →", href: "./demos/hw7-assembler.html", primary: true },
        { label: "npm 套件頁 ↗", href: "https://www.npmjs.com/package/html-block-assembler" },
        { label: "GitHub 原始碼 ↗", href: "https://github.com/NaroFeng/_se/tree/main/HW07-" }
      ]
    },
    {
      id: "hw8",
      badge: "HW8",
      pillar: "ai",
      pillarLabel: "④ LLM 介面與 Agent 迴圈",
      concept: "無狀態協定 · Function Calling · Agent 迴圈 · 離線 PWA",
      modeTag: "🌐 線上可讀離線 PWA",
      title: "從 LLM API 到 Agent：系統介面與迴圈設計",
      position: "零框架純靜態離線 PWA 互動技術書 —— 以 3 檔虛擬 Python 專案貫穿 7 章與附錄，嵌入式步進除錯器直視 69 份 OpenAI Wire JSON。",
      highlights: [
        "<strong>引擎層與資料層徹底分離</strong>：純 Vanilla ES Modules，6 支引擎模組驅動 8 篇獨立章節資料，內建 <strong>7 組除錯器、11 個情境、69 步真實結構 OpenAI Wire JSON</strong>，支援「重點解讀／原始 JSON」全書同步切換與就地欄位中文註解。",
        "<strong>7 章完整拆解系統邊界</strong>：無狀態 Token 平方成長 → Structured Outputs → Function Calling（<code>tool_call_id</code> 因果配對）→ <code>while</code> Agent 迴圈 → Context Window 與檢索 → 錯誤恢復、死迴圈熔斷與路徑沙盒 → Workflow vs. Agent 選型。",
        "<strong>附錄 79 行 <code>mini_agent.py</code> 與真正離線 PWA</strong>：純 <code>requests</code> 最小可執行 Agent 可一鍵複製；<code>sw.js</code> v6 採 Network-First 預快取 22 項資產，並手刻純離線 ISO/IEC 18004 SVG QR Code 供手機掃碼安裝。"
      ],
      tech: ["Vanilla JS (ESM)", "PWA / Service Worker", "OpenAI Wire JSON", "Function Calling", "Offline QR SVG"],
      metrics: [
        { v: "7 章 + 附錄", k: "8 篇完稿 + 79 行零框架 mini_agent.py" },
        { v: "69 步封包", k: "7 組嵌入式步進除錯器 / 11 個情境" },
        { v: "22 項資產", k: "SW v6 Network-First 100% 離線快取" },
        { v: "0 外部請求", k: "純瀏覽器端 SVG QR Code 與語法高亮" }
      ],
      screenshots: [
        { src: "./HW08-/docs/screenshots/01-home-ch1-desktop.png", caption: "紙感閱讀介面、中文 #標籤、章節大綱與手機安裝浮動鈕" },
        { src: "./HW08-/docs/screenshots/04-ch1-debugger-explain.png", caption: "Ch 1 步進除錯器：Python Host 高亮行與 Token 重傳計費追蹤" },
        { src: "./HW08-/docs/screenshots/05-ch4-debugger-wire-json.png", caption: "Ch 4 切換「原始 OpenAI JSON」並點擊展開中文欄位註解" }
      ],
      notes: {
        duration: "~65 秒",
        pitch: "HW8 是我把自己學 LLM Agent 踩過的坑寫成一本離線 PWA 互動書。每章都有嵌入式步進除錯器，可以一鍵切到原始 OpenAI Wire JSON 看 tool_call_id 跟 Token 怎麼暴增，附錄還給了 79 行純 requests 的最小 Agent。",
        keywords: ["無狀態 messages[]", "tool_call_id 配對", "MAX_STEPS 熔斷 & 沙盒", "Network-First PWA"]
      },
      links: [
        { label: "閱讀互動技術書 ↗", href: "./HW08-/index.html", primary: true },
        { label: "GitHub 原始碼 ↗", href: "https://github.com/NaroFeng/_se/tree/main/HW08-" }
      ]
    },
    {
      id: "hw9",
      badge: "HW9",
      pillar: "quality",
      pillarLabel: "③ 測試金字塔與形式化驗證",
      concept: "Curry–Howard 對應 · 型別檢查核心 · 公理透明稽核",
      modeTag: "🎬 研究筆記 + 1080p 實錄",
      title: "Lean 4 與 mini-lean-lib 形式化證明",
      position: "從測試走向數學級保證 —— 研讀不依賴 Mathlib 的 mini-lean-lib（約 1,200 定理）並以 Lean 4 實作演示 Infoview 與公理稽核。",
      highlights: [
        "<strong>釐清裁判與教材分工</strong>：Lean 4 官方核心是嚴格的邏輯裁判，而 <code>mini-lean-lib</code> 是以原生 Lean 4 從零撰寫的精簡數學庫，模組呈無環有向圖（DAG）嚴禁循環論證。",
        "<strong>Curry–Howard 對應與雙模式語法</strong>：數學命題即 <code>Type</code>、證明即 <code>Term</code>；筆記實際拆解 Tactics Mode（<code>by have / exact</code> 消滅 <code>⊢ C</code> 至 <code>No goals</code>）與 Term Mode（<code>hBDC (hAB hA) hD</code> 函式組裝）。",
        "<strong>「證明完畢」三大鐵律</strong>：① <code>lake build</code> 型別檢查通過且目標歸零；② 公理透明（全庫僅 4 條明確公理）；③ 以 <code>#print axioms</code> 與 CI <code>AxiomAudit.lean</code> 徹底杜絕 <code>sorryAx</code>。"
      ],
      tech: ["Lean 4", "mini-lean-lib", "Curry–Howard", "Infoview", "Axiom Audit"],
      metrics: [
        { v: "約 1,200 定理", k: "mini-lean-lib 原生 Lean 4 涵蓋規模" },
        { v: "4 條公理", k: "em / Real / 有序域 / Dedekind 完備性" },
        { v: "0 sorryAx", k: "以 #print axioms 驗證無作弊依賴" },
        { v: "25s 實錄", k: "1080p 60fps 線上環境 Infoview 演示" }
      ],
      screenshots: [],
      video: {
        src: "./HW09-minilean_learn/Lean演示.mp4",
        caption: "Lean 4 線上環境實錄：游標移動觀察 Infoview（⊢ C → No goals）與 #print axioms 公理檢查"
      },
      notes: {
        duration: "~45 秒",
        pitch: "測試只能證明『沒測出錯』，那軟體工程怎麼做到數學級別的 100% 保證？HW9 我研究了 Lean 4 跟 mini-lean-lib：在型別論裡命題就是型別、證明就是程式，只要核心檢查歸零而且 #print axioms 沒有 sorryAx，就算 AI 寫的證明也能完全信任。",
        keywords: ["Curry–Howard 對應", "Tactics vs. Term Mode", "No goals", "#print axioms / sorryAx"]
      },
      links: [
        { label: "線上互動範例 (Lean Live) ↗", href: "https://live.lean-lang.org/#codez=C4Cwpg9gTmC2AEBjEBDAlgOwPpgB4tgAcAbMeACgEF4AheAYXgBF4AueABSgkIEoAoeEIohKddtUBJhLQHCRNJo3Z1pLafVnDyotvEqah2luya9dSgLzwARgE9B8VADcyIcbTZXRdUQ7wpEYEcFRjdHJiA", primary: true },
        { label: "學習筆記與影片 ↗", href: "https://github.com/NaroFeng/_se/tree/main/HW09-minilean_learn" }
      ]
    },
    {
      id: "pos",
      badge: "PROJECT · v1.2.0",
      pillar: "architecture",
      pillarLabel: "② 分層、微服務與上雲",
      concept: "雙軌架構抽象 · 憑證安全 · 權限隔離與冪等遷移",
      modeTag: "🌐 已上雲 Live Demo",
      title: "Cloudflare POS ＆ Online Ordering System",
      position: "全端上雲的雙軌架構 POS 點餐系統 —— 同一份 src/ 不改一行，同時支援本機 Node.js 與雲端 Cloudflare Workers + D1。",
      highlights: [
        "<strong>FileStorage 抽象雙軌架構</strong>：<code>workerd</code> 沒有本機檔案系統，透過 <code>LocalDiskStorage</code>（寫磁碟）與 <code>D1BlobStorage</code>（寫 D1 base64 TEXT）實作同一組 <code>put / get / delete</code> 介面，<code>src/</code> 零分支。",
        "<strong>憑證安全與登入索引加速</strong>：密碼與 PIN 全數以 <code>bcryptjs</code> 雜湊（絕不降級明文比對），並以 SHA-256 <code>pin_lookup</code> 加速候選員工查詢、驗證權威仍歸 bcrypt。",
        "<strong>環境權限隔離與冪等遷移</strong>：<code>admin-guard</code> 依 hostname 判定線上封鎖高風險寫入；4 級 RBAC 採資料表唯一真相來源前後端雙驗；自建 <code>scripts/migrate.mjs</code> 以 <code>schema_migrations</code> 確保 5 支 D1 遷移冪等。"
      ],
      tech: ["Hono (Workers)", "Cloudflare D1", "React", "Node.js", "bcryptjs", "JWT (jose)"],
      metrics: [
        { v: "已上雲 Live", k: "Cloudflare Workers + D1 公開線上點餐" },
        { v: "4 級 RBAC", k: "Boss／Manager／Supervisor／Staff 動態權限" },
        { v: "5 支遷移檔", k: "schema_migrations 冪等遷移記錄" },
        { v: "6 路由模組", k: "auth / admin / products / orders / uploads / public" }
      ],
      screenshots: [
        { src: "./assets/screenshots/pos/01-login.png", caption: "POS 登入頁面（PIN 快速登入與帳密雙模式）" },
        { src: "./assets/screenshots/pos/02-admin.png", caption: "後台管理頁（/admin · 線上自動封鎖遠端高風險寫入並降級為 Store Manager）" },
        { src: "./assets/screenshots/pos/03-order.png", caption: "顧客免登入線上點餐頁（/order · 內用／外帶與 16 項商品圖）" }
      ],
      notes: {
        duration: "~60 秒",
        pitch: "最後是真正上雲的 POS 系統。上 Cloudflare Workers 才發現執行環境沒有硬碟，所以我抽了一層 FileStorage 介面：本機寫磁碟、雲端轉存 D1 base64，同一份 src/ 不用改一行；同時做了 bcrypt 安全驗證、環境權限隔離跟冪等遷移。",
        keywords: ["FileStorage 抽象層", "workerd 無檔案系統", "bcrypt + pin_lookup", "冪等 Migration"]
      },
      links: [
        { label: "▶ Live Demo · POS 系統 ↗", href: "https://pos-api.s111410545.workers.dev/pos", primary: true },
        { label: "GitHub 原始碼 ↗", href: "https://github.com/se-111410545/cloudflare_web" }
      ]
    }
  ];

  /* 掛載給 app.js 與 deck-mode.js 共用（傳統 IIFE，確保 file:// 與 GitHub Pages 皆可運作） */
  window.SE_SHOWCASE_DATA = {
    PROJECTS: PROJECTS
  };
})();
