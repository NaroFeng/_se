# 履歷問卷蒐集系統 (Resume Survey System)

> 現代軟體工程 · HW6 · 以 **FastAPI + 原生 SQLite3 + 原生前端** 打造的極簡可測試 Web 系統：填表 → 驗證 → UUID4 上傳大頭照 → 寫入 SQLite → 卡片列表免重整動態更新，並附 **Unit / Web API / E2E 三層自動化測試（43 函式 / 97 案例 / 94% 覆蓋率）**。

> 完整架構圖、詳細功能畫面導覽與專題說明請見外層 [HW06-/README.md](../README.md)。

---

## 一、快速開始（本機啟動）

```bash
cd resume-survey-app

# 安裝相依套件
python -m pip install -r requirements.txt
python -m playwright install chromium      # 僅執行 E2E 測試時需要

# 啟動本機伺服器
python -m uvicorn app.main:app --reload
```

| 網址 | 說明 |
|---|---|
| <http://127.0.0.1:8000/> | 履歷問卷填寫頁（左表單 + 右已提交卡片列表） |
| <http://127.0.0.1:8000/test-docs> | **測試架構、案例對照與互動式測試控制台專頁** |
| <http://127.0.0.1:8000/docs> | Swagger UI（FastAPI 自動產生之 API 文件） |

---

## 二、實機畫面預覽

| 首頁表單與動態卡片列表 | 互動式測試控制台（Live Web Runner） |
|---|---|
| ![成功提交與動態卡片列表](../docs/screenshots/03-home-submitted-cards.png) | ![互動式測試控制台](../docs/screenshots/05-test-docs-console.png) |

---

## 三、檔案結構

```text
resume-survey-app/
├── app/
│   ├── __init__.py
│   ├── main.py            # FastAPI 工廠 (create_app)、頁面與 API 路由、測試執行器
│   ├── database.py        # 原生 sqlite3 連線與 submissions 資料表操作
│   └── validators.py      # 零框架相依純函式驗證與 UUID4 安全檔名產生器
├── static/
│   ├── index.html         # 履歷問卷填寫與已提交卡片列表頁
│   └── test-docs.html     # 測試金字塔、互動控制台、43 函式案例對照表與執行指南
├── uploads/               # 存放上傳圖片（本機自動建立，僅保留 .gitkeep）
├── data/                  # 存放 SQLite 資料庫檔案 data/resume.db（不進版控）
├── tests/
│   ├── conftest.py        # Pytest fixtures（環境隔離、tmp_path 沙盒、Mock PNG、E2E live_server）
│   ├── test_unit.py       # Layer 1：單元測試（13 函式 / 67 案例）
│   ├── test_api.py        # Layer 2：Web API 測試（21 函式 / 21 案例）
│   └── test_e2e.py        # Layer 3：Playwright E2E 測試（9 函式 / 9 案例）
├── requirements.txt
└── README.md
```

---

## 四、API 規格

| 方法 | 路徑 | 說明 | 回應 |
|---|---|---|---|
| `GET` | `/` | 履歷問卷填寫頁 | `200` (`static/index.html`) |
| `GET` | `/test-docs` | 測試說明專頁（內含互動式測試控制台） | `200` (`static/test-docs.html`) |
| `POST` | `/api/submissions` | 送出履歷問卷（`multipart/form-data`） | `201` + 該筆資料 JSON |
| `GET` | `/api/submissions` | 取得所有履歷問卷（依 `id DESC` 最新在前） | `200` + JSON 陣列 |
| `POST` | `/api/run-tests` | **開發者工具**：在沙盒中執行指定測試套件 | `200` + 執行結果 JSON |

- `POST /api/submissions` 欄位：`name`、`email`、`role`、`experience_years`、`bio`（選填，預設 `""`）、`avatar`（檔案）。
- 商業規則驗證失敗回傳 `400 Bad Request`；必要欄位未提供回傳 `422 Unprocessable Entity`。

### `POST /api/run-tests`（開發者專用）

Request body：

```json
{ "suite": "unit" | "api" | "e2e" | "e2e_headed" | "all" }
```

