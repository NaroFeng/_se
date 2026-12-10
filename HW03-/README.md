# HW3 — SynapseBrain：個人情境編譯器與本機記憶圖譜

> 現代軟體工程 · HW3 · 以 **Python FastAPI + SQLite + 原生 ES Modules / Force-Graph + 本機 Ollama（選用）** 打造的單使用者個人知識圖譜系統，實現「圖譜建模 → 情境編譯 → AI 回寫 → 事件驅動權重衰減」完整記憶閉環。

> **開源與展示說明**：本專案為包含 **Python FastAPI 後端 API**、**SSE 即時串流**、**本機 SQLite 資料庫**與選用 **本機 Ollama LLM 串接** 的全端應用程式，非純靜態網站（因此未直接部署至僅支援靜態檔案的 GitHub Pages）。本文件提供完整的實機畫面截圖、系統串接架構與 38 項自動化測試實測結果，並完整保留原始本機開源啟動流程（於 `synapse-brain/` 執行 `python main.py` 即可自動偵測空閒埠並於本機啟動體驗）。

🔙 [回首頁](../)

---

## 目錄

- [作業概述與學習目標](#作業概述與學習目標)
- [技術棧](#技術棧)
- [系統架構與前後端串接邏輯](#系統架構與前後端串接邏輯)
- [功能畫面展示與講解導覽](#功能畫面展示與講解導覽)
- [自動化測試項目與實測結果](#自動化測試項目與實測結果)
- [快速啟動（保留原始本機啟動邏輯）](#快速啟動保留原始本機啟動邏輯)
- [檔案結構與資料表設計](#檔案結構與資料表設計)
- [REST API 一覽](#rest-api-一覽)
- [設計取捨、已知限制與延伸方向](#設計取捨已知限制與延伸方向)
- [參考資料](#參考資料)

---

## 作業概述與學習目標

### 核心問題與三段記憶閉環

每一個外部或本機 LLM 在新對話開始時都是失憶的。使用者希望 Gemini / Claude / ChatGPT 或本機模型理解自己正在進行的專案、核心技能、偏好與硬性規則，卻不該每次手動複製貼上冗長的系統提示。**SynapseBrain** 將個人長期記憶拆成三段閉環：

| 階段 | 做法 | 對應模組 |
|---|---|---|
| **① 圖譜（Graph）** | 將主題（`topic`）、技能（`skill`）、人格（`persona`）與規則（`rule`）存成帶權重 `[0.1, 10.0]` 的節點與語意連線，持久化於本機 SQLite | `database.py` |
| **② 編譯（Compile）** | 依權重與焦點節點（含 1-hop 鄰居釘選）將最相關的 Top-N 記憶編譯為結構化系統提示，並附上標準化回寫協議 | `compiler.py` |
| **③ 回寫（Ingest）** | 解析外部 AI 回覆（或本機 Ollama 聊天後的第二輪記憶萃取）產出的 `brain-update` JSON，自動新增節點、加權、建立關聯並對未觸及的舊知識進行微幅衰減 | `compiler.py` + `database.py` + `main.py` |

### 學習目標

1. 實踐 **「記憶不是塞給模型，而是編譯給模型」**：將非結構化圖譜轉為具優先順序、數量上限、關聯閉包與約束條款的系統提示。
2. 練習 **防禦性 LLM 輸出解析**：實測 8B 小模型常忽略自訂程式碼區塊標籤或夾帶英文前言，解析器須同時支援自訂標籤、`json` / 無標籤 fenced block、以及 Ollama `format: "json"` 裸 JSON，同時排除無關程式碼區塊與重複寫入。
3. 設計 **事件驅動權重衰減（Event-driven Decay）**：不仰賴背景排程，只在加權或匯入事件發生時讓其他 `topic` / `skill` 淡出（`× 0.98`，下限 `0.1`），並保護 `persona` / `rule` 永不衰減。
4. 實作 **SSE 即時串流與 Best-effort 記憶萃取**：回覆結束後的記憶萃取執行於獨立 `asyncio.Task`、具獨立逾時與 `busy` 心跳幀，失敗絕不破壞已送達的對話回覆。
5. 掌握 **動態埠掃描與單一真相來源**：自動掃描 `8800–8820` 空閒埠並將實際埠號寫入 `.port`，免除與 Ollama / Docker / WSL 撞埠問題。
6. 練習 **SQLite 外鍵串聯刪除（`ON DELETE CASCADE`）**、鎖等待（`busy_timeout=5000`）與自我修復式 Schema 初始化。

---

## 技術棧

- **後端**：Python 3.10+、FastAPI（`>=0.110`）、Uvicorn（`>=0.29`）、Pydantic v2、`httpx`（`>=0.27`，非同步呼叫 Ollama 與串流轉發）、SQLite（標準庫 `sqlite3`）
- **核心引擎**：`compiler.py`（純 Python 標準庫 `json` / `re`，透過函式依賴注入與 SQLite 解耦）
- **前端**：原生 Vanilla JS（ES Modules、零建置、不需 `npm`）、CSS Variables 深色介面、本地內嵌 [`force-graph.min.js`](synapse-brain/static/force-graph.min.js)（`vasturiano/force-graph` v1.52.0，離線可用，遺失時退回 unpkg CDN）
- **本機 LLM（選用）**：Ollama（預設 `http://localhost:11434`、`llama3:8b`），未連線時自動降級為繁中示範回覆
- **測試**：`pytest`（`>=8.0`）+ FastAPI `TestClient` + `tmp_path` 沙盒隔離資料庫（共 38 項測試函式）

> 設計原則：不依賴外部資料庫伺服器、Docker 或前端打包工具，下載後即可於本機單行指令啟動，即使未安裝 Ollama 也能完整使用圖譜管理、Prompt 編譯、匯入同步與斜線指令功能。

---

## 系統架構與前後端串接邏輯

### 1. 系統模組分層架構

```mermaid
flowchart LR
    subgraph Browser["前端瀏覽器 (零建置 ES Modules + Force-Graph v1.52.0)"]
        Canvas["2D 力導向畫布<br/>#network · paintNode · computeRoles"]
        Card["節點詳情卡片<br/>#node-card (+加權 / 刪除)"]
        Tabs["右側三頁籤面板<br/>編譯 Prompt · 匯入同步 · 聊天 / 指令"]
        ApiClient["Fetch + SSE Reader<br/>app.js (相對路徑 /api/*)"]
    end

    subgraph FastAPI["後端 FastAPI 應用 (main.py)"]
        GraphAPI["圖譜與種子路由<br/>/api/graph · /api/nodes · /api/edges · /api/seed-demo"]
        CompileAPI["編譯與回寫路由<br/>/api/compile-prompt · /api/ingest"]
        ChatAPI["聊天與健康檢查路由<br/>/api/local-chat · /api/local-chat-stream · /api/health"]
        PortMgr["動態埠與生命週期<br/>resolve_port (8800-8820) · .port · lifespan"]
    end

    subgraph Core["核心與資料層"]
        Compiler["情境編譯與解析引擎 (compiler.py)<br/>compile_prompt · extract_brain_updates · apply_ingest"]
        DBLayer["SQLite 存取層 (database.py)<br/>CRUD · decay_others · seed_demo · FK Cascade"]
    end

    SQLite[("SQLite<br/>synapse.db")]
    Ollama["本機 Ollama (選用)<br/>localhost:11434<br/>/api/generate · /api/version · /api/tags"]

    Canvas --> ApiClient
    Card --> ApiClient
    Tabs --> ApiClient
    ApiClient -- "JSON REST /api/*" --> GraphAPI
    ApiClient -- "JSON REST /api/*" --> CompileAPI
    ApiClient -- "SSE text/event-stream" --> ChatAPI
    GraphAPI --> DBLayer
    CompileAPI --> Compiler
    CompileAPI --> DBLayer
    ChatAPI --> Compiler
    ChatAPI --> DBLayer
    ChatAPI -- "httpx AsyncClient (timeout / stream / format=json)" --> Ollama
    Compiler -. "依賴注入 callback" .-> DBLayer
    DBLayer --> SQLite
```

### 2. 本機聊天 SSE 串流與 Best-effort 記憶萃取流程

```mermaid
sequenceDiagram
    participant U as 前端 (app.js)
    participant S as FastAPI (/api/local-chat-stream)
    participant O as Ollama (/api/generate)
    participant C as compiler.py & database.py

    U->>S: POST { message, remember: true }
    S->>C: 讀取 Top-N 記憶節點與規則 (_build_chat_system)
    S->>O: stream=true + system(人設+記憶) + prompt
    alt Ollama 正常串流
        loop 逐行讀取 NDJSON
            O-->>S: {"response": token, "done": false}
            S-->>U: data: {"token": "..."}
        end
        S->>S: asyncio.create_task(_extract_memory)
        loop 每 EXTRACT_KEEPALIVE 秒 (預設 10s)
            S-->>U: data: {"busy": "正在整理記憶…"}
        end
        S->>O: format="json", temperature=0.1, num_predict=400
        O-->>S: 結構化 JSON 回應
        S->>C: apply_ingest(..., decay_fn=_decay_excluding)
        C-->>S: { blocks_found, new_nodes, boosted_nodes, new_edges, decayed_nodes, graph }
        S-->>U: data: {"done": true, "mock": false, "memory": {...}}
        U->>U: 即時重繪 Force-Graph 畫布
    else Ollama 未連線 / 模型缺失 / HTTP 錯誤
        S-->>U: data: {"token": "【示範回覆 — ...】"}
        S-->>U: data: {"done": true, "mock": true, "memory": null}
    end
```

### 3. 核心串接與設計邏輯（講解重點）

1. **情境編譯器（`compiler.py::compile_prompt`）**
   - 將所有節點依 `weight` 由高到低排序；若指定 `focus_topic`，會將該節點與其 **1-hop 相鄰節點**（鄰居間依權重排序）釘選至最前方，再與其餘節點去重合併並截斷至 `limit`（預設 `8`，夾在 `1–50`）。
   - 只輸出「兩端皆在選中集合內」的關聯邊，避免提示詞出現指向未知節點的幽靈連線。
   - 產出四段式系統提示：`Active Memory Nodes` → `Known Relations` → `Constraint Instructions` → `Ingestion Protocol (IMPORTANT)`（明訂 ` ```brain-update ` JSON Schema）。

2. **防禦性 `brain-update` 解析引擎（`compiler.py::extract_brain_updates` & `apply_ingest`）**
   - 掃描全部 fenced code block，僅針對標籤屬於 `{空, json, brain-update, brainupdate, brain_update}` 的區塊嘗試解析，避免誤吞一般程式碼範例（如 ` ```python `）。
   - 同步掃描整段回應以支援 Ollama `format: "json"` 輸出的裸 JSON 或附帶前言文字的 JSON，並驗證至少包含 `new_nodes` / `boost_nodes` / `new_edges` 之一且值為 `list`。
   - 透過正規化 JSON 字串去重，確保同一份 payload 不會被 fenced 與整段掃描重複寫入；若完全解析不到，後端 `_extract_memory()` 會將模型原始輸出（經 `_dump_raw` 截斷）印至終端機以便診斷。
   - `compiler.py` 僅匯入標準庫，透過 `upsert_node_fn` / `boost_node_fn` / `add_edge_fn` / `decay_fn` 依賴注入操作資料層，單元測試無需啟動 FastAPI。

3. **事件驅動權重衰減（`database.py::decay_others`）**
   - 每當節點透過 `POST /api/nodes/{id}/boost` 手動加權，或透過 `apply_ingest` 寫入/加權記憶時，未在本事件中被觸及的 `topic` / `skill` 節點權重會以一行 SQL 乘上 `0.98`（四捨五入至小數第 3 位，地板值 `0.1`）。
   - `persona` 與 `rule` 排除於衰減之外，確保核心人設與硬約束不會因近期未提及而淡出；整輪 ingest 只觸發一次衰減，避免單次匯入多個節點造成連乘過度扣減。

4. **前端 Force-Graph 自動角色判定與互動（`static/app.js`）**
   - 內嵌 `force-graph.min.js`（v1.52.0），連線至相對路徑 `/api/graph`，不需寫死埠號。
   - `computeRoles()` 依節點連線度（`degree >= 2`）或權重（`weight >= 2.5`）自動區分**主節點（Hub）**與單一依附連線的**衛星節點（Satellite）**，動態調整節點半徑比例（`1.0` / `0.75` / `0.9`）與彈簧長度（`110` vs `48`）。
   - 支援滑鼠懸停 1-hop 鄰居高亮（其餘節點半透明）、方向性流動粒子動畫（`depends_on` 3 顆粒子、其餘 1 顆）、點擊節點彈出左下詳情卡片執行 `+ 加權` 與 `刪除`、以及右側頁籤三種工作流。

5. **動態埠與自我修復式資料庫初始化（`main.py` & `database.py`）**
   - 啟動時 `resolve_port()` 從 `SYNAPSE_PORT`（預設 `8800`）掃描最多 21 個埠（`8800–8820`），探測時刻意不啟用 `SO_REUSEADDR` 以防 Windows 誤判已占用埠，綁定後寫入 `.port` 並於結束時透過 `finally` 清除。
   - `database.py::get_connection()` 每次建立連線皆開啟 `PRAGMA foreign_keys = ON`、`PRAGMA busy_timeout = 5000` 並執行 `CREATE TABLE IF NOT EXISTS`，即使執行期間刪除或更換資料庫檔案也能自動修復不回 500。

---

## 功能畫面展示與講解導覽

### 1. 初始畫面與 2D 力導向記憶圖譜
> **講解重點**：首次啟動若資料庫為空，`seed_if_empty()` 會自動寫入 11 個示範節點與 12 條語意連線（涵蓋 `主題`、`技能`、`人格`、`規則` 四類）。畫布上方工具列顯示重新整理、載入範例與即時統計（主節點 / 衛星數），右上角浮動圖例與畫布區明確分離不重疊，節點依權重決定大小並呈現霓虹光暈與方向粒子流。

![初始畫面與力導向記憶圖譜](docs/screenshots/01-overview-graph.png)

---

### 2. 節點點擊選中、詳情卡片與 `+ 加權`（事件驅動衰減）
> **講解重點**：直接點擊畫布上的任一節點（圖中為 `LLM 應用`），節點外圍會出現白色選中光環，左下角彈出 `#node-card` 顯示 `id`、分類、權重與摘要；點擊 `+ 加權` 呼叫 `POST /api/nodes/llm-apps/boost` 後，權重即時由 `2.2` 提升至 `2.7`（上限 `10.0`），並同時觸發其餘 `topic` / `skill` 節點 `× 0.98` 微幅淡出（`persona` 與 `rule` 保持不動）。

![節點詳情卡片與加權](docs/screenshots/02-node-card-boost.png)

---

### 3. 編譯 Prompt 頁籤（焦點節點 + 1-hop 鄰居釘選）
> **講解重點**：在右側「編譯 Prompt」頁籤選擇焦點節點（例如 `FastAPI`）與節點上限（`8`），點擊「產生外部 Prompt」呼叫 `POST /api/compile-prompt`。編譯器會將 `FastAPI` 與其 1-hop 鄰居（`Python`、`Docker`、`系統設計` 等）釘選在 `Active Memory Nodes` 最前面，並自動組出 `Known Relations`、`Constraint Instructions` 與 `Ingestion Protocol`，點「複製到剪貼簿」即可貼給 Gemini / Claude。

![編譯 Prompt 頁籤](docs/screenshots/03-compile-prompt.png)

---

### 4. 匯入同步頁籤（`brain-update` JSON 回寫與畫布即時生長）
> **講解重點**：切換至「匯入同步」頁籤，將外部 AI 附帶 ` ```brain-update ` 區塊的回覆貼入並點擊「同步到大腦」（呼叫 `POST /api/ingest`）。下方回報區塊清楚列出找到的區塊數、新增節點（`kubernetes`）、加權節點（`docker`）與新增連線（`kubernetes->docker [depends_on]`），左側圖譜即時增長為 `12 個節點 · 13 條連線` 並於畫布左上呈現新節點連線。

![匯入同步頁籤](docs/screenshots/04-ingest-sync.png)

---

### 5. 聊天 / 指令頁籤（斜線指令操作 + 本機 SSE 聊天降級）
> **講解重點**：在「聊天 / 指令」頁籤可直接以斜線指令快速維護圖譜：依序執行 `/add graphql skill 宣告式 API 查詢語言`、`/connect graphql fastapi relates_to` 與 `/boost python` 後，畫布即時更新為 `13 個節點 · 14 條連線`（並可見 `python` 權重為經過前面事件衰減後加權的 `2.901`）；輸入一般自然語言對話時，系統會透過 `/api/local-chat-stream` 串流本機 Ollama，若本機未啟動 Ollama 則顯示明確狀態並優雅降級為繁中示範回覆。

![聊天與斜線指令頁籤](docs/screenshots/05-chat-commands.png)

---

## 自動化測試項目與實測結果

本專案所有自動化測試位於 `synapse-brain/tests/test_brain.py`，共 **38 個測試函式**，全程使用 `pytest` `tmp_path` 沙盒資料庫與 mock `httpx` client，**不修改正式 `synapse.db` 且不依賴外部網路或實機 Ollama**：

![自動化測試執行結果](docs/screenshots/06-test-results.png)

### 測試模組清冊

| 測試分類 | 涵蓋測試函式 | 數量 | 驗證重點 | 實測結果 |
|---|---|---:|---|---|
| **圖譜 CRUD 與 SQLite 設定** | `test_node_crud_and_boost`、`test_edge_crud_and_cascade`、`test_busy_timeout_set`、`test_seed_demo_idempotent_and_linked` | 4 | 節點增刪改查與權重 `[0.1, 10.0]` 夾限、外鍵 `ON DELETE CASCADE` 串聯刪除、`busy_timeout=5000`、範例資料冪等性 | ✅ 4/4 |
| **情境編譯器** | `test_compile_prompt_selects_top_weights`、`test_compile_prompt_focus_pins_neighbours`、`test_chat_memory_context_includes_rules` | 3 | 依權重取 Top-N、焦點節點與 1-hop 鄰居釘選、系統提示注入規則區段與 `brain-update` 協議 | ✅ 3/3 |
| **防禦性 Ingest 解析** | `test_ingest_valid_block`、`test_ingest_malformed_and_unknown_boost`、`test_ingest_tolerates_models_that_drop_the_fence_tag`、`test_ingest_ignores_unrelated_code_fences`、`test_ingest_accepts_bare_json_from_json_mode`、`test_ingest_accepts_bare_json_with_preamble_and_no_duplicates`、`test_bare_and_fenced_forms_do_not_double_count` | 7 | 合法區塊套用、損毀 JSON / 不存在節點容錯回報、無標籤 fence、排除 `python` 程式碼區塊、裸 JSON 與前言容錯、去重不重複寫入 | ✅ 7/7 |
| **事件驅動權重衰減** | `test_decay_only_hits_topic_and_skill`、`test_decay_repeats_and_never_below_floor`、`test_ingest_calls_decay_once_with_touched_ids` | 3 | 只衰減 `topic` / `skill`（保護 `persona` / `rule`）、連乘不低於下限 `0.1`、單次 ingest 僅衰減一次 | ✅ 3/3 |
| **FastAPI 端點整合** | `test_api_endpoints_with_isolated_db`、`test_seed_demo_endpoint` | 2 | `/api/nodes`、`/api/edges`、`/api/nodes/{id}/boost`、`/api/compile-prompt`、`/api/ingest`、`/api/graph`、`/api/seed-demo` 完整閉環 | ✅ 2/2 |
| **本機聊天、SSE 串流與記憶萃取** | `test_local_chat_memory_writeback`、`test_local_chat_model_missing_message`、`test_local_chat_stream_tokens_and_memory`、`test_local_chat_stream_model_missing`、`test_extraction_prompt_constrains_relations`、`test_lang_suffix_appended`、`test_unload_after_chat_flag`、`test_stream_survives_extraction_failure`、`test_stream_emits_keepalive_during_extraction`、`test_extract_memory_never_raises`、`test_json_mode_is_requested_for_extraction`、`test_raw_output_logged_when_nothing_parsed`、`test_dump_raw_truncates_but_says_so`、`test_timeout_is_not_misreported_as_unreachable`、`test_unreachable_keeps_exception_type` | 15 | 兩階段聊天＋萃取、SSE token 與 `busy` 心跳幀、萃取失敗不中斷串流、`format="json"` 與 `num_predict` 參數、原始輸出日誌、4 種 Ollama 錯誤分類、`OLLAMA_UNLOAD_AFTER_CHAT` | ✅ 15/15 |
| **動態埠與 Ollama 探測** | `test_probe_ollama_unreachable_without_server`、`test_ensure_ollama_skipped_without_binary`、`test_resolve_port_skips_occupied`、`test_port_file_roundtrip` | 4 | Ollama 不可達與缺執行檔保護、動態埠跳過已占用埠與壞值退回、`.port` 讀寫與清理 | ✅ 4/4 |

> **實測統計**（Python 3.14.4 · pytest 8.3.2）：**38 passed, 0 failed**（耗時 `7.81s`；1 筆 warning 為 Starlette `TestClient` 對 `httpx` 的上游棄用提示，不影響功能）。

### 執行測試指令

```powershell
cd HW03-\synapse-brain
python -m pytest -v
```

> 建議一律使用 `python -m pytest`，避免多版本 Python 環境下指令與套件版本不一致。

---

## 快速啟動（保留原始本機啟動邏輯）

### 1. 安裝依賴並啟動伺服器

```powershell
# Windows PowerShell（macOS / Linux 請將反斜線改為正斜線）
cd HW03-\synapse-brain
python -m pip install -r requirements.txt
python main.py
```

啟動後終端機會顯示實際綁定的網址與 `.port` 紀錄（預設為 `http://127.0.0.1:8800`，若被占用會自動往後遞增至 `8820`）：

```text
[synapse] SynapseBrain 啟動於 http://127.0.0.1:8800  (port 記錄於 .port)
```

開啟瀏覽器訪問該網址即可操作圖譜介面，互動式 OpenAPI 文件位於 `http://127.0.0.1:<port>/docs`。

### 2. Smoke Test（透過 `.port` 自動取得埠號）

```powershell
$port = Get-Content .port
Invoke-RestMethod "http://127.0.0.1:$port/api/health"
Invoke-RestMethod "http://127.0.0.1:$port/api/graph"
```

### 3. 選用：啟用本機 Ollama 聊天與自動記憶萃取

未安裝或未啟動 Ollama 時，系統仍可完整使用圖譜管理、Prompt 編譯、匯入同步與斜線指令，聊天則優雅回傳示範訊息。若欲啟用真實本機對話：

```powershell
ollama serve
ollama pull llama3:8b
# 如本機 CPU 跑 8B 較慢，可改用較輕量模型：
# $env:OLLAMA_MODEL="qwen2.5:1.5b"
```

### 4. 環境變數設定一覽

| 變數 | 預設值 | 用途 |
|---|---|---|
| `SYNAPSE_PORT` | `8800` | 起始 port，被占用時自動遞增掃描（最多 `+20`，即 `8800–8820`） |
| `SYNAPSE_DB` | `./synapse.db` | SQLite 資料庫檔案路徑 |
| `OLLAMA_URL` | `http://localhost:11434` | Ollama API 基底網址 |
| `OLLAMA_MODEL` | `llama3:8b` | 本機模型名稱標籤 |
| `OLLAMA_AUTOSTART` | `1` | `1`＝啟動時若連不上自動執行 `ollama serve`；`0`＝不自動啟動 |
| `OLLAMA_AUTOPULL` | `0` | `1`＝缺少模型時於背景執行 `ollama pull`；`0`＝僅提示指令 |
| `OLLAMA_UNLOAD_AFTER_CHAT` | `0` | `1`＝每次對話完成後以 `keep_alive: 0` 卸載模型釋放記憶體 |
| `OLLAMA_TEMPERATURE` | `0.3` | 對話抽樣溫度（夾於 `0.0–2.0`） |
| `OLLAMA_SYSTEM` | 內建繁中人設 | 覆寫聊天預設系統人設提示詞 |
| `CHAT_MEMORY_LIMIT` | `8` | 每次本機聊天自動注入系統提示的最高權重節點數（上限 `20`） |
| `EXTRACT_TIMEOUT` | `180` | 對話後記憶萃取階段獨立逾時秒數 |
| `EXTRACT_MAX_TOKENS` | `400` | 記憶萃取階段 `num_predict` token 上限 |
| `EXTRACT_KEEPALIVE` | `10` | 記憶萃取期間每幾秒送一次 `{"busy": "正在整理記憶…"}` SSE 心跳幀 |

### 5. 前端斜線指令速查

| 指令 | 說明 | 範例 |
|---|---|---|
| `/add <id> <分類> <摘要…>` | 新增／更新節點（分類：`topic` / `skill` / `persona` / `rule`） | `/add graphql skill 宣告式 API 查詢語言` |
| `/boost <id>` | 幫既有節點加權 `+0.5`（並觸發其餘節點衰減） | `/boost python` |
| `/connect <來源> <目標> <關係>` | 建立兩節點間的語意連線（預設 `related_to`） | `/connect graphql fastapi relates_to` |

---

## 檔案結構與資料表設計

### 檔案結構

```text
HW03-/
├── README.md                          # 本檔案（HW3 完整說明與實機畫面導覽）
├── docs/
│   └── screenshots/                   # 實機操作與 pytest 驗證截圖 (01 ~ 06)
└── synapse-brain/
    ├── main.py                        # FastAPI 伺服器、REST/SSE 路由、動態埠、Ollama 整合與記憶萃取
    ├── database.py                    # SQLite Schema、CRUD、事件驅動衰減、範例種子資料
    ├── compiler.py                    # compile_prompt + 防禦性 brain-update 解析與寫回引擎
    ├── requirements.txt               # Python 依賴（fastapi, uvicorn, httpx, pytest）
    ├── README.md                      # 專案層級英文快速參考文件
    ├── static/
    │   ├── index.html                 # 單頁雙欄介面（圖譜畫布 + 三頁籤控制面板）
    │   ├── app.js                     # 原生 ES Module（Force-Graph 繪製、角色判定、SSE 與指令解析）
    │   ├── style.css                  # 深色主題樣式（CSS Variables + 響應式斷點 900px）
    │   └── force-graph.min.js         # 本地內嵌 2D 力導向圖函式庫（v1.52.0，離線優先）
    └── tests/
        ├── __init__.py
        └── test_brain.py              # 38 個 pytest 自動化測試函式
```

### SQLite 資料表 Schema（`database.py`）

```sql
CREATE TABLE IF NOT EXISTS nodes (
    id         TEXT PRIMARY KEY,
    label      TEXT NOT NULL,
    category   TEXT DEFAULT 'topic',   -- topic | skill | persona | rule
    weight     REAL DEFAULT 1.0,       -- 權重，自動夾限於 [0.1, 10.0]
    summary    TEXT DEFAULT '',
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS edges (
    id       INTEGER PRIMARY KEY AUTOINCREMENT,
    source   TEXT NOT NULL,
    target   TEXT NOT NULL,
    relation TEXT DEFAULT 'related_to',
    strength REAL DEFAULT 1.0,
    FOREIGN KEY(source) REFERENCES nodes(id) ON DELETE CASCADE,
    FOREIGN KEY(target) REFERENCES nodes(id) ON DELETE CASCADE,
    UNIQUE(source, target, relation)
);
```

### 節點分類與衰減規則

| 類別 | 畫布代表色 | 意義 | 是否參與事件衰減（`× 0.98`） |
|---|---|---|---|
| `topic` | `#5aa2ff`（藍） | 正在進行或關注的主題 | ✅ 會（下限 `0.1`） |
| `skill` | `#43d39a`（綠） | 技能與工具能力 | ✅ 會（下限 `0.1`） |
| `persona` | `#b78cff`（紫） | 穩定的人格特質與互動風格 | ❌ 永不衰減 |
| `rule` | `#ffb454`（橘） | 硬性規則與必須遵守的限制 | ❌ 永不衰減 |

---

## REST API 一覽

完整 OpenAPI 互動文件於啟動後可訪問 `http://127.0.0.1:<port>/docs`。

| Method | Path | Request Body / Query | 說明 |
|---|---|---|---|
| `GET` | `/` | — | 回傳前端單頁應用 `static/index.html` |
| `GET` | `/api/health` | — | 回傳服務狀態與 Ollama 可達性、版本、模型是否已下載、自動啟動/下載狀態 |
| `GET` | `/api/graph` | — | 回傳 `{ nodes, edges }` 供前端 Force-Graph 繪製 |
| `POST` | `/api/nodes` | `{ id, label?, category?, weight?, summary? }` | 新增或更新節點（Upsert，HTTP `201`） |
| `POST` | `/api/nodes/{node_id}/boost` | `?amount=0.5` | 節點加權（夾限 `0.1–10.0`）並觸發其餘 `topic`/`skill` 衰減 |
| `DELETE` | `/api/nodes/{node_id}` | — | 刪除節點並串聯刪除所有相鄰連線 |
| `POST` | `/api/edges` | `{ source, target, relation?, strength? }` | 建立或更新兩節點間的語意連線（端點皆須存在，HTTP `201`） |
| `POST` | `/api/seed-demo` | — | 冪等寫入 11 個節點與 12 條連線的範例圖譜並回傳最新圖譜 |
| `POST` | `/api/compile-prompt` | `{ focus_topic?, limit? }` | 編譯外部 AI 系統提示，回傳 `{ prompt, focus_topic, node_ids, count }` |
| `POST` | `/api/ingest` | `{ text }` | 解析 `brain-update` 區塊或裸 JSON 並寫回 SQLite，回傳同步摘要與最新 `graph` |
| `POST` | `/api/local-chat` | `{ message, remember? }` | 非串流本機聊天（自動注入記憶、可選二段萃取，連不上 Ollama 時回示範回覆） |
| `POST` | `/api/local-chat-stream` | `{ message, remember? }` | SSE 逐字串流聊天；依序推送 `token`、`busy`（萃取心跳）與含 `memory` 的 `done` 幀 |

### SSE 串流幀格式（`/api/local-chat-stream`）

| Frame | 意義 |
|---|---|
| `data: {"token": "..."}` | 回覆的一段文字 token（或降級示範訊息） |
| `data: {"busy": "正在整理記憶…"}` | 主回覆已完成，記憶萃取仍在背景執行中的心跳幀 |
| `data: {"done": true, "mock": false, "memory": {...}, "model": "..."}` | 結束幀；`memory` 包含 `blocks_found`、`new_nodes`、`boosted_nodes`、`new_edges`、`decayed_nodes`、`errors`（或失敗時的 `error`） |

### `brain-update` 回寫格式

```json
{
  "new_nodes": [
    {"id": "kubernetes", "label": "Kubernetes", "category": "skill", "summary": "容器編排平台", "weight": 1.8}
  ],
  "boost_nodes": ["docker"],
  "new_edges": [
    {"source": "kubernetes", "target": "docker", "relation": "depends_on"}
  ]
}
```

---

## 設計取捨、已知限制與延伸方向

### 關鍵設計取捨（奧卡姆剃刀）

| 決策 | 理由 |
|---|---|
| **SQLite 而非向量資料庫** | 單使用者記憶圖譜規模精簡，需要的是「可解釋的權重排序與明確關聯」，不需維運額外向量服務 |
| **前端零建置 + 本地內嵌 Force-Graph** | 零 `npm` 建置負擔，離線環境也能正常繪圖，檔案遺失時才自動退回 CDN |
| **事件驅動衰減而非背景排程** | 無常駐執行緒與資源空轉，衰減行為可預測且易於單元測試 |
| **`compiler.py` 僅用標準庫 + 依賴注入** | 與資料庫與網頁框架完全解耦，防止循環相依並簡化單元測試 |
| **獨立萃取 Task + 錯誤分類** | 清楚區分 `unreachable`、`timeout`、`model_missing`、`http_error`，避免誤導排查方向 |

### 已知限制與延伸方向

- **目前設計邊界**：
  - 單使用者本機應用，未包含多帳號登入與權限隔離。
  - 本機 CPU 執行 `llama3:8b` 推論速度較慢（每輪回覆與萃取各約 1–3 分鐘），實務上可透過 `OLLAMA_MODEL` 改用輕量模型（如 `qwen2.5:1.5b`）或搭配外部雲端 AI 的編譯 / 回寫閉環使用。
  - 目前尚未在 UI 提供節點文字搜尋過濾與圖譜匯出/匯入備份按鈕。
- **後續可延伸方向**：
  - **語意混合檢索**：為 `summary` 加上輕量 embedding，召回「權重已淡出但與當前提問高度相關」的歷史節點。
  - **主模型 / 萃取模型分離**：讓聊天與結構化 JSON 萃取各自指定不同模型，加速記憶寫回。
  - **JSON / Markdown 大腦匯出入與時間軸**：利用 `updated_at` 呈現記憶演化歷程，並支援跨裝置攜帶備份。

---

## 參考資料

- [FastAPI Official Documentation](https://fastapi.tiangolo.com/)
- [Testing FastAPI (TestClient)](https://fastapi.tiangolo.com/tutorial/testing/)
- [SQLite Documentation](https://sqlite.org/docs.html)
- [Ollama API & Documentation](https://github.com/ollama/ollama)
- [vasturiano/force-graph (2D Canvas Force-Directed Graph)](https://github.com/vasturiano/force-graph)
- [pytest Documentation](https://docs.pytest.org/)
