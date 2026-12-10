# HW6 — 履歷問卷蒐集系統 (Resume Survey System)

> 現代軟體工程 · HW6 · 以 **FastAPI + 原生 SQLite3 + 原生前端** 打造的極簡履歷問卷蒐集系統，並以 **Unit / Web API / E2E 三層自動化測試（43 個測試函式、97 個案例、94% 語句覆蓋率）** 與 **網頁互動式測試控制台** 完整護航。

> **開源與展示說明**：本專案為包含 **Python FastAPI 後端 API**、**本機 SQLite 資料庫 (`data/resume.db`)**、**`multipart/form-data` 檔案上傳 (`uploads/`)** 與 **伺服器端 `pytest` 子行程執行器 (`POST /api/run-tests`)** 的全端應用程式，非純靜態網站（因此不直接部署於僅支援靜態檔案的託管服務）。本文件完整呈現實機操作畫面、系統串接架構、驗證規則與三層自動化測試實測報告，並保留原始本機開源啟動方式。

🔙 [回首頁](../)

---

## 目錄

- [學習目標與專案規模](#學習目標與專案規模)
- [技術棧](#技術棧)
- [系統架構與前後端串接邏輯](#系統架構與前後端串接邏輯)
- [功能畫面展示與講解導覽](#功能畫面展示與講解導覽)
- [自動化測試項目與實測結果](#自動化測試項目與實測結果)
- [快速啟動（保留原始本機啟動邏輯）](#快速啟動保留原始本機啟動邏輯)
- [檔案結構](#檔案結構)
- [REST API 一覽](#rest-api-一覽)
- [資料表 Schema 與驗證規則重點](#資料表-schema-與驗證規則重點)
- [設計取捨、已知限制與延伸方向](#設計取捨已知限制與延伸方向)

---

## 學習目標與專案規模

1. 實踐 **測試金字塔（Testing Pyramid）**：明確切分 **Unit / Web API / E2E** 三層測試的邊界、依賴與成本。
2. 將商業邏輯抽離為 **零框架相依的純函式模組 (`app/validators.py`)**，讓驗證規則只維護一份，供三層測試與 API 共用。
3. 落實 **pytest Fixture 與沙盒環境隔離**：利用 `tmp_path`、`tmp_path_factory` 與環境變數覆寫（`RESUME_DB_PATH`、`RESUME_UPLOAD_DIR`），確保測試執行對正式資料零副作用。
4. 實作 **`multipart/form-data` 圖片上傳與安全落地**：以副檔名白名單搭配 UUID4 檔名改寫，防範同名覆蓋、雙副檔名繞過與路徑穿越。
5. 實踐 **「文件即產品、文件也要被測試」**：透過 `/test-docs` 互動式測試文件專頁與對應的 E2E 斷言，避免文件與實作脫節。

| 項目 | 實際盤點數據 |
|---|---|
| 後端模組 | 3 支核心模組（`app/main.py`、`app/database.py`、`app/validators.py`） |
| 前端頁面 | 2 支靜態頁面（`static/index.html`、`static/test-docs.html`） |
| 資料庫 | 1 張 SQLite 資料表（`submissions`） |
| 自動化測試 | 3 層共 **43 個測試函式**（參數化展開 **97 個案例**），實測 **97 passed / 0 failed** |
| 程式覆蓋率 | `app/` 整體語句覆蓋率 **94%**（`database.py`、`validators.py` 皆 **100%**） |

---

## 技術棧

- **後端**：Python 3.10+（實測環境 `Python 3.14.4`）、FastAPI（`>=0.110`）、Uvicorn（`>=0.27`）、`python-multipart`（`>=0.0.9`）、標準函式庫 `sqlite3`
- **前端**：原生 HTML5、Tailwind CSS（CDN，內建完整離線 CSS 備援樣式）、原生 Vanilla JavaScript（Fetch API + `FormData` + Clipboard API）
- **自動化測試**：`pytest`（`>=8.0`）、`httpx`（FastAPI `TestClient`）、`pytest-playwright`（`>=0.4`，Chromium 瀏覽器 E2E）、`pytest-cov`（覆蓋率量測）

> 設計原則：不依賴 ORM、打包工具或外部資料庫服務，下載專案後即可透過 `python -m` 跨平台直接啟動與測試。

---

## 系統架構與前後端串接邏輯

### 1. 系統分層與請求流向圖

```mermaid
flowchart LR
    subgraph Browser["前端瀏覽器 (static/ 原生 HTML + Vanilla JS)"]
        Index["履歷問卷頁 (/)<br/>index.html<br/>FormData 提交 · 卡片動態重繪"]
        Docs["測試說明與控制台 (/test-docs)<br/>test-docs.html<br/>指令複製 · Live Web Runner"]
    end

    subgraph FastAPI["後端 FastAPI 應用 (app/main.py · create_app 工廠)"]
        Pages["頁面與靜態掛載<br/>GET / · GET /test-docs<br/>/static · /uploads"]
        SubAPI["履歷 API<br/>POST /api/submissions (201/400/422)<br/>GET /api/submissions (200)"]
        RunAPI["開發者測試執行器<br/>POST /api/run-tests (200/409/422)<br/>Threadpool + 暫存沙盒"]
        Val["純函式驗證層 (app/validators.py)<br/>validate_email · validate_experience<br/>validate_image_extension · generate_safe_filename"]
        DBLayer["資料存取層 (app/database.py)<br/>connect · init_db<br/>insert_submission · list_submissions"]
    end

    subgraph Storage["本機持久化 (測試時改指 tmp_path 沙盒)"]
        SQLite[("SQLite<br/>data/resume.db")]
        Uploads[("圖片目錄<br/>uploads/&lt;uuid4&gt;.&lt;ext&gt;")]
    end

    Subproc["pytest 子行程<br/>RESUME_RUN_TESTS_ACTIVE=1<br/>TemporaryDirectory 隔離"]

    Index -- "GET /api/submissions<br/>POST /api/submissions (multipart)" --> SubAPI
    Index -- "GET /uploads/*" --> Pages
    Docs -- "POST /api/run-tests (JSON)" --> RunAPI
    SubAPI --> Val
    SubAPI --> DBLayer
    SubAPI -- "安全寫檔" --> Uploads
    DBLayer --> SQLite
    RunAPI -- "subprocess.run (DEVNULL stdin)" --> Subproc
```

### 2. 核心串接規劃邏輯

1. **無重新整理的表單提交與動態卡片渲染（`static/index.html` ↔ `/api/submissions`）**
   - 頁面載入時即透過 `GET /api/submissions` 取得最新排序（`ORDER BY id DESC`）的履歷陣列並渲染右側卡片列表；無資料時顯示空狀態提示。
   - `<form id="survey-form" novalidate>` 刻意加上 `novalidate`，交由前端監聽 `submit` 事件並以 `new FormData(form)` 送出 `multipart/form-data` 至 `POST /api/submissions`，使所有格式錯誤統一走後端驗證並即時在頁面上以紅底橫幅呈現（驗證失敗時不新增卡片）。
   - 送出成功（`201 Created`）後，前端直接將回傳的 JSON 物件 `unshift()` 寫入列表前端、呼叫 `renderCards()` 與 `form.reset()`，不需整頁重整；所有使用者輸入文字均經 `escapeHtml()` 跳脫，防範 XSS。

2. **明確切分「未提供 (422)」與「內容無效 (400)」雙層錯誤語意**
   - 必要表單欄位缺失（例如未附 `avatar` 或欄位為空字串）交由 FastAPI / Pydantic 自動攔截並回傳 `422 Unprocessable Entity`。
   - 欄位有值但違反業務規則（純空白姓名/職位、Email 格式不合法、年資超出 `0..50`、非允許副檔名）則由 `app/validators.py` 攔截並回傳 `400 Bad Request` 與繁體中文錯誤 `detail`，且**先驗證再寫檔與入庫**，確保惡意檔案絕不會落地到 `uploads/`。

3. **工廠函式與環境變數驅動的零污染沙盒隔離（`create_app`）**
   - `app/main.py` 提供 `create_app(db_path, upload_dir)` 工廠，優先採用顯式參數，其次讀取環境變數 `RESUME_DB_PATH` / `RESUME_UPLOAD_DIR`，最後才回退至正式路徑 `data/resume.db` 與 `uploads/`。
   - `tests/conftest.py` 在 `import app.main` **之前**即設定沙盒環境變數，確保模組層級的預設 `app = create_app()` 也不會觸碰正式資料庫。

4. **網頁互動式測試控制台與防巢狀遞迴機制（`POST /api/run-tests`）**
   - `POST /api/run-tests` 使用同步 `def`（非 `async def`），讓 FastAPI 自動放入 threadpool 執行 `subprocess.run([sys.executable, "-m", "pytest", ...])`，避免長時間測試阻塞事件迴圈。
   - 每次執行皆建立一次性 `tempfile.TemporaryDirectory()` 覆寫子行程的 DB 與上傳目錄，並注入 `RESUME_RUN_TESTS_ACTIVE=1`；若子行程內再次呼叫 `/api/run-tests`，端點立即回傳 `409 Conflict` 防止無限遞迴。
   - 子行程啟動一律指定 `stdin=subprocess.DEVNULL`，確保在 Windows 非互動終端、背景服務與沙盒環境下不會因繼承無效 stdin handle 而發生 `WinError 50`。

---

## 功能畫面展示與講解導覽

### 1. 履歷問卷首頁（初始空狀態）
> **講解重點**：採雙欄響應式版面（桌面版左表單 `5fr`、右卡片列表 `7fr`），表單涵蓋姓名、電子郵件、應徵職位、年資（0–50）、簡歷與大頭照 6 個欄位；導覽列右上角可一鍵切換至「測試文件」頁。內建完整離線樣式備援，即使在無網路環境下版面依然維持一致。

![履歷問卷首頁初始畫面](docs/screenshots/01-home-empty.png)

---

### 2. 後端商業規則驗證與即時錯誤回饋（HTTP 400）
> **講解重點**：刻意輸入不合法的 Email（`bad-email`）並送出表單；因表單加上 `novalidate`，請求直接進入 `POST /api/submissions` 並由 `validators.validate_email()` 擋下回傳 `400 Bad Request`。前端以紅底橫幅顯示「電子郵件格式不正確」，右側列表維持 `0 筆`、檔案亦不落地。

![表單驗證錯誤回饋](docs/screenshots/02-home-validation-error.png)

---

### 3. 成功提交與動態履歷卡片列表（UUID4 大頭照載入）
> **講解重點**：依序送出「王小明」與「林佳穎」兩筆合法履歷與 PNG 大頭照後，下方呈現綠底提示「已成功提交：林佳穎」並重置表單；右側列表免重整動態更新為 `2 筆`，依 `ORDER BY id DESC` 將最新提交排在最上方，大頭照經由 `/uploads/<uuid4>.png` 真實載入。

![成功提交與動態卡片列表](docs/screenshots/03-home-submitted-cards.png)

---

### 4. 測試架構與案例說明頁 — 數據總覽與三層測試金字塔（`/test-docs`）
> **講解重點**：頂部徽章摘要本專案 **13 個 Unit 函式 / 21 個 Web API 函式 / 9 個 E2E 函式 / 97 個參數化案例**，並以階梯狀金字塔卡片清楚比較 **Layer 3 E2E、Layer 2 Web API、Layer 1 Unit** 的測試邊界、DB/網路依賴、防護目標與執行成本。

![測試架構與三層測試金字塔](docs/screenshots/04-test-docs-pyramid.png)

---

### 5. 互動式測試控制台 — Terminal 指令中心與網頁即時測試執行器
> **講解重點**：上半部「Terminal 快速指令中心」提供 6 張 `python -m pytest` 常用指令卡片（含一鍵複製與 1.8 秒自動復原）；下半部「網頁即時測試執行器」直接串接 `POST /api/run-tests`，圖中為實機點擊「▶ 跑單元測試」後的結果：顯示綠燈「✓ 全數通過」、耗時、執行指令與完整模擬終端機輸出（`67 passed in 0.21s`）。

![互動式測試控制台實機執行結果](docs/screenshots/05-test-docs-console.png)

---

### 6. 測試案例對照表（43 個測試函式實作對照）
> **講解重點**：將 `test_unit.py`、`test_api.py`、`test_e2e.py` 中所有實際撰寫的測試函式逐列對應其輸入、預期輸出與背後驗證邏輯，並由 `test_e2e.py` 自動驗證頁面結構完整，確保測試文件與真實測試碼長期同步。

![測試案例對照表](docs/screenshots/06-test-docs-cases.png)

---

## 自動化測試項目與實測結果

在 `resume-survey-app/` 執行完整三層自動化測試與語句覆蓋率量測（`python -m pytest -v --cov=app --cov-report=term-missing`），實測 **97 passed, 0 failed（耗時 30.52 秒）**，後端整體覆蓋率 **94%**。

![三層自動化測試實測報告](docs/screenshots/07-pytest-results.png)

### 三層測試金字塔對照表

| 層級 | 測試檔案 | 測試函式數 | 參數化案例數 | 依賴 DB | 依賴網路 | 驗證重點 | 實測結果 |
|---|---|---:|---:|---|---|---|---|
| **Layer 1 · Unit** | `tests/test_unit.py` | 13 | 67 | 否 | 否 | `validators.py` 4 個純函式之 Happy Path、邊界值（0/50）、型別安全（排除 `bool`）、雙副檔名繞過與路徑穿越防護 | ✅ 67/67 |
| **Layer 2 · Web API** | `tests/test_api.py` | 21 | 21 | 是（`tmp_path` 沙盒） | 否（ASGI in-process） | `POST/GET /api/submissions` 契約（201/200/400/422）、DB/檔案持久化、UUID 防覆蓋、頁面路由、`/api/run-tests` 沙盒執行與 409 防遞迴 | ✅ 21/21 |
| **Layer 3 · E2E** | `tests/test_e2e.py` | 9 | 9 | 是（`tmp_path_factory` 沙盒） | 是（僅 `127.0.0.1`） | Chromium 實機填表上傳、卡片動態新增與圖片載入、非法 Email 錯誤回饋、跨頁導覽、一鍵複製剪貼簿、Live Web Runner 完整狀態流 | ✅ 9/9 |
| **合計** | **3 支測試檔** | **43** | **97** | — | — | **全鏈路覆蓋：純邏輯 → HTTP 契約 → 真實瀏覽器** | **✅ 97/97** |

### 程式覆蓋率實測明細（`pytest-cov`）

| 模組 | 語句數 (`Stmts`) | 未覆蓋 (`Miss`) | 覆蓋率 (`Cover`) | 未覆蓋說明 |
|---|---:|---:|---:|---|
| `app/__init__.py` | 1 | 0 | **100%** | — |
| `app/database.py` | 34 | 0 | **100%** | 連線、建表、寫入與排序查詢全數覆蓋 |
| `app/validators.py` | 33 | 0 | **100%** | 4 個純驗證與檔名工具全數覆蓋 |
| `app/main.py` | 113 | 11 | **90%** | 僅 `subprocess.TimeoutExpired`（900 秒逾時分支）與 `_as_text()` 逾時轉碼未觸發 |
| **TOTAL** | **181** | **11** | **94%** | — |

### 執行測試指令

> 一律使用 `python -m pytest` 前綴，避免多版本 Python 環境下的套件衝突。

```bash
cd resume-survey-app

# 1. 三層一次跑完（Unit + Web API + E2E，共 97 個案例）
python -m pytest -v

# 2. 附帶覆蓋率報告
python -m pytest -v --cov=app --cov-report=term-missing

# 3. 分層執行
python -m pytest tests/test_unit.py -v                          # Layer 1：純函式（數毫秒）
python -m pytest tests/test_api.py  -v                          # Layer 2：HTTP 契約（毫秒級）
python -m pytest tests/test_e2e.py  -v                          # Layer 3：Chromium E2E（秒級）

# 4. 只跑單元 + API（CI 快速守門，不開瀏覽器）
python -m pytest tests/test_unit.py tests/test_api.py -v

# 5. 有頭慢動作觀看 Chromium 自動填表（每步 500ms）
python -m pytest tests/test_e2e.py --headed --slowmo 500 -v

# 6. 失敗時保留 Playwright Trace 並開啟 Trace Viewer
python -m pytest tests/test_e2e.py --tracing=retain-on-failure -v
python -m playwright show-trace test-results/

# 7. 只重跑上次失敗的案例
python -m pytest --lf -x --tb=long
```

---

## 快速啟動（保留原始本機啟動邏輯）

本專案不依賴特定作業系統的 `.bat` 或 `.sh` 啟動腳本，Windows / macOS / Linux 皆統一透過標準 `python -m` 指令啟動：

### 1. 安裝相依套件

```bash
cd resume-survey-app
python -m pip install -r requirements.txt

# 僅在需要執行 E2E 瀏覽器測試時才需安裝 Chromium
python -m playwright install chromium
```

### 2. 啟動本機伺服器

```bash
python -m uvicorn app.main:app --reload
```

啟動後可於瀏覽器開啟以下位址：

| 網址 | 說明 |
|---|---|
| <http://127.0.0.1:8000/> | 履歷問卷填寫與已提交卡片列表頁 |
| <http://127.0.0.1:8000/test-docs> | **測試架構、案例對照與互動式測試控制台專頁** |
| <http://127.0.0.1:8000/docs> | FastAPI 自動產生的 Swagger UI |

---

## 檔案結構

```text
HW06-/
├── README.md                              # 本文件（完整展示、架構與實測報告）
├── docs/
│   └── screenshots/                       # 實機畫面與測試結果截圖 (01 ~ 07)
└── resume-survey-app/
    ├── README.md                          # 應用目錄精簡技術手冊（與外層同步）
    ├── requirements.txt                   # Python 與測試相依套件
    ├── .gitignore                         # 忽略 data/*.db、uploads/*、__pycache__、Playwright 產物
    ├── app/
    │   ├── __init__.py
    │   ├── main.py                        # FastAPI 工廠 (create_app)、頁面路由、API 與測試執行器
    │   ├── database.py                    # 原生 sqlite3 連線、建表、寫入與查詢
    │   └── validators.py                  # 零框架相依純函式驗證與 UUID4 安全檔名產生器
    ├── static/
    │   ├── index.html                     # 履歷問卷表單與動態卡片列表頁
    │   └── test-docs.html                 # 測試金字塔、互動控制台、43 函式對照表與執行指南
    ├── data/
    │   └── .gitkeep                       # 本機執行時自動建立 data/resume.db（不進版控）
    ├── uploads/
    │   └── .gitkeep                       # 本機執行時存放上傳的 UUID 圖片（不進版控）
    └── tests/
        ├── conftest.py                    # 環境隔離、tmp_path 沙盒、純程式 Mock PNG、E2E live_server
        ├── test_unit.py                   # Layer 1：Unit 測試（13 函式 / 67 案例）
        ├── test_api.py                    # Layer 2：Web API 測試（21 函式 / 21 案例）
        └── test_e2e.py                    # Layer 3：Playwright E2E 測試（9 函式 / 9 案例）
```

---

## REST API 一覽

### 頁面與靜態資源

| Method | Path | 說明 | 回應 |
|---|---|---|---|
| `GET` | `/` | 履歷問卷填寫與已提交卡片列表頁 | `200` (`static/index.html`) |
| `GET` | `/test-docs` | 測試架構、案例說明與互動式測試控制台 | `200` (`static/test-docs.html`) |
| `GET` | `/static/*` | 掛載 `static/` 目錄 | 靜態檔案 |
| `GET` | `/uploads/*` | 掛載上傳圖片目錄（透過 `avatar_path` 存取） | 圖片檔案 |

### 資料與開發者工具 API

| Method | Path | 請求格式 | 成功回應 | 錯誤狀態碼 |
|---|---|---|---|---|
| `POST` | `/api/submissions` | `multipart/form-data`：`name`、`email`、`role`、`experience_years`、`bio`（選填，預設 `""`）、`avatar`（檔案） | `201 Created` + 完整資料列 JSON（含 `id`、`avatar_path`、`created_at`） | `400` 業務規則驗證失敗<br/>`422` 必要欄位缺失或型別錯誤 |
| `GET` | `/api/submissions` | 無 | `200 OK` + JSON 陣列（依 `id DESC` 最新在前） | — |
| `POST` | `/api/run-tests` | `application/json`：`{"suite": "unit" \| "api" \| "e2e" \| "e2e_headed" \| "all"}` | `200 OK` + `{suite, command, returncode, passed, timed_out, duration_seconds, stdout, stderr}` | `409` 巢狀遞迴執行攔截<br/>`422` 未知 `suite` 名稱 |

#### `POST /api/run-tests` 套件對照表（`TEST_SUITE_ARGS`）

| `suite` | 實際執行的 `pytest` 參數 | 用途 |
|---|---|---|
| `unit` | `python -m pytest -v --tb=short tests/test_unit.py` | 僅跑 Layer 1 純函式單元測試 |
| `api` | `python -m pytest -v --tb=short tests/test_api.py` | 僅跑 Layer 2 FastAPI `TestClient` 測試 |
| `e2e` | `python -m pytest -v --tb=short tests/test_e2e.py` | 背景無頭模式執行 Layer 3 Playwright E2E |
| `e2e_headed` | `python -m pytest -v --tb=short tests/test_e2e.py --headed --slowmo 500` | 彈出 Chromium 視窗慢動作展示自動填表 |
| `all` | `python -m pytest -v --tb=short` | 執行全套三層 97 個測試案例 |

---

## 資料表 Schema 與驗證規則重點

### SQLite 資料表（`app/database.py`）

```sql
CREATE TABLE IF NOT EXISTS submissions (
    id                INTEGER PRIMARY KEY AUTOINCREMENT,
    name              TEXT    NOT NULL,
    email             TEXT    NOT NULL,
    role              TEXT    NOT NULL,
    experience_years  INTEGER NOT NULL,
    bio               TEXT,
    avatar_path       TEXT    NOT NULL,
    created_at        TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

### 純函式驗證層（`app/validators.py`）

| 函式 / 常數 | 規則與安全設計 |
|---|---|
| `validate_email(email)` | 型別須為 `str`、去除前後空白後不得含空格或 Tab、剛好 1 個 `@`，並符合 `^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$`（至少 2 碼 TLD）。 |
| `validate_experience(years)` | 嚴格型別為 `int` 且顯式排除 `bool`（避免 `True == 1` 混入），範圍為 `0 <= years <= 50`（`MIN_EXPERIENCE = 0`、`MAX_EXPERIENCE = 50`）。 |
| `validate_image_extension(filename)` | 以 `Path(filename.strip()).suffix.lower()` 取**最後一個副檔名**比對白名單 `{".jpg", ".jpeg", ".png", ".webp"}`，可攔截 `.exe`、`.svg` 與 `photo.jpg.exe` 雙副檔名繞過。 |
| `generate_safe_filename(original_filename)` | 以 `uuid.uuid4().hex` 完全取代原始主檔名並保留轉小寫後的副檔名（無副檔名或空值以 `.bin` 兜底），使 `../` 與 Windows 路徑片段自然失效，並確保同名檔案不覆蓋。 |

---

## 設計取捨、已知限制與延伸方向

### 設計取捨

| 決策 | 理由 |
|---|---|
| 原生 `sqlite3` 而非 ORM | 單表、單一寫入與查詢流程，使用原生 SQL 可將程式碼量與維護成本降至最低。 |
| `create_app(db_path, upload_dir)` 工廠 | 測試可直接注入 `tmp_path` 沙盒路徑，不需依賴脆弱的全域 monkeypatch。 |
| `io.BytesIO` + `zlib` 動態產生 Mock PNG | 測試不需在 repo 內提交二進位圖片素材，保持專案純文字、易於 code review。 |
| Tailwind CDN + 內建離線 CSS 備援 | 維持零建置工具鏈，同時確保離線或受限網路環境下版面與 `[hidden]` 狀態皆正常顯示。 |

### 已知限制與延伸方向

- **安全性邊界**：`POST /api/run-tests` 會在伺服器端執行 `pytest` 子行程，僅供本機開發與教學展示使用，正式環境切勿對外開放。
- **檔案檢查層次**：目前大頭照檢查以副檔名白名單 + UUID 改名為主，尚未加入檔案大小上限（例如 `<= 2MB`）與圖片檔頭（magic bytes）或重編碼檢查。
- **功能延伸方向**：
  - 列表分頁、職位篩選與關鍵字搜尋，以及刪除/編輯單筆履歷 API。
  - 加入 Email 唯一性或重複提交提示，並導入圖片縮圖壓縮。
  - 若未來需公開部署，可移除 `/api/run-tests` 並改接物件儲存（如 S3 / R2）與託管資料庫。

---

## 參考資料

- [FastAPI Official Documentation](https://fastapi.tiangolo.com/)
- [Testing FastAPI Applications](https://fastapi.tiangolo.com/tutorial/testing/)
- [pytest Documentation](https://docs.pytest.org/)
- [Playwright for Python](https://playwright.dev/python/)
- [Martin Fowler — The Practical Test Pyramid](https://martinfowler.com/articles/practical-test-pyramid.html)