| `suite` | 實際執行的指令 |
|---|---|
| `unit` | `python -m pytest -v --tb=short tests/test_unit.py` |
| `api` | `python -m pytest -v --tb=short tests/test_api.py` |
| `e2e` | `python -m pytest -v --tb=short tests/test_e2e.py` |
| `e2e_headed` | `python -m pytest -v --tb=short tests/test_e2e.py --headed --slowmo 500` |
| `all` | `python -m pytest -v --tb=short` |

回應欄位：`suite`、`command`、`returncode`、`passed`、`timed_out`、`duration_seconds`、`stdout`、`stderr`。

> ⚠️ 此端點會在專案根目錄啟動 `pytest` 子行程，屬於**開發工具**，正式環境請勿對外開放。
> 執行時子行程的 `RESUME_DB_PATH` / `RESUME_UPLOAD_DIR` 會被覆寫成一次性暫存資料夾，
> 並以 `RESUME_RUN_TESTS_ACTIVE=1` 攔截巢狀遞迴呼叫（回傳 `409 Conflict`）。

---

## 五、資料表 Schema 與驗證規則

### SQLite Schema（`app/database.py`）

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

### 純函式驗證（`app/validators.py`）

- `validate_email(email)`：單一 `@`、無空白、至少 2 碼 TLD。
- `validate_experience(years)`：嚴格 `int`（排除 `bool`），`0 <= years <= 50`。
- `validate_image_extension(filename)`：以最後一段副檔名比對白名單 `{.jpg, .jpeg, .png, .webp}`（不分大小寫）。
- `generate_safe_filename(original_filename)`：UUID4 取代主檔名並保留小寫副檔名（無副檔名兜底 `.bin`），防止路徑穿越與同名覆蓋。

---

## 六、自動化測試與實測結果

```bash
# 三層一次跑完（含覆蓋率）
python -m pytest -v --cov=app --cov-report=term-missing

# 分層執行
python -m pytest tests/test_unit.py -v     # Layer 1：純函式（67 cases）
python -m pytest tests/test_api.py  -v     # Layer 2：HTTP 契約（21 cases）
python -m pytest tests/test_e2e.py  -v     # Layer 3：Chromium 瀏覽器旅程（9 cases）
```

| 層級 | 測試檔 | 測試函式數 | 參數化案例數 | 依賴 DB | 依賴網路 | 實測結果 |
|---|---|---:|---:|---|---|---|
| Unit | `tests/test_unit.py` | 13 | 67 | 否 | 否 | ✅ 67/67 |
| Web API | `tests/test_api.py` | 21 | 21 | 是（沙盒 DB） | 否（in-process） | ✅ 21/21 |
| E2E | `tests/test_e2e.py` | 9 | 9 | 是（沙盒 DB） | 是（僅 `127.0.0.1`） | ✅ 9/9 |

> 實測統計：**97 passed, 0 failed**，後端 `app/` 整體語句覆蓋率 **94%**（`database.py`、`validators.py` 皆 100%）。詳細案例對照表與互動式執行器請見 <http://127.0.0.1:8000/test-docs>。

![三層自動化測試實測報告](../docs/screenshots/07-pytest-results.png)

### 測試隔離機制

- API 測試透過 `tmp_path` fixture 取得獨立的沙盒 DB 與上傳目錄。
- E2E 測試透過 `tmp_path_factory` 啟動獨立 `uvicorn` 子行程，以 `RESUME_DB_PATH` / `RESUME_UPLOAD_DIR` 指向沙盒。
- `conftest.py` 在 `import app.main` **之前**設定環境變數，確保模組初始化不碰正式路徑。
- `POST /api/run-tests` 另以 `tempfile.TemporaryDirectory()` 隔離子行程儲存路徑，執行後自動清除。

---

## 七、技術棧

| 層級 | 技術 |
|---|---|
| 前端 | HTML5 / Tailwind CSS (CDN + 內建離線備援樣式) / 原生 JavaScript (Fetch API) |
| 後端 | Python 3.10+ / FastAPI / Uvicorn / `python-multipart` / 原生 `sqlite3` |
| 測試 | pytest / httpx (`TestClient`) / Playwright (`pytest-playwright`) / `pytest-cov` |

---

## License

本專案為課程作業，僅供學習與研究用途。
