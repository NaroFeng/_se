# NKU 校務資訊系統 — 現代化重構

> 現代軟體工程 · HW2 · 以 **Python Flask + SQLite + 原生 Vanilla JS** 重建「金門大學校務資訊系統」全端原型，支援 3000+ 使用者規模、資料驅動的左側選單、AJAX 局部載入路由、完整的人員 / 選單 / 公告管理後台，以及涵蓋後端、前端與瀏覽器 E2E 的三層自動化測試。

> **開源與展示說明**：本專案為包含 **Python Flask 伺服器端渲染（Jinja2）**、**Session 認證**與 **本機 SQLite 資料庫** 的全端應用程式，非純靜態網站（因此未直接部署至僅支援靜態檔案的 GitHub Pages）。本文件提供完整的實機畫面截圖、系統串接架構與測試項目說明，並完整保留原始本機開源啟動流程（雙擊 `start.bat` 即可在本機啟動體驗）。

---

## 目錄

- [學習目標與版本路線圖](#學習目標與版本路線圖)
- [技術棧](#技術棧)
- [系統架構與前後端串接規劃邏輯](#系統架構與前後端串接規劃邏輯)
- [功能畫面展示與講解導覽](#功能畫面展示與講解導覽)
- [自動化測試項目與驗證結果](#自動化測試項目與驗證結果)
- [快速啟動（保留原始本機啟動邏輯）](#快速啟動保留原始本機啟動邏輯)
- [預設帳號與種子資料](#預設帳號與種子資料)
- [檔案結構](#檔案結構)
- [REST API 一覽](#rest-api-一覽)
- [已知限制與未來雲端化延伸方向](#已知限制與未來雲端化延伸方向)

---

## 學習目標與版本路線圖

1. 從無到有規劃並實作具備 **RBAC 權限模型、CRUD、CSV 批次匯入與 AJAX 局部載入** 的校務系統。
2. 實踐 **「資料層 / 服務層 / 路由層 / 前端組件」** 的清晰分層架構。
3. 體驗 **語意化版本** 迭代（`v0.1.0` → `v1.0.0`）的漸進式開發節奏。
4. 建立完整 **三層自動化測試**：後端整合與效能測試（`pytest`）、前端純函數單元測試（`node:test`）、瀏覽器端對端測試（`Playwright`）。

| 版本 | 範圍 | 狀態 |
|------|------|------|
| v0.1.0 | 骨架：Flask + SQLite + `/api/menu` + 基本模板 | ✅ |
| v0.2.0 | 現代化 sidebar：CSS 變數、遞迴渲染、即時搜尋、狀態持久化 | ✅ |
| v0.3.0 | Header + 修改密碼 modal + 隱藏選單動畫 + AJAX 路由切換 | ✅ |
| v0.4.0 | Admin CMS：選單 CRUD + 公告 Markdown 編輯器 | ✅ |
| v1.0.0 | 人員管理 2.0：系所 / 學年 / Email 規則 + CSV 批次匯入匯出 + 完整三層測試 | ✅ |

---

## 技術棧

- **後端**：Python 3.10+、Flask 3.0、Werkzeug（`scrypt` / `pbkdf2` 密碼雜湊）、SQLite（`sqlite3`）
- **前端**：原生 Vanilla JS（ES Modules、零框架）、CSS Variables、原生 `<dialog>` 與抽屜式表單
- **測試**：`pytest 8`（後端 API / Service / 3000+ Scale）+ Node 內建 `node:test`（前端純函數）+ `Playwright`（Chromium 瀏覽器 E2E）
- **資料交換**：JSON 種子檔（`data/seed_*.json`）、UTF-8 BOM CSV（Excel / LibreOffice 可直接開啟）

> 設計原則：不依賴外部資料庫伺服器與 Docker，開源下載後即可於本機單鍵啟動。

---

## 系統架構與前後端串接規劃邏輯

### 1. 四層分層架構總覽

```mermaid
flowchart LR
    subgraph Browser["前端瀏覽器 (Vanilla JS ES Modules + CSS Variables)"]
        UI["畫面與元件<br/>sidebar / header / modal / drawer"]
        Router["AJAX Router<br/>router.js (pushState / popstate)"]
        API["API Client<br/>core/api.js (fetch + 401 攔截)"]
        Pure["純函數工具<br/>utils/tree.js · highlight.js"]
    end

    subgraph Flask["後端 Flask 應用 (app.py)"]
        Routes["路由層 (routes/)<br/>page_routes · page_partial_routes<br/>auth · menu · announcement · admin"]
        Templates["Jinja2 模板層 (templates/)<br/>SSR 完整頁 + AJAX Partial 片段"]
        Services["服務層 (services/)<br/>auth · menu · user · department<br/>announcement · markdown"]
        Models["資料層 (models/db.py)<br/>SQLite 連線 · Schema · Migration · Seed"]
    end

    DB[("SQLite<br/>instance/nku_portal.sqlite")]

    UI --> Router
    UI --> API
    UI --> Pure
    Router -- "GET /page/&lt;subpath&gt;<br/>Header: X-Requested-With: fetch" --> Routes
    API -- "JSON / CSV<br/>/api/*" --> Routes
    Routes --> Templates
    Routes --> Services
    Services --> Models
    Models --> DB
```

### 2. 核心串接規劃邏輯（講解重點）

1. **雙模式登入與認證串接（JS 增強 + 表單降級）**
   - 前端 `static/js/pages/login.js` 攔截登入表單並呼叫 `POST /api/auth/login`，支援以 **帳號 / 學號 / Email** 任一欄位登入；即使前端 JS 載入失敗，仍會透過原生的 `POST /login`（`routes/page_routes.py`）完成表單登入。
   - 後端 `services/auth_service.py` 驗證啟用狀態（`status == 'active'`）與 Werkzeug 密碼雜湊後寫入 Flask Session Cookie。
   - 前端 `static/js/core/api.js` 統一處理回應，遇到非登入端點回傳 `401` 時自動導向 `/login`。
   - 首頁內建 **Demo 角色切換**（`POST /api/auth/switch-role`），僅在 Session 中暫時寫入 `_user_role_override`，不修改資料庫真實帳號，方便展示學生 / 教師 / 管理員三種權限視角。

2. **雙模式頁面路由與 AJAX Partial 局部載入**
   - 點擊左側選單連結（`a[data-route]`）時，`static/js/components/router.js` 攔截點擊並攜帶 `X-Requested-With: fetch` 請求 `GET /page/<subpath>`。
   - 後端 `routes/page_partial_routes.py` 依據該標頭自動判斷回傳模式：
     - **AJAX 切換**：只回傳該頁 HTML 片段，注入 `#app-content` 並透過 `history.pushState` 更新網址，同時監聽 `popstate` 支援瀏覽器上一頁 / 下一頁。
     - **直接輸入網址或按 F5 重整**：回傳 `index_with_partial.html`（完整外框 + 預先渲染的內容片段），避免白畫面或 404。
   - 片段注入後派發自訂事件 `nku:content-loaded`，由 `static/js/app.js` 對應初始化後台模組（`admin_menu.js`、`admin_announcements.js`、`admin_users.js`）。

3. **資料驅動遞迴選單與權限過濾**
   - 選單節點儲存於 SQLite `menu_items`（`parent_id` 自參考外鍵），依 `required_role` 與 `ROLE_RANK`（`student < teacher < admin`）在後端過濾後透過 `GET /api/menu` 回傳扁平清單。
   - 前端 `utils/tree.js` 負責建樹（`buildTree`）與關鍵字過濾（`filterTree`，保留符合節點的祖先鏈）；`utils/highlight.js` 將關鍵字安全轉義並以 `<mark>` 高亮。
   - `localStorage` 持久化側邊欄展開集合、收合狀態與目前選中路由，重新整理不遺失操作狀態。

4. **人員管理 2.0、即時學籍計算與 CSV 批次串接**
   - **不儲存冗餘欄位**：資料庫只存 `year_enrolled`、`department_id`、`section`；年級與班級名稱（例如 `資工二A`）由 `services/user_service.py` 依據 `Config.ACADEMIC_YEAR` 即時推算（`compute_grade`、`compute_class_name`），跨學年時無需批次改寫資料表。
   - **3000+ 規模索引設計**：在 `users` 表建立 `username`（UNIQUE）、`email`（UNIQUE partial）、`role`、`status`、`department_id`、`year_enrolled` 索引，列表搜尋與篩選全數下推 SQL 並搭配 `LIMIT / OFFSET` 分頁。
   - **CSV 批次匯入 / 匯出**：支援中文欄位別名、UTF-8 BOM、三種上傳格式（`multipart/form-data`、`text/csv`、`JSON`），逐列驗證並回傳「建立 / 略過 / 錯誤行號與原因」清單；匯出時強制排除 `password_hash` 以防敏感資訊外洩。
   - **防呆保護**：禁止刪除自己，也禁止停用、降級或刪除系統中最後一位啟用中的 `admin`。

---

## 功能畫面展示與講解導覽

### 1. 登入頁面（支援帳號 / 學號 / Email 與表單降級）
> **講解重點**：已最佳化校徽尺寸與卡片排版（`64×64px` 比例置中）；支援 `username` / 學號 / Email 登入，頁面下方提供測試帳號提示，並同時具備 AJAX 與原生表單雙模式登入。

![登入頁面](docs/screenshots/01-login.png)

---

### 2. 系統首頁（學生視角、三欄 Header 與 Demo 角色切換）
> **講解重點**：頂部三欄式 Header 顯示校徽、系統名稱、修改密碼、隱藏選單、當前學期與即時計算的系所班級（如「資訊工程學系／資工二A／馮至豪」）；主畫面提供 Demo 角色切換器與最新公告快速連結。

![系統首頁](docs/screenshots/02-home-student.png)

---

### 3. 左側選單即時搜尋高亮與成績查詢頁面
> **講解重點**：在左側輸入關鍵字（例如 `成績`），純函數 `filterTree` 會過濾並保留符合的父分類，搭配 `highlight.js` 以黃底 `<mark>` 標記命中字詞；右側透過 AJAX 局部載入成績表格與學期平均。

![左側選單搜尋高亮與成績頁](docs/screenshots/03-sidebar-search-grades.png)

---

### 4. 公告詳情頁（自製 Markdown 渲染器）
> **講解重點**：點擊公告後端以 `services/markdown.py` 將公告內文轉為安全 HTML（支援標題、粗體、清單、行內程式碼與 HTML 跳脫），搭配展開後的左側多層次選單一覽。

![公告詳情頁](docs/screenshots/04-announcement-detail.png)

---

### 5. 修改密碼 Modal（原生 `<dialog>` 與雜湊更新）
> **講解重點**：點擊 Header「修改密碼」開啟原生 `<dialog>` 視窗，串接 `POST /api/auth/change-password`，驗證舊密碼後以 `werkzeug.security` 重新雜湊更新。

![修改密碼 Modal](docs/screenshots/05-change-password-modal.png)

---

### 6. 系統管理 — 選單管理 CMS
> **講解重點**：切換或登入 `admin` 後左側即顯示「系統管理」群組。選單管理提供完整樹狀結構檢視與 CRUD，可調整顯示名稱、路由、圖示、排序、所需角色與父節點（並防範循環參照）。

![選單管理 CMS](docs/screenshots/06-admin-menu.png)

---

### 7. 系統管理 — 公告管理 CMS
> **講解重點**：左側為公告清單，右側支援以 `slug` 進行新增與更新（Upsert）與 Markdown 內文編輯，儲存後學生端首頁與公告列表立即同步生效。

![公告管理 CMS](docs/screenshots/07-admin-announcements.png)

---

### 8. 系統管理 — 人員管理 2.0（多條件篩選與 CSV 批次作業）
> **講解重點**：整合全文搜尋、角色 / 狀態 / 系所篩選與分頁；工具列提供「匯出 CSV」、「下載模板」、「批次匯入」與「新增人員」，表格即時顯示計算後的年級、角色徽章與啟用狀態。

![人員管理列表](docs/screenshots/08-admin-users.png)

---

### 9. 人員管理 — 抽屜式編輯面板（Slide-in Drawer）
> **講解重點**：點擊「編輯」由右側滑出表單抽屜，分為 **基本資料 / 角色狀態 / 學籍（僅學生）/ 聯絡與備註** 4 個區塊，學籍區會隨角色動態顯示，並可即時預覽自動計算的班級與預設 Email 規則。

![人員編輯抽屜面板](docs/screenshots/09-admin-users-drawer.png)

---

## 自動化測試項目與驗證結果

本專案將測試分為三層，涵蓋商業邏輯、效能索引、純函數與真實瀏覽器互動：

![自動化測試執行結果](docs/screenshots/10-test-results.png)

### 測試模組清冊

| 測試層級 | 工具 | 測試檔案 | 驗證重點 | 實測結果 |
|---|---|---|---|---|
| **後端整合與單元** | `pytest` | `tests/test_services.py` | 認證、選單樹建構與權限過濾、核心 Service 邏輯 | ✅ 通過 |
| | | `tests/test_pages.py` / `tests/test_partials.py` | 頁面路由權限、AJAX Partial 與直接訪問 SSR 雙模式 | ✅ 通過 |
| | | `tests/test_form_login.py` | 無 JS 環境下原生表單 `POST /login` fallback 流程 | ✅ 通過 |
| | | `tests/test_announcements.py` / `tests/test_markdown.py` | 公告 CRUD 與 Markdown 轉 HTML / XSS 防護 | ✅ 通過 |
| | | `tests/test_admin.py` / `tests/test_admin_users.py` | 選單 / 系所 / 人員管理權限保護與最後管理員防呆 | ✅ 通過 |
| | | `tests/test_class_name.py` / `tests/test_email_policy.py` | 學年轉年級、班級組合（如 `資工二A`）與 Email 自動推導規則 | ✅ 通過 |
| | | `tests/test_csv_import.py` | CSV 模板、中文別名、BOM、重複略過與匯入匯出 Round-trip | ✅ 通過 |
| | | `tests/test_user_scale.py` | **3000+ 使用者效能壓測**與 SQLite `EXPLAIN QUERY PLAN` 索引驗證 | ✅ 通過 |
| | | `tests/test_e2e.py` / `tests/test_js_imports.py` | Flask 端對端流程與前端 ES Module import 路徑 / `node --check` 檢查 | ✅ 通過 |
| **前端純函數單元** | `node:test` | `tests/js/test_tree.mjs` | `normalise` / `buildTree` / `filterTree` / `collectMatchingIds` / `collectRoutes`（10 tests） | ✅ 10/10 |
| | | `tests/js/test_highlight.mjs` | `highlightSegments` / `highlightToHtml` 跳脫與多筆高亮（7 tests） | ✅ 7/7 |
| **瀏覽器 E2E** | `Playwright` | `tests/e2e/01-login-home.spec.mjs` | 未登入導向、表單 / API 登入、角色選單可見性、登出（7 tests） | ✅ 7/7 |
| | | `tests/e2e/02-sidebar-router.spec.mjs` | 選單樹、搜尋高亮、AJAX 切換、瀏覽器上一頁、隱藏選單 | 已涵蓋 |
| | | `tests/e2e/03-announcements.spec.mjs` | 學生瀏覽公告詳情 + 管理員公告 CRUD | 已涵蓋 |
| | | `tests/e2e/04-users-admin.spec.mjs` | 人員列表篩選、抽屜編輯、重設密碼、刪除、CSV 模板與匯入 | 已涵蓋 |
| | | `tests/e2e/05-change-password-logout.spec.mjs` | 修改密碼 Modal 驗證與登出流程 | 已涵蓋 |

> 實測統計：後端 `pytest` **126 passed**、前端 `node:test` **17 passed**、Playwright 登入與首頁 E2E **7 passed**（0 failed）。

### 執行測試指令

#### 後端 + 前端單元（`pytest` + `node:test`）

```bash
# Windows
powershell -ExecutionPolicy Bypass -File scripts\test.ps1

# macOS / Linux
bash scripts/test.sh
```

#### 瀏覽器 E2E（Playwright + `node:test`）

E2E 測試位於 `tests/e2e/`，會自動啟動獨立的 Flask 子進程（暫存 SQLite DB、port `5001`），**無需手動先開 server**：

```bash
# 首次使用需安裝 Chromium（已完成可跳過）
npx playwright install chromium

# 執行全部 E2E
npm run test:e2e

# 單獨執行特定使用者旅程
npm run test:e2e:01-login
npm run test:e2e:02-sidebar
npm run test:e2e:03-announcements
npm run test:e2e:04-users
npm run test:e2e:05-password

# Headed 模式（即時觀看瀏覽器自動操作）
npm run test:e2e:headed

# 語法檢查（不啟動 server、不開瀏覽器）
npm run test:e2e:check
```

---

## 快速啟動（保留原始本機啟動邏輯）

### Windows（雙擊啟動，推薦）

直接雙擊專案根目錄的 `start.bat`，會自動偵測 Python（支援 `python` 或 `py -3`）、首次自動安裝 `requirements.txt` 依賴並啟動 Flask：

```text
瀏覽器開啟：http://127.0.0.1:5000
停止伺服器：按 Ctrl+C，或雙擊 stop.bat
```

> 備註：已修正 Windows 批次檔編碼（`chcp 65001`）與 `CRLF` 換行格式，避免繁體中文環境下點擊閃退。

### 命令列（跨平台）

```bash
python -m pip install -r requirements.txt
set FLASK_DEBUG=0          # Windows; macOS/Linux 請改用: export FLASK_DEBUG=0
python app.py
```

`FLASK_DEBUG=0` 會關閉 Werkzeug auto-reload，避免 watchdog 反覆重啟影響首次載入。

---

## 預設帳號與種子資料

啟動時會自動從 `data/seed_users.json` 建立預設帳號（皆可用 **帳號 / 學號 / Email** 任一登入）：

| 帳號 (`username`) | 自動推導 Email | 密碼 | 角色 | 學號 | 系所 / 班級（115 學年） |
|---|---|---|---|---|---|
| `s114210501` | `s114210501@nqu.edu.tw` | `pass1234` | `student` | `114210501` | 資訊工程學系（資工二A） |
| `s114210502` | `s114210502@nqu.edu.tw` | `pass1234` | `student` | `114210502` | 資訊工程學系（資工二A） |
| `s113210001` | `s113210001@nqu.edu.tw` | `pass1234` | `student` | `113210001` | 資訊工程學系（資工三A） |
| `s115210101` | `s115210101@nqu.edu.tw` | `pass1234` | `student` | `115210101` | 企業管理學系（企管一A） |
| `teacher01` | `teacher01@nqu.edu.tw` | `pass1234` | `teacher` | — | 資訊工程學系 |
| `teacher02` | `teacher02@nqu.edu.tw` | `pass1234` | `teacher` | — | 資訊工程學系 |
| `admin` | `admin@nqu.edu.tw` | `admin1234` | `admin` | — | 資訊處 |

- **預設系所（16 個）**：`CS` / `EE` / `ME` / `CE` / `BA` / `AC` / `FN` / `EC` / `LA` / `FL` / `CH` / `ES` / `PE` / `ADM` / `OAS` / `OSA`
- **預設選單（44 個節點）**：6 大類學生功能 + 系統管理 3 項 CMS
- **Demo 技巧**：以任一帳號登入後，皆可在首頁使用「Demo 角色切換」下拉選單即時切換 `student` / `teacher` / `admin` 觀察側邊欄與頁面權限變化。

---

## 檔案結構

```text
HW02-school_system/
├── app.py                          # Flask entrypoint
├── config.py                       # Config / TestConfig (ACADEMIC_YEAR, DATABASE_PATH)
├── start.bat / stop.bat            # Windows 一鍵啟動 / 停止
├── requirements.txt                # Python 依賴（Flask, Werkzeug, pytest）
├── package.json                    # Playwright E2E scripts
├── docs/
│   └── screenshots/                # README 實機展示與測試截圖 (01 ~ 10)
├── models/
│   ├── __init__.py
│   └── db.py                       # SQLite + schema + seed loader + migration + index
├── services/
│   ├── __init__.py
│   ├── menu_service.py             # 選單樹 / 角色過濾 / CRUD
│   ├── announcement_service.py     # 公告列表 / 單筆 / Upsert / 刪除
│   ├── auth_service.py             # 登入 (帳號/學號/Email) / 角色切換 / 改密碼
│   ├── user_service.py             # CRUD + 篩選分頁 + CSV 批次匯入匯出 + 年級班級計算
│   ├── department_service.py       # 系所 CRUD
│   └── markdown.py                 # 輕量 Markdown -> 安全 HTML
├── routes/
│   ├── __init__.py
│   ├── page_routes.py              # /, /login, POST /login, GET /logout, /api/config
│   ├── page_partial_routes.py      # /page/<subpath> 雙模式（AJAX partial / SSR 完整頁）
│   ├── menu_routes.py              # /api/menu
│   ├── auth_routes.py              # /api/auth/*
│   ├── announcement_routes.py      # /api/announcements
│   └── admin_routes.py             # /api/admin/*（menu, announcement, user, department, CSV）
├── templates/
│   ├── base.html / index.html / index_with_partial.html / login.html / _macros.html
│   └── pages/                      # home, grades, courses, announcement_*, admin_*, placeholder
├── static/
│   ├── css/                        # reset, variables, layout, header, sidebar, main, modal, announcement, admin
│   ├── js/
│   │   ├── app.js / config.js
│   │   ├── core/                   # api.js, dom.js, storage.js
│   │   ├── utils/                  # tree.js, highlight.js（純函數可單獨測試）
│   │   ├── components/             # sidebar.js, header.js, modal.js, router.js
│   │   └── pages/                  # login.js, announcement-list.js, admin_*.js
│   └── img/logo.svg
├── data/                           # seed_menu / seed_users / seed_departments / seed_announcements
├── tests/                          # pytest (14 支) + tests/js (2 支) + tests/e2e (5 支)
└── scripts/                        # test.ps1, test.sh, start.bat, stop.bat
```

---

## REST API 一覽

### Auth

| Method | Path | 說明 | 權限 |
|---|---|---|---|
| `POST` | `/api/auth/login` | 接受 username / 學號 / email + 密碼 | 公開 |
| `POST` | `/api/auth/logout` | 登出清除 Session | 已登入 |
| `GET` | `/api/auth/me` | 取得當前使用者（含即時計算年級與班級） | 已登入 |
| `POST` | `/api/auth/switch-role` | Demo 暫時切換角色 | 已登入 |
| `POST` | `/api/auth/change-password` | 舊密碼驗證 + 雜湊更新 | 已登入 |

### Menu / Announcements / Config

| Method | Path | 說明 | 權限 |
|---|---|---|---|
| `GET` | `/api/config` | 公開系統設定（學年度、校名、系統名稱） | 公開 |
| `GET` | `/api/menu` | 依角色回傳扁平選單清單（前端建樹） | 已登入 |
| `GET` | `/api/announcements` | 公告列表 | 已登入 |
| `GET` | `/api/announcements/<slug>` | 單則公告詳情 | 已登入 |
| `GET` | `/page/<subpath>` | AJAX 回 HTML partial；直接訪問回 SSR 完整頁 | 已登入 |

### Admin CMS

| Method | Path | 說明 | 權限 |
|---|---|---|---|
| `GET / POST / PUT / DELETE` | `/api/admin/menu[/{id}]` | 選單樹 CRUD | `admin` |
| `GET / POST / DELETE` | `/api/admin/announcements[/<slug>]` | 公告 Upsert 與刪除 | `admin` |
| `GET / POST / PUT / DELETE` | `/api/admin/users[/{id}]` | 人員篩選分頁與 CRUD（保護最後一位 admin） | `admin` |
| `POST` | `/api/admin/users/<id>/reset-password` | 管理員重設密碼 | `admin` |
| `GET` | `/api/admin/users/template.csv` | 下載 UTF-8 BOM CSV 匯入模板 | `admin` |
| `GET` | `/api/admin/users/export.csv` | 依篩選條件匯出現有人員（不含密碼） | `admin` |
| `POST` | `/api/admin/users/import` | 批次匯入（支援 multipart / `text/csv` / JSON） | `admin` |
| `GET / POST / PUT / DELETE` | `/api/admin/departments[/{id}]` | 系所 CRUD（拒絕刪除仍有人員之系所） | `admin` |

---

## 已知限制與未來雲端化延伸方向

- **目前設計邊界**：
  - 密碼規則為展示簡化版（≥4 字元），正式環境應加入複雜度政策與登入次數限制。
  - 自製 Markdown 渲染器僅支援常用語法（標題、粗體、清單、行內程式碼），不支援表格與圖片嵌入。
  - 尚未串接真實校內 LDAP / SSO，僅以種子帳號與角色切換模擬。
- **未來線上展示 / 雲端化串接規劃**：
  - **Python 託管直上**：可保留原版 Flask 程式直接部署於支援 Python WSGI 的平台（如 PythonAnywhere、Render、Fly.io）。
  - **邊緣運算 + 雲端 SQLite（Cloudflare Workers + D1）**：本專案 `models/db.py` 的 4 張 SQLite Schema、外鍵與索引與 Cloudflare D1 高度相容，未來若需零休眠公開展示，可將後端 API 轉寫為 Workers（例如 TypeScript + Hono）並改採非同步 D1 Binding，同時搭配 Cron Trigger 定時還原展示用種子資料。

---

## 參考資料

- [Flask 3.0 Documentation](https://flask.palletsprojects.com/)
- [Werkzeug Security Helpers](https://werkzeug.palletsprojects.com/en/stable/utils/#module-werkzeug.security)
- [Node.js Built-in Test Runner](https://nodejs.org/api/test.html)
- [Playwright Documentation](https://playwright.dev/)
- [Python `csv` Module](https://docs.python.org/3/library/csv.html)
- [MDN CSS Custom Properties](https://developer.mozilla.org/en-US/docs/Web/CSS/--*)
