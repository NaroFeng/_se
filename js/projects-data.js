/* ============================================================
   專案展示資料（單一事實來源，內容皆對照各專案 README）
   順序即 Modal 頁碼順序：hw1(1) hw2(2) hw3(3) hw4(4) hw5(5) hw6(6) hw7(7) hw8(8) pos(9)
   僅負責資料本身，不含任何互動邏輯。
   ============================================================ */
(function () {
  "use strict";

  /* ==========================================================
     專案資料（單一事實來源，內容皆對照各專案 README）
     順序即 Modal 頁碼順序：hw1(1) hw2(2) hw3(3) hw4(4) hw5(5) hw6(6) hw7(7) hw8(8) pos(9)
     ========================================================== */
  var PROJECTS = [
    {
      id: "hw1",
      badge: "HW1",
      title: "寫一個 curl",
      position: "跨語言手刻 HTTP GET Request，證明協定與語言無關。",
      highlights: [
        "<strong>三個版本同一個 GET request</strong>：<code>fetch.sh</code>（Bash，底層是別人寫好的 C 執行檔）、<code>fetch_raw.py</code>（Python，自己開 TCP / TLS / 組 HTTP）、<code>fetch_raw.ps1</code>（PowerShell .NET，換 <code>TcpClient</code> + <code>SslStream</code>）。",
        "<strong>核心論點</strong>：v2 與 v3 的邏輯完全一樣 —— 證明 HTTP 協定本身跟語言無關，換語言只是換實作方式。",
        "<strong>網頁版內容</strong>：HTTP request / response 拆解（method / path / headers 彩色高亮）、<code>curl -v</code> 真實抓封包的動畫演示、三版本從黑盒子到白盒子的設計理念、OSI / TCP / TLS 分層示意圖。",
        "<strong>參考資料</strong>：RFC 7230 / 7231（HTTP/1.1）、RFC 8446（TLS 1.3）與 Python 官方 socket 文件。"
      ],
      tech: ["Bash", "Python Socket", "PowerShell .NET", "TCP", "TLS"],
      metrics: [
        { v: "33 項", k: "自動化測試總數" },
        { v: "10 / 9 / 14", k: "Shell ／ Python unittest ／ PowerShell 三層測試" },
        { v: "3 種", k: "同一 GET request 的實作語言" }
      ],
      links: [
        { label: "互動展示網頁版 ↗", href: "./HW01-curl/index.html", primary: true },
        { label: "GitHub 原始碼 ↗", href: "https://github.com/NaroFeng/_se/tree/main/HW01-curl" }
      ]
    },
    {
      id: "hw2",
      badge: "HW2",
      title: "金門大學校務系統",
      position: "標準四層架構與完整自動化測試驗證的校務管理系統。",
      highlights: [
        "<strong>四層分離</strong>：資料層（<code>models/db.py</code>）、服務層（<code>services/</code>）、路由層（<code>routes/</code>）、前端組件（<code>static/js/components/</code>）互不越界。",
        "<strong>資料驅動左側選單</strong>：<code>Sidebar.renderNodes()</code> 純遞迴渲染、不寫死 HTML；server 端另有 Jinja fallback，client-side JS 再接管互動。",
        "<strong>即時搜尋與狀態記憶</strong>：<code>filterTree</code> 純函式過濾、<code>highlight</code> 以 <code>&lt;mark&gt;</code> 高亮，展開集合與隱藏狀態存 <code>localStorage</code>。",
        "<strong>AJAX partial 路由</strong>：<code>/page/&lt;subpath&gt;</code> 依 <code>X-Requested-With</code> 判斷回 partial 或完整頁，並支援 <code>popstate</code> 瀏覽器上一頁／下一頁。",
        "<strong>權限模型與防呆</strong>：student / teacher / admin 三級；不可降級或停用最後一個啟用中的 admin、不可刪除自己。",
        "<strong>CSV 批次匯入</strong>：支援中文別名、UTF-8 BOM（Excel 直接開）、multipart／<code>text/csv</code>／JSON 三種上傳格式，並提供列級錯誤報告；匯出不包含密碼。",
        "<strong>效能</strong>：6 個索引覆蓋 username / email / role / status / department / year_enrolled，grade 欄位不落庫而是以入學年即時計算。"
      ],
      tech: ["Flask 3", "SQLite", "Vanilla JS", "pytest", "Playwright", "node:test"],
      metrics: [
        { v: "106 項", k: "後端 pytest 測試" },
        { v: "17 項", k: "前端 node:test 單元測試" },
        { v: "5 支", k: "Playwright 瀏覽器 E2E 旅程" },
        { v: "3000+ 筆", k: "資料規模驗證（分頁 < 3ms、篩選 < 2ms）" }
      ],
      links: [
        { label: "GitHub 原始碼 ↗", href: "https://github.com/NaroFeng/_se/tree/main/HW02-school_system", primary: true }
      ]
    },
    {
      id: "hw3",
      badge: "HW3",
      title: "記憶圖譜 SynapseBrain",
      position: "結合本地 LLM 的「個人脈絡編譯器」與動態記憶圖譜。",
      highlights: [
        "<strong>三段閉環</strong>：① 圖譜 —— 把「我在學 Docker」「我偏好 Python」「這是公司硬性規則」拆成帶權重的節點與有語意的邊，存在本機 SQLite；② 編譯 —— 權重最高的 N 個節點編譯成可直接貼給外部 AI 的系統提示；③ 回寫 —— 解析 AI 回覆中的 <code>brain-update</code> JSON 寫回圖譜。",
        "<strong>記憶不是塞給模型，而是編譯給模型</strong>：提示詞有優先順序、長度上限與約束條款，並在最後附上 Ingestion Protocol，要求模型回覆末尾附一段 fenced block。",
        "<strong>防禦性解析</strong>：真實 8B 模型不會照格式產出，解析器同時應對「自訂標籤、裸 JSON、帶前置廢話、無關 code fence」四種形狀；候選必須能 parse 成帶 list 型別欄位的物件，並以正規化 JSON 去重避免重複寫入。",
        "<strong>事件驅動權重衰減</strong>：每次節點被加權時，其他 <code>topic</code> / <code>skill</code> 節點權重 × 0.98（下限 0.1）；<code>persona</code> 與 <code>rule</code> 永不衰減，因為核心人設與硬約束不該因最近沒提到就淡出。",
        "<strong>記憶萃取 best-effort</strong>：跑在自己的 task、有自己的 timeout 與 token 上限，失敗或逾時只寫進 <code>memory.error</code>，絕不中斷串流或丟掉使用者已收到的回覆。",
        "<strong>動態埠與單一真相來源</strong>：伺服器從 8800 往後掃到 8820 取第一個空閒 port，實際綁到的埠寫入 <code>.port</code> 檔，腳本與 CI 不必靠猜。",
        "<strong>零建置前端</strong>：原生 ES modules + 力導向圖函式庫本地內嵌（CDN 僅備援），離線環境也能開圖。"
      ],
      tech: ["FastAPI", "SQLite", "Vis-Network", "Ollama", "SSE", "pytest"],
      metrics: [
        { v: "38 個", k: "測試函式（tmp_path 沙盒隔離）" },
        { v: "11 個", k: "API 端點（圖譜／編譯／匯入／聊天）" },
        { v: "2 張", k: "資料表：nodes / edges（外鍵串聯刪除）" },
        { v: "8800–8820", k: "動態埠掃描範圍" }
      ],
      links: [
        { label: "互動演示 →", href: "./demos/hw3-synapse.html", primary: true },
        { label: "GitHub 原始碼 ↗", href: "https://github.com/NaroFeng/_se/tree/main/HW03-" }
      ]
    },
    {
      id: "hw4",
      badge: "HW04 · Git",
      title: "Git & GitHub 協作流程視覺化指南",
      position: "將分散式版本控制、Fork／PR 與分支策略轉化為 5 頁互動式圖解教材，協助初學者快速建立協作心智模型。",
      highlights: [
        "<strong>Fork 與 Upstream 同步流程</strong>（<code>forkTutorial</code>）：從 fork 自己的倉庫到定期把 upstream 的更新拉回來，逐步圖解「自己的倉庫」與「上游倉庫」兩條線如何保持同步。",
        "<strong>分支合併與衝突處理視覺化</strong>（<code>gitBranchFlow</code>）：把分支、分岔、合併與衝突標記畫成可點擊的流程圖，衝突時清楚指出「誰動了哪一段」以及解法順序。",
        "<strong>完整指令對照教學</strong>（<code>gitCompleteTutorial</code>）：每一個概念旁邊直接附上對應的 <code>git</code> 指令與用途說明，指令與心智模型一一對位，不再死背。",
        "<strong>實戰演練路徑</strong>（<code>practiceFlow</code>）：把概念串成一條可跟著走的實戰路線 —— 建立分支、提交、同步上游、開 Pull Request，全程標示每一步預期看到的結果。",
        "<strong>Git Submodule 整合管理</strong>：用 Submodule 把共用函式庫掛進多個專案，說明 <code>.gitmodules</code> 的宣告方式、初始化步驟，以及提交子模組版本變更的正確做法。"
      ],
      tech: ["HTML5", "CSS3", "JavaScript", "Git", "GitHub Flow", "Git Submodules"],
      metrics: [
        { v: "5 頁", k: "互動式教學網頁（fork／分支／指令／實戰／Submodule）" },
        { v: "2 組", k: "Submodule 實作倉庫：git-examples / my-fork-examples" }
      ],
      links: [
        { label: "開啟教學網頁 →", href: "https://se-111410545.github.io/git-examples/", primary: true },
        { label: "Fork 實作倉庫 ↗", href: "https://github.com/NaroFeng/git-examples" },
        { label: "課程目錄 ↗", href: "https://github.com/NaroFeng/_se/tree/main/HW04-github" }
      ]
    },
    {
      id: "hw5",
      badge: "HW5",
      title: "ROS 2 跨樓層巡檢機器人",
      position: "4 微服務協作與 Digital Twin 仿真的自主跨樓層巡檢系統。",
      highlights: [
        "<strong>4 個微服務</strong>：<code>web-frontend</code>（Nginx 代理 <code>/api/*</code> 與 <code>/rosbridge</code>）、<code>web-backend</code>（FastAPI 業務邏輯與記憶體快取）、<code>ros2-bridge</code>（rosbridge + 巡檢 FSM）、<code>db</code>（PostgreSQL 15），以 Docker Compose 編排。",
        "<strong>Web ↔ ROS 雙通道</strong>：WebSocket（rosbridge 9090）走即時狀態與影像串流，REST（8080）走控制指令，兩條通道都經 Nginx 代理，前端只對同一網域發送請求。",
        "<strong>跨樓層狀態機</strong>：IDLE → APPROACHING_ELEVATOR → WAITING_ELEVATOR → ENTERING_ELEVATOR → MOVING_FLOOR → EXITING_ELEVATOR → INSPECTING，每次轉移都寫入巡檢日誌。",
        "<strong>按鈕視覺＋觸覺雙重確認</strong>：以 Template Matching 比對相似度、門檻預設 0.75，之後再由力感測器／行程開關回報是否確實觸發；兩者不一致即中止並記錄警告，避免「自信地按錯樓層」。",
        "<strong>Digital Twin</strong>：Gazebo 數位孿生環境，偽 LiDAR 讓門開關「真的被感知到」（門關 1.0m → 門開 3.5m）、偽相機讓被叫的樓層按鈕點亮；7 階段 headless 閉環驗證不需 GUI。",
        "<strong>中央大腦閉環</strong>：機器人回報失敗次數後，中央大腦自動調高按壓時長、放寬視覺門檻；並驗證 2500ms 經 8 次成功後收斂回 1420ms，防止單向漂移。",
        "<strong>硬體抽象層 HAL</strong>：<code>mock / hybrid / gazebo / real</code> 四種模式，硬體不可用時自動降級為 mock —— 知識共享與硬體都是增強，不該成為單點故障。"
      ],
      tech: ["ROS 2 Humble", "FastAPI", "PostgreSQL", "Docker Compose", "Nginx", "OpenCV"],
      metrics: [
        { v: "4 個", k: "微服務容器（全部 healthy）" },
        { v: "29 / 29", k: "1F→3F→5F 跨樓層巡檢事件寫入成功" },
        { v: "7 / 49", k: "樓層數 ／ 按鈕特徵種子資料" },
        { v: "4 種", k: "HAL 硬體模式（可自動降級）" }
      ],
      links: [
        { label: "互動演示 →", href: "./demos/hw5-ros2-fsm.html", primary: true },
        { label: "GitHub 原始碼 ↗", href: "https://github.com/NaroFeng/_se/tree/main/HW05-" }
      ]
    },
    {
      id: "hw6",
      badge: "HW6",
      title: "履歷問卷蒐集系統",
      position: "標準三層測試金字塔與網頁互動測試控制台實踐。",
      highlights: [
        "<strong>測試金字塔三層</strong>：Unit（純函式）／ Web API（httpx TestClient）／ E2E（Playwright 瀏覽器旅程），三層共用同一份 <code>validators.py</code> 業務規則，規則只有一份。",
        "<strong>驗證邏輯刻意不 import FastAPI</strong>：只用標準函式庫，因此能乾淨地做單元測試；Email 必須剛好一個 <code>@</code>、年資嚴格為 <code>int</code>（排除 <code>bool</code>）且介於 0–50。",
        "<strong>副檔名白名單</strong>：以<strong>最後一個</strong>副檔名比對 <code>.jpg/.jpeg/.png/.webp</code>，因此 <code>photo.jpg.exe</code> 這種雙副檔名繞過手法會被擋下。",
        "<strong>網頁互動測試控制台</strong>：<code>/test-docs</code> 頁面提供指令卡片與「一鍵在瀏覽器執行測試」，並支援有頭慢動作模式，讓桌面真的彈出 Chromium 視窗觀看自動填表。",
        "<strong>零污染測試隔離</strong>：<code>tmp_path</code> 沙盒資料庫與上傳目錄、匯入順序先設環境變數再 <code>import</code> 模組、網頁執行器的子行程再包一層臨時目錄 —— 測試絕不寫入正式資料。",
        "<strong>防呆：避免測試再觸發測試</strong>：子行程一律帶 <code>RESUME_RUN_TESTS_ACTIVE=1</code> 標記，端點偵測到即回 409，前端顯示紅燈而不是假裝成功。",
        "<strong>奧卡姆剃刀取捨</strong>：單表 CRUD 用原生 <code>sqlite3</code> 而非 ORM、前端不打包（沒有建置步驟就不會有建置壞掉的一天）、檔名以 UUID4 取代原始檔名主體。"
      ],
      tech: ["FastAPI", "sqlite3", "Tailwind CDN", "pytest", "httpx", "Playwright"],
      metrics: [
        { v: "43 個", k: "測試函式" },
        { v: "97 個", k: "測試案例" },
        { v: "3 層", k: "Unit ／ Web API ／ E2E" },
        { v: "1 張", k: "資料表 submissions" }
      ],
      links: [
        { label: "互動演示 →", href: "./demos/hw6-test-pyramid.html", primary: true },
        { label: "GitHub 原始碼 ↗", href: "https://github.com/NaroFeng/_se/tree/main/HW06-" }
      ]
    },
    {
      id: "hw7",
      badge: "HW7",
      title: "html-block-assembler",
      position: "已正式發佈至 npm 的初學者向建置期 HTML 區塊組裝 CLI。",
      highlights: [
        "<strong>解決什麼問題</strong>：把重複的 HTML（導覽列、頁尾、卡片…）拆成獨立區塊檔，在<strong>建置期</strong>自動組裝成完整網頁 —— 不需框架、不需理解複雜相對路徑、不需處理子目錄。",
        "<strong>輸出直接落在專案根目錄</strong>：所以 <code>src=\"images/pic.jpg\"</code> 組裝後不需要改路徑；且永遠只做同名單點覆寫，絕不清空輸出目錄。",
        "<strong>三種組裝語法</strong>：屬性參數插值 <code>{{title}}</code> 與預設值 <code>{{title | 首頁}}</code>、<code>&lt;slot&gt;</code> 內容插槽、區塊之間的巢狀引用。",
        "<strong>嚴格語法規範</strong>：<code>&lt;block /&gt;</code> 自閉合與未閉合一律視為語法錯誤，因為 HTML5 會把它當成開啟標籤、導致後續整頁被吞掉；工具只取代掉那個不合法標籤本身，後面的內容完整保留。",
        "<strong>循環引用防護</strong>：偵測到 A → B → A 即印出呼叫鏈並中止該區塊的展開，不會卡死；找不到區塊則留下醒目錯誤提示框，整個建置不中斷。",
        "<strong>Watch 模式的關鍵細節</strong>：只監聽 <code>src/</code> 底下的 <code>.html</code>，絕不監聽根目錄的 <code>.html</code>，否則編譯產出的 <code>index.html</code> 會再次觸發 watch 形成無限迴圈。",
        "<strong>DOM 與語法檢查的分工</strong>：區塊展開 100% 由 DOM/AST 驅動、不使用 Regex 解析標籤；不合法寫法另外走原始碼層級的字元掃描器專門抓出。"
      ],
      tech: ["Node.js 18+", "node-html-parser", "chokidar", "picocolors", "util.parseArgs", "npm CLI"],
      metrics: [
        { v: "npm 已上線", k: "套件名 html-block-assembler" },
        { v: "3 個", k: "CLI 指令：init / build / watch" },
        { v: "v18.3.0+", k: "Node.js 最低需求（util.parseArgs）" },
        { v: "node --test", k: "內建測試框架，零額外測試依賴" }
      ],
      links: [
        { label: "互動演示 →", href: "./demos/hw7-assembler.html", primary: true },
        { label: "npm 套件頁 ↗", href: "https://www.npmjs.com/package/html-block-assembler" },
        { label: "GitHub 原始碼 ↗", href: "https://github.com/NaroFeng/_se/tree/main/HW07-" }
      ]
    },
    {
      id: "hw8",
      badge: "HW08 · PWA",
      title: "從 LLM API 到 Agent：系統介面與迴圈設計",
      position: "純靜態離線 PWA 技術書 —— 用極簡 Python 專案貫穿全書，拆解無狀態協定、Function Calling、Agent 迴圈與安全邊界。",
      highlights: [
        "<strong>純 Vanilla 技術棧</strong>：HTML5 / CSS3 / ES Module，零框架、零建置步驟、零依賴安裝，所有頁面皆可離線開啟並以 Service Worker 快取。",
        "<strong>75% 敘事正文 ＋ 25% 嵌入式除錯器</strong>：正文負責建立心智模型，剩下的篇幅交給可直接操作、可重播的步進除錯器，讀完就能在真實請求上驗證同一件事。",
        "<strong>雙視圖 I/O 檢視器</strong>：同一份輸入／輸出同時提供「重點解讀」與「原始 OpenAI JSON」兩種視圖，每個欄位都可點擊展開中文說明，兼顧新手可讀性與原始碼保真度。",
        "<strong>7 大章節涵蓋完整鏈路</strong>：無狀態計費、Structured Outputs、<code>tool_call_id</code> 因果配對、while 迴圈熔斷、Context Rot、路徑沙盒與架構選型，逐章回答「為什麼會這樣寫」。",
        "<strong>附錄：55 行最小可執行 Agent</strong>：只用純 <code>requests</code> 實作的最小 Agent，直接對應正文中的每一步，方便讀者自己改一行再跑一次。"
      ],
      tech: ["Vanilla JS (ES Module)", "PWA / Service Worker", "HTML5 / CSS3", "OpenAI API", "Function Calling", "Agent Loop"],
      metrics: [
        { v: "7 章 + 附錄", k: "完整章節架構" },
        { v: "55 行", k: "零框架最小可執行 Agent" },
        { v: "雙視圖", k: "I/O 除錯器（重點解讀 ／ 原始 JSON）" },
        { v: "100%", k: "離線 PWA（Service Worker 快取）" }
      ],
      links: [
        { label: "閱讀技術書 →", href: "./HW08-/index.html", primary: true },
        { label: "GitHub 原始碼 ↗", href: "https://github.com/NaroFeng/_se/tree/main/HW08-" }
      ]
    },
    {
      id: "pos",
      badge: "PROJECT · v1.2.0",
      title: "Cloudflare POS ＆ Online Ordering System",
      position: "全端上雲的雙軌架構 POS 點餐系統 —— 同一份 src/ 支援本機與雲端兩種執行環境。",
      highlights: [
        "<strong>雙軌架構</strong>：本機以 Node.js + <code>node:sqlite</code> 直開 wrangler 的 SQLite，檔案寫入 <code>uploads/</code> 磁碟；雲端以 <code>workerd</code> 執行，檔案改存 D1 <code>uploads</code> 表（base64 TEXT），前端由 Workers Static Assets 提供並支援 SPA fallback。",
        "<strong>FileStorage 抽象層</strong>：<code>LocalDiskStorage</code> 與 <code>D1BlobStorage</code> 實作同一組 <code>put / get / delete</code> 介面，<code>createStorage(env)</code> 依環境自動解析。",
        "<strong>為什麼不用 R2</strong>：實測確認 workerd 沒有檔案系統，<code>node:fs</code> 寫檔會拋 <code>not implemented</code>；D1 若存 BLOB 會在序列化成回應時失真，故改存 base64 字串完整往返。",
        "<strong>憑證安全</strong>：密碼與 PIN 一律以 bcrypt（bcryptjs，Worker 相容）雜湊；<code>verifySecret()</code> 遇到非 bcrypt 格式一律視為無效，絕不進行明文比對，舊種子資料的明文 PIN 自動失效。",
        "<strong>登入加速</strong>：bcrypt 隨機鹽無法用 <code>WHERE pin_code = ?</code> 查找，故另存 SHA-256 的 <code>pin_lookup</code> 供索引定位候選員工，驗證權威仍是 bcrypt。",
        "<strong>權限環境隔離</strong>：<code>admin-guard</code> 依 hostname 判定本機／線上；線上未設 <code>ALLOW_REMOTE_ADMIN</code> 時封鎖高風險寫入，並把 Boss 一併降級為 Store Manager 後重新判權限。",
        "<strong>工程化遷移</strong>：自建 <code>scripts/migrate.mjs</code> 以 <code>__dirname</code> 推導專案根目錄，並在 D1 建立 <code>schema_migrations</code> 記錄已套用檔案，確保遷移冪等。",
        "<strong>動態權限 UI</strong>：權限唯一真實來源為 <code>permissions</code> 與 <code>role_permissions</code> 兩張表，前端 <code>usePermissions()</code> 取得自身權限清單後才渲染按鈕，後端 <code>checkPermission()</code> 再驗一次防繞過。"
      ],
      tech: ["Hono (Workers)", "Cloudflare D1", "React", "Node.js", "node:sqlite", "bcryptjs", "JWT (jose)"],
      metrics: [
        { v: "4 級", k: "角色權限階級：Boss／Manager／Supervisor／Staff" },
        { v: "5 個", k: "D1 遷移檔（schema_migrations 冪等記錄）" },
        { v: "6 個", k: "後端路由模組：auth／admin／products／orders／uploads／public" },
        { v: "16 項", k: "商品圖片自動補齊（Unsplash → D1／磁碟）" }
      ],
      links: [
        { label: "▶ Live Demo · 線上點餐", href: "https://pos-api.s111410545.workers.dev/order", primary: true },
        { label: "GitHub 原始碼 ↗", href: "https://github.com/se-111410545/cloudflare_web" }
      ]
    }
  ];

  /* 掛載給 app.js 使用（傳統 IIFE，確保 file:// 與 GitHub Pages 皆可直接運作） */
  window.SE_SHOWCASE_DATA = { PROJECTS: PROJECTS };
})();
