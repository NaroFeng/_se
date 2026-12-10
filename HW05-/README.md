# ROS 2 跨樓層巡檢機器人監控後台系統

> 現代軟體工程 · HW5 · 以 **ROS 2 Humble + FastAPI + PostgreSQL 15 + Nginx + 原生 Vanilla JS** 打造的微服務架構，讓自主移動機器人（AMR）能自主搭電梯跨樓層巡檢，並整合「中央大腦線上參數自適應學習」、硬體抽象層（HAL）、雲邊分離部署與 Digital Twin 仿真環境。

> **開源與展示說明**：本專案為包含 **Docker 多容器微服務**（PostgreSQL 15、FastAPI、ROS 2 Humble Bridge / FSM、Nginx 反向代理）的全端機器人監控系統，非純靜態網站（因此未直接部署至僅支援靜態檔案的 GitHub Pages）。本文件提供完整系統架構、資料流與程式碼對應說明、實機介面預覽截圖與本機實測驗證紀錄，並完整保留原始開源 `docker-compose.yml`（標準 4 容器）與 `docker-compose.edge.yml`（車載邊緣端）啟動流程。
>
> 專案實作位於 [`ros2-elevator-monitor/`](ros2-elevator-monitor/)，亦可搭配閱讀內層技術文件 [`ros2-elevator-monitor/README.md`](ros2-elevator-monitor/README.md)。

---

## 目錄

- [學習目標與迭代路線圖](#學習目標與迭代路線圖)
- [技術棧](#技術棧)
- [系統架構與資料流串接規劃](#系統架構與資料流串接規劃)
- [核心模組與業務邏輯](#核心模組與業務邏輯)
- [介面與架構導覽（實機預覽截圖）](#介面與架構導覽實機預覽截圖)
- [現有驗證腳本與實測結果](#現有驗證腳本與實測結果)
- [快速啟動（標準模式與 Edge 模式）](#快速啟動標準模式與-edge-模式)
- [檔案結構](#檔案結構)
- [API、Bridge REST 與 ROS 2 Topic 一覽](#apibridge-rest-與-ros-2-topic-一覽)
- [已知限制與未來延伸方向](#已知限制與未來延伸方向)

---

## 學習目標與迭代路線圖

1. 實踐 **Docker 多容器微服務架構**與 Nginx 反向代理（同時代理 HTTP REST 與 WebSocket 長連線），達成服務職責拆分與鬆耦合通訊。
2. 以 **有限狀態機（FSM）** 建模跨樓層搭電梯巡檢流程，並建立事件驅動的 PostgreSQL 稽核日誌。
3. 設計 **中央大腦（Central Brain）線上參數自適應閉環**：跨機台共享樓層與按鈕策略，並以 EMA + 雙向基準收斂（Decay）防止參數單向漂移。
4. 建立 **硬體抽象層（HAL）** 與 **雲邊分離部署（Cloud-Edge Split）**，讓上層 FSM 與辨識邏輯不需修改即可在 `mock` / `hybrid` / `gazebo` / `real` 四種硬體模式切換。
5. 以 **Digital Twin（Headless / Gazebo）** 驗證「視覺＋觸覺雙重確認 → 電梯門開啟（LiDAR 距離真實變化）→ 進車廂跨樓 → 駛出巡檢」閉環。

| 階段 | 範圍 | 狀態 |
|---|---|---|
| **Step 1** | 專案骨架、四服務 Dockerfile、`.env` 環境變數配置 | ✅ |
| **Step 2** | PostgreSQL 15 Schema（`01-init.sql`）、種子資料與 FastAPI REST 後端 | ✅ |
| **Step 3** | ROS 2 9 狀態 FSM（`fsm_node.py`）、按鈕雙重確認（`button_recognizer.py`）、REST 橋接（`bridge_rest_node.py`） | ✅ |
| **Step 4** | Nginx 反向代理（`nginx.conf`、`proxy_common.conf`）與深色三欄監控儀表板 | ✅ |
| **Step 5** | `docker-compose.yml` 4 容器整合、健康檢查與依賴編排 | ✅ |
| **Step 6** | 中央大腦知識拉取（`central_knowledge.py`）與線上參數自適應（`adaptation.py`） | ✅ |
| **WP 0** | 硬體抽象層（`hardware_hal.py`）與車載邊緣部署（`docker-compose.edge.yml`） | ✅ |
| **WP 1** | Digital Twin（`elevator_sim_node.py`、URDF、Gazebo 世界與 Headless 啟動檔） | ✅ |

---

## 技術棧

- **前端與反向代理**：HTML5 / CSS3（CSS Variables、Grid 三欄響應式版面）/ 原生 Vanilla JS（零框架）/ Nginx `1.25-alpine`
- **後端 API**：Python `3.11`、FastAPI `0.111.0`、Uvicorn `0.30.1`、SQLAlchemy `2.0.30`、`psycopg[binary] 3.1.19`、Pydantic `2.7.4` / `pydantic-settings 2.2.1`、HTTPX `0.27.0`
- **資料庫**：PostgreSQL `15`（`pgcrypto`、JSONB 欄位與 CHECK 約束、觸發器 `trg_set_updated_at`、彙總檢視 `v_inspection_summary`）
- **機器人與中間層**：Ubuntu `22.04` / ROS 2 Humble（`ros:humble-ros-base`）、`rclpy`、`rosbridge_server`、`nav2-bringup`、`cv_bridge`、OpenCV（apt 版）、Xacro / URDF、Gazebo 11（選配 `INSTALL_GAZEBO=true`）
- **容器編排**：Docker / Docker Compose v2（標準模式 `docker-compose.yml` 與車載邊緣模式 `docker-compose.edge.yml`）

> **環境約束備註**：`ros2_ws/Dockerfile` 刻意透過 `apt` 安裝 `python3-numpy`、`python3-opencv`、`python3-yaml`、`python3-requests` 而非以 `pip` 覆蓋，避免 Ubuntu 22.04 的 pip 22.0.2 與 OpenCV 版本差異導致 ROS 2 Humble `cv_bridge` 失效。

---

## 系統架構與資料流串接規劃

### 1. 微服務與資料流總覽

```mermaid
flowchart LR
    Browser["監控人員瀏覽器<br/>HTML / CSS / Vanilla JS"]

    subgraph DockerNet["Docker Network: elevator-net"]
        NGX["web-frontend (Nginx 1.25)<br/>:80 · /healthz"]
        BE["web-backend (FastAPI)<br/>:8000 · /api/v1/* · /docs"]
        DB[("db (PostgreSQL 15)<br/>:5432 · 3 Tables + 1 View")]

        subgraph ROS["ros2-bridge (ROS 2 Humble)"]
            WS["rosbridge_server<br/>WS :9090"]
            REST["bridge_rest_node<br/>REST :8080"]
            FSM["fsm_node<br/>9 狀態 FSM + HAL"]
            BTN["button_recognizer<br/>視覺/觸覺雙重確認 + HAL"]
            SIM["elevator_sim_node<br/>(選配) Digital Twin"]
        end
    end

    Browser -- "HTTP :80" --> NGX
    NGX -- "/api/* · /docs · /openapi.json" --> BE
    NGX -- "/rosbridge (WebSocket Upgrade)" --> WS
    BE -- "SQLAlchemy 2.0 / psycopg 3" --> DB
    BE -- "POST /api/command · GET /status" --> REST
    REST -. "POST /api/v1/system/heartbeat (1Hz)<br/>POST /api/v1/inspections/logs/batch (0.5s)" .-> BE
    FSM -. "GET /api/v1/floors & /buttons<br/>(CentralKnowledge TTL)" .-> BE
    REST <-- "/inspection/command<br/>/robot_status · /inspection/event_log" --> FSM
    FSM <-- "/elevator/button/request<br/>/elevator/button/result" --> BTN
    BTN <-- "/actuator/cmd · /actuator/status" --> SIM
    SIM -- "/scan · /camera/color/image_raw<br/>/elevator/sim_state" --> FSM
```

### 2. 標準模式 vs. 車載邊緣模式（Cloud-Edge Split）

| 部署模式 | Compose 檔 | 執行容器 | 適用情境 |
|---|---|---|---|
| **標準整合模式** | `docker-compose.yml` | `db` + `backend` + `ros2-bridge` + `frontend` | 本機開發、整合展示、Digital Twin 仿真 |
| **車載邊緣模式** | `docker-compose.edge.yml` | 僅 `ros2-bridge`（掛載 `/dev/video0`、`/dev/ttyUSB0`、`/dev/ttyACM0`） | 樹莓派 ARM64 / 迷你電腦 AMD64 / Jetson 實機連線遠端中央伺服器 |

### 3. 核心串接規劃邏輯

1. **Nginx 延遲解析與雙通道反向代理（`frontend/nginx.conf`、`proxy_common.conf`）**
   - 不使用靜態 `upstream {}` 區塊，改採 Docker 內建 DNS `resolver 127.0.0.11 valid=10s ipv6=off` 搭配變數 `$backend_upstream`（`http://backend:8000`）與 `$rosbridge_upstream`（`http://ros2-bridge:9090`），避免後端尚未就緒時 Nginx 啟動失敗。
   - `/api/` 轉送至 FastAPI、`/rosbridge` 透過 `Upgrade`/`Connection` 標頭支援 WebSocket 長連線（讀寫逾時 `3600s`），`/docs`、`/redoc`、`/openapi.json` 共用 `proxy_common.conf`。

2. **雙軌狀態同步與執行緒安全快取（`robot_state.py`、`main.py`、`bridge_rest_node.py`）**
   - **主動心跳（主要）**：`bridge_rest_node` 每 1.0 秒將 `/robot_status` 快取以 `POST /api/v1/system/heartbeat` 推送至後端；巡檢事件 `/inspection/event_log` 則放入上限 200 筆的佇列，每 0.5 秒批次呼叫 `POST /api/v1/inspections/logs/batch`。
   - **背景輪詢（備援）**：FastAPI `lifespan` 啟動背景協程 `poll_bridge_status()`，每 `bridge_poll_interval`（預設 5 秒）向 `ros2-bridge:8080/status` 查詢。
   - `RobotStateCache` 以 `threading.Lock` 與 `_is_stale_locked()` 保護讀寫避免重入死鎖，超過 `heartbeat_stale_seconds`（預設 30 秒）即標示離線。

3. **中央大腦知識共享與雙向自適應閉環（`central_knowledge.py`、`adaptation.py`）**
   - **執行前拉取（Pull）**：`fsm_node` 切換下一個巡檢樓層前透過 `CentralKnowledge`（內建記憶體快取，TTL 由 `KNOWLEDGE_TTL_SEC` 控制，預設 300 秒）拉取 `GET /api/v1/floors` 與 `GET /api/v1/floors/{code}/buttons` 的最新地圖、位姿、`confidence_threshold` 與 `press_duration_ms`；網路異常時自動退回本地預設值。
   - **寫入時學習（Adapt）**：當 `POST /api/v1/inspections/logs` 或 `/logs/batch` 收到 `button_detect` / `button_press` 事件且含 `vision_confidence`，`learn_from_button_event()` 自動調整 `floor_button_features` 並將調整紀錄寫回 `log.detail.central_brain`：
     - 事件失敗或需重試（`attempt > 1`）：按壓時間 `+150ms`（上限 `2500ms`），門檻以 EMA（`alpha=0.25`）放寬（下限 `0.65`）。
     - 信心度貼近門檻（`< threshold + 0.05`）：以 EMA 適度收緊門檻（上限 `0.90`）。
     - 一次成功且信心充裕（`attempt == 0` 且 `>= threshold + 0.15`，或 `attempt == 1` 且 `>= threshold + 0.05`）：讓按壓時間與門檻朝基準值（`1200ms` / `0.75`）緩慢收斂，形成**雙向平衡**，防止參數長期單向漂移卡在極限。

4. **前端儀表板輪詢與按鈕狀態聯動（`frontend/src/js/app.js`）**
   - 定時輪詢：狀態 `2s`、事件日誌 `5s`、中央大腦策略 `8s`、7 天巡檢統計 `30s`、時鐘 `1s`，並以指數退避（`2s → 30s`）連線 `/rosbridge` WebSocket 訂閱 `/camera/color/image_raw` 與 `/robot_status`。
   - 控制面板 5 顆按鈕（開始巡檢、暫停、恢復、中止、重置 FSM）由 `updateControlButtons(fsm)` 依 9 種 FSM 狀態自動切換 `disabled` 狀態，防止誤發非法指令。

---

## 核心模組與業務邏輯

### 1. 跨樓層巡檢狀態機（`fsm_node.py` — 實際 9 狀態）

以下狀態與轉移嚴格對應 `ros2_ws/src/elevator_inspection/elevator_inspection/fsm_node.py` 的 `State` 列舉與 `TRANSITIONS` 轉移表（另支援由運行中狀態進入 `PAUSED` 及 `resume` 恢復至 `_resume_state`）：

```mermaid
stateDiagram-v2
    [*] --> IDLE
    IDLE --> APPROACHING_ELEVATOR: 收到 start_inspection / goto_floor<br/>(跨樓層)
    IDLE --> INSPECTING: 同樓層巡檢 (實際先檢查 TRANSITIONS)
    APPROACHING_ELEVATOR --> WAITING_ELEVATOR: 抵達電梯廳等待點
    WAITING_ELEVATOR --> APPROACHING_ELEVATOR: 按鈕確認失敗且重試次數 <= 3
    WAITING_ELEVATOR --> ENTERING_ELEVATOR: 視覺＋觸覺雙重確認通過
    ENTERING_ELEVATOR --> MOVING_FLOOR: 偵測開門並駛入車廂
    MOVING_FLOOR --> EXITING_ELEVATOR: 抵達目標樓層
    EXITING_ELEVATOR --> INSPECTING: 駛出電梯並切換樓層地圖
    INSPECTING --> APPROACHING_ELEVATOR: 尚有下一個跨樓層目標
    INSPECTING --> IDLE: 全部目標完成 / stop_inspection
    WAITING_ELEVATOR --> ERROR: 連續失敗逾上限
    ENTERING_ELEVATOR --> ERROR: 開門逾時 (1004)
    MOVING_FLOOR --> ERROR: 樓層不符 (1006)
    EXITING_ELEVATOR --> ERROR: 開門逾時 (1004)
    ERROR --> IDLE: reset_fsm
    PAUSED --> IDLE: stop_inspection / reset_fsm
```

> 註：`GET /api/v1/floors/route/plan?from=1F&to=5F` 回傳的 8 個行程步驟（`navigate` → `detect_button` → `press_button` → `wait_elevator` → `elevator_ride` → `elevator_exit` → `switch_map` → `navigate`）是給前端行程預覽與任務規劃用的標準步驟清單；ROS 2 節點實際執行時由上述 9 狀態 FSM 驅動。

### 2. 硬體抽象層（`hardware_hal.py` — 四種模式與自動降級）

| 介面 | 對應硬體 | `mock`（預設） | `hybrid` | `gazebo` | `real` |
|---|---|---|---|---|---|
| `CameraInterface` | USB 視訊鏡頭（`/dev/video0`） | `zlib.crc32` 確定性模擬分數與偏移量 | OpenCV 實機影像（失敗降級 mock） | 讀取仿真相機或降級模擬 | OpenCV `VideoCapture` + `matchTemplate` |
| `ActuatorInterface` | 線性推桿 + 微動開關（`/dev/ttyUSB0`） | 模擬按壓（3% 失敗率測復原） | 模擬 | ROS 2 Topic `/actuator/cmd` & `/actuator/status` | Serial JSON（或 ROS 2 Topic；失敗降級 mock） |
| `MecanumBaseInterface` | 麥克納姆輪底盤 + 2D LiDAR（`/scan`） | 計時器模擬 | 模擬 | `/cmd_vel` + `/scan` 正前方扇區中位數（≥2.0m 開門） | `/cmd_vel` + `/scan`（支援 `strafe_to_align` 左右橫移） |

### 3. Digital Twin 電梯模擬（`elevator_sim_node.py`）

- 刻意不在 Gazebo 模擬多樓層垂直剛體升降（避免穿模與接觸力學不穩），而是由 `elevator_sim_node` 以 5 狀態門控狀態機（`CLOSED` → `OPENING` → `OPEN` → `CLOSING` → `MOVING`）在 20 Hz 下推進。
- **Headless 偽感測器（`USE_FAKE_SENSORS=true`）**：
  - 偽 LiDAR `/scan`（`sensor_msgs/LaserScan`，360 束）：正前方 ±20° 距離隨門開啟比例於 `1.0m`（門關）至 `3.5m`（門全開）線性變化。
  - 偽相機 `/camera/color/image_raw`（`sensor_msgs/Image`，預設 `640×360 @ 5Hz`、`BEST_EFFORT` QoS）：繪製 7 顆按鈕並點亮已按壓目標樓層，避免 1920×1080 大圖阻塞單執行緒 `rclpy` executor。
- **Gazebo 模型與場景**：
  - `urdf/ikea_mecanum_bot.urdf.xacro`：IKEA 三層推車（`0.18m / 0.50m / 0.85m`）、四輪 45° 滾子麥克納姆輪（`libgazebo_ros_planar_move.so`）、頂層 RGB 相機（1920×1080 @ 15Hz）、2D LiDAR（360 束 @ 12Hz）、Prismatic 線性推桿。
  - `worlds/campus_elevator.world`：走廊寬 2.4m、淨高 2.9m、電梯門框 1.2×2.1m、車廂深 2.4m、按鈕面板中心高度 1.10m。

### 4. 資料庫 Schema（`init-db/01-init.sql`）

```mermaid
erDiagram
    floors ||--o{ floor_button_features : "floor_code (CASCADE)"
    floors ||--o{ floor_button_features : "target_floor_code (SET NULL)"
    floors ||--o{ inspection_logs : "floor_code / from / to"

    floors {
        serial id PK
        varchar floor_code UK
        smallint floor_index
        varchar name
        varchar map_name
        varchar map_path
        boolean has_elevator
        varchar elevator_id
        jsonb dock_pose
        jsonb waiting_pose
        jsonb nav_goal_pose
    }

    floor_button_features {
        serial id PK
        varchar floor_code FK
        varchar elevator_id
        varchar button_label
        varchar target_floor_code FK
        integer label_x
        integer label_y
        real confidence_threshold
        integer press_duration_ms
    }

    inspection_logs {
        bigserial id PK
        uuid inspection_uuid
        varchar robot_name
        varchar event_type
        varchar status
        varchar log_level
        varchar floor_code FK
        jsonb detail
        integer duration_ms
        timestamptz occurred_at
    }
```

初始化種子資料包含：**7 個樓層**（`B2`～`5F`）、**49 筆電梯按鈕特徵**（7 樓層 × 7 按鈕，預設門檻 `0.80`、按壓 `1200ms`）、**1 趟範例巡檢任務（4 筆事件日誌：`task_start`、`button_press`、`map_switch`、`nav_result`）**，以及彙總檢視 **`v_inspection_summary`**。

---

## 介面與架構導覽（實機預覽截圖）

以下畫面皆透過本機靜態伺服器託管 `frontend/src/`（`127.0.0.1:18085`）並以 Playwright Chromium（`1440×900`）實拍，已驗證三欄版面（`320px / 1fr / 380px`）無水平溢位（`scrollWidth === innerWidth === 1440`）。

### 1. 前端純靜態離線降級實機預覽（未連線後端／資料庫）
> **誠實說明**：此圖為未啟動 Docker 後端與資料庫時，直接開啟 `frontend/src/index.html` 的真實降級畫面。頂列顯示紅色「橋接離線」徽章、FSM 顯示 `OFFLINE`，各區塊正確顯示載入失敗提示而不產生版面破圖。

![前端純靜態離線降級實機預覽](docs/screenshots/01-dashboard-offline.png)

---

### 2. 監控儀表板待機畫面預覽（以 `01-init.sql` 種子資料與後端 Schema 模擬 API 串接）
> **誠實說明**：因本機驗證環境未啟動 PostgreSQL 與 Docker 容器，此圖在瀏覽器層以 `init-db/01-init.sql` 真實種子資料（7 樓層、4 筆範例巡檢事件）與 `backend/app/schemas.py` 定義之 API 回應格式驅動真實前端渲染。可見左欄機器人待機狀態、`1F` 樓層高亮、中央大腦按鈕策略（初始值／已學習／已收斂）、中欄影像區與 7 天統計卡，以及右欄巡檢事件日誌。

![監控儀表板待機畫面預覽](docs/screenshots/02-dashboard-seed-preview.png)

---

### 3. FSM 運行中狀態、控制按鈕聯動與中央大腦「僅已學習」篩選預覽
> **誠實說明**：同上以 API 規格資料驅動真實前端互動，實測點擊「僅已學習」篩選按鈕與切換 FSM 為 `WAITING_ELEVATOR`（電梯 `CALLING`、目標 `5F`）。前端正確將「開始巡檢 / 恢復 / 重置 FSM」設為停用，僅啟用「暫停 / 中止」，並僅列出已學習的按鈕策略（`1F → 5F` 顯示 `+150ms` 偏移、`1F → 3F` 顯示已收斂回基準值）。

![FSM 運行中與中央大腦篩選預覽](docs/screenshots/03-dashboard-active-policy.png)

---

## 現有驗證腳本與實測結果

### 盤點與程式碼品質檢修紀錄

本次盤點檢查了專案所有腳本、設定檔與編碼格式：
- **`ros2_ws/entrypoint.sh`**：已確認為純 `LF`（`0` 處 CRLF、無 UTF-8 BOM），可在 Linux Docker 容器內正常執行。
- **`init-db/01-init.sql`**：原檔帶有 UTF-8 BOM 與 1 處 CRLF，已清除 BOM 並統一轉為 `LF`，避免 `psql` 初始化時發生前導字元語法錯誤。
- **`backend/app/services/adaptation.py`**：原檔為 CRLF 且第 60 行常數誤拼為 `COMFIDENT_MARGIN`（第 210 行引用 `CONFIDENT_MARGIN`，在 `attempt == 0` 條件充裕分支會引發 `NameError`）；已修正拼字並統一為 `LF`。
- **`scripts/test_hal.py`**：原檔僅將 `scripts/` 加入 `sys.path`，直接由 `ros2-elevator-monitor/` 執行會報 `ModuleNotFoundError: No module named 'elevator_inspection'`；已補上 `../ros2_ws/src/elevator_inspection` 搜尋路徑（與 `ros2_ws/src/elevator_inspection/test_hal.py` 皆可直接執行）。

### 驗證腳本清冊與本機實測結果

| 腳本 | 執行環境需求 | 驗證項目 | 本機實測結果 |
|---|---|---|---|
| `scripts/test_hal.py`<br/>（及 `ros2_ws/src/elevator_inspection/test_hal.py`） | **純 Python 3**（免 Docker、免 ROS 2） | `HARDWARE_MODE` 解析、`CameraInterface` `zlib.crc32` 確定性比對與重試、`ActuatorInterface` mock 觸覺、`MecanumBaseInterface` 橫移 `/cmd_vel`、`real` 無硬體自動降級 mock、不合法模式回退、`describe()` 輸出 | ✅ **本機實測通過（Exit 0）** |
| `python -m py_compile`（全專案 23 支 `.py`） | **純 Python 3** | 後端、ROS 2 節點、HAL 與驗證腳本語法編譯檢查 | ✅ **23 / 23 通過（Exit 0）** |
| Playwright 前端實機排版檢查（port `18085`） | **Python Playwright + Chromium** | 三欄排版無橫向溢位、離線降級提示、9 狀態按鈕啟停聯動、中央大腦篩選切換 | ✅ **3 場景全通過並完成截圖** |
| `scripts/verify_central_brain.py` | 需已啟動 **Docker Compose（`db` + `backend`）** 於 `http://localhost:8000` | 6 階段中央大腦閉環：讀初始值 → `amr-proto-01` 重試事件觸發學習 → 驗證 DB 更新與安全範圍 → `amr-proto-02` 拉取更新後參數 → 一次成功 → 稽核 `/adaptations` | ⏸️ **未於無 Docker 沙盒執行**（需啟動 `docker compose up -d` 後執行） |
| `scripts/verify_digital_twin.py`<br/>（及 `ros2_ws/src/elevator_inspection/verify_digital_twin.py`） | 需 **ROS 2 Humble（`rclpy`）** 並啟動 `elevator_sim_headless.launch.py` | 7 階段 Headless 閉環：感測器就緒 → 門關驗證 → 視覺辨識 → 觸覺確認 → 開門 LiDAR 距離變化 → 進車廂跨樓駛出 → 巡檢完成標記 | ⏸️ **未於無 ROS 2 沙盒執行**（需在 `ros2-bridge` 容器或 ROS 2 Humble 環境執行） |

#### `scripts/test_hal.py` 本機真實輸出節錄

```text
=== 模式解析 ===
  HARDWARE_MODE 環境變數 = (未設定)
  get_hardware_mode()    = mock  (預設應為 mock)

=== CameraInterface：確定性（對應原 _simulate_vision_score）===
  1F→3F attempt=0 第1次 : confidence=0.9459
  1F→3F attempt=0 第2次 : confidence=0.9459
  [OK] 同一組按鈕結果可重現（zlib.crc32 確定性）
  1F→5F attempt=0 : confidence=0.9435
  bbox  = {'x': 1180, 'y': 490, 'width': 64, 'height': 64}
  offset = (-4, -5) px  ← 供麥克納姆輪 linear.y 微調

=== MecanumBaseInterface：麥克納姆輪橫移對準 ===
  發佈的 /cmd_vel 指令：
    linear=(0.0, 0.03)  angular.z=0.0
    linear=(0.0, -0.015)  angular.z=0.0
    linear=(0.0, -0.003)  angular.z=0.0
  stop() 後：linear.y=0.0（麥克納姆輪特性：平移不需轉身）

=== 降級策略：real 模式但硬體不可用 ===
  HARDWARE_MODE=real 但無 /dev/video0 與 MCU：
    camera.ready  = False  ← 自動降級為 mock，不崩潰
    actuator.ready = False
    base.ready    = False

=== 不合法模式退回 mock ===
  HARDWARE_MODE=garbage → mock
```

---

## 快速啟動（標準模式與 Edge 模式）

### 環境需求

- Docker Engine / Docker Desktop（支援 `depends_on.condition: service_healthy`）
- Docker Compose v2（`docker compose`）
- 可用磁碟空間約 6 GB（若含 Gazebo 建置需額外約 500 MB）

### 1. 標準模式（完整 4 容器：`db` + `backend` + `ros2-bridge` + `frontend`）

```bash
cd HW05-/ros2-elevator-monitor

# 依需求調整 .env（預設密碼與 ROS_DOMAIN_ID=42、HARDWARE_MODE=mock）
docker compose up -d --build

# 確認 4 個容器皆為 healthy
docker compose ps
```

| 服務 | 網址 | 說明 |
|---|---|---|
| 監控儀表板（Nginx） | `http://localhost/` | 靜態介面 + `/api/*` 與 `/rosbridge` 反向代理 |
| Swagger UI / ReDoc | `http://localhost:8000/docs` / `/redoc` | FastAPI 互動式 API 文件（亦相容 `/api/docs`） |
| ros2-bridge REST | `http://localhost:8080/health` | 橋接健康檢查與 `fsm_online` 狀態 |
| rosbridge WebSocket | `ws://localhost:9090` | 即時 Topic / 影像串流通道 |

停止服務：

```bash
docker compose down       # 停止容器並保留 PostgreSQL 資料 Volume
docker compose down -v    # 停止並清除資料 Volume（重新執行 01-init.sql）
```

### 2. 車載邊緣模式（Edge Split：僅啟動 `ros2-bridge`）

於樹莓派或車載迷你電腦設定 `.env` 的 `BACKEND_URL` 指向中央伺服器 IP（例如 `http://192.168.1.100:8000`），依硬體就緒程度選擇 `HARDWARE_MODE=mock|hybrid|real`：

```bash
cd HW05-/ros2-elevator-monitor
docker compose -f docker-compose.edge.yml up -d --build
```

### 3. Digital Twin 仿真與驗證腳本執行方式

```bash
# 本機免 Docker / 免 ROS 2 驗證 HAL
python scripts/test_hal.py

# 標準模式啟動後驗證中央大腦閉環
python scripts/verify_central_brain.py --base http://localhost:8000

# 在 ros2-bridge 容器內執行 Headless Digital Twin 閉環（免 Gazebo）
docker compose exec ros2-bridge bash -lc "source /opt/ros/humble/setup.bash && source /ros2_ws/install/setup.bash && ros2 launch elevator_inspection elevator_sim_headless.launch.py"
# 另開終端於容器內執行：
docker compose exec ros2-bridge bash -lc "source /opt/ros/humble/setup.bash && source /ros2_ws/install/setup.bash && python3 /ros2_ws/src/elevator_inspection/verify_digital_twin.py"

# 若需完整 Gazebo 仿真，建置時開啟 INSTALL_GAZEBO=true
docker compose build --build-arg INSTALL_GAZEBO=true ros2-bridge
```

---

## 檔案結構

```text
HW05-/
├── README.md                                     # 本作業總覽文件
├── docs/
│   └── screenshots/                              # 前端實機預覽截圖 (01 ~ 03)
└── ros2-elevator-monitor/
    ├── README.md                                 # 專案內層技術手冊
    ├── .env                                      # 環境變數設定（DB / ROS / HAL / Sim / Edge）
    ├── docker-compose.yml                        # 標準 4 容器整合編排
    ├── docker-compose.edge.yml                   # 車載邊緣端單容器部署
    ├── init-db/
    │   └── 01-init.sql                           # PostgreSQL 建表、索引、檢視與種子資料
    ├── frontend/
    │   ├── Dockerfile                            # nginx:1.25-alpine
    │   ├── nginx.conf                            # 反向代理（/api/, /rosbridge, /docs, /healthz）
    │   ├── proxy_common.conf                     # 共用代理標頭與逾時
    │   └── src/
    │       ├── index.html                        # 三欄監控儀表板
    │       ├── css/style.css                     # 深色主題樣式
    │       └── js/app.js                         # 輪詢、WebSocket、控制按鈕聯動與策略篩選
    ├── backend/
    │   ├── Dockerfile                            # python:3.11-slim-bookworm
    │   ├── requirements.txt
    │   └── app/
    │       ├── main.py                           # FastAPI 進入點、lifespan 背景輪詢、CORS
    │       ├── config.py                         # pydantic-settings 集中設定
    │       ├── database.py                       # SQLAlchemy Engine / Session / 重試等待
    │       ├── models.py                         # ORM 模型（Floor / FloorButtonFeature / InspectionLog）
    │       ├── schemas.py                        # Pydantic v2 DTO
    │       ├── routers/
    │       │   ├── floors.py                     # 樓層 CRUD、按鈕特徵、跨樓層路徑規劃
    │       │   ├── inspections.py                # 日誌寫入/查詢/統計、中央大腦策略與學習紀錄
    │       │   └── system.py                     # 健康檢查、狀態快取、心跳、控制指令轉送
    │       └── services/
    │           ├── adaptation.py                 # 中央大腦按鈕參數線上自適應學習
    │           ├── common_types.py               # 與 ROS 2 對齊的事件類型常數
    │           ├── floor_service.py              # 依 floor_code 查詢與 404/422 驗證
    │           ├── robot_state.py                # 執行緒安全即時狀態快取
    │           └── ros_bridge.py                 # 非同步 HTTPX 客戶端
    ├── ros2_ws/
    │   ├── Dockerfile                            # ros:humble-ros-base（選配 INSTALL_GAZEBO）
    │   ├── entrypoint.sh                         # 多節點啟動與訊號清理腳本（LF）
    │   └── src/elevator_inspection/
    │       ├── package.xml / setup.py / setup.cfg
    │       ├── test_hal.py / verify_digital_twin.py
    │       ├── elevator_inspection/
    │       │   ├── common.py                     # 共用 Topic、指令集、錯誤碼 1001~1009、Config
    │       │   ├── central_knowledge.py          # 中央知識拉取與 TTL 快取
    │       │   ├── hardware_hal.py               # 相機 / 推桿 / 麥克納姆輪底盤 HAL
    │       │   ├── bridge_rest_node.py           # 內部 REST (8080) + 心跳推播 + 事件批次上報
    │       │   ├── fsm_node.py                   # 9 狀態跨樓層巡檢 FSM
    │       │   ├── button_recognizer.py          # 按鈕視覺／觸覺雙重確認
    │       │   └── elevator_sim_node.py          # Digital Twin 電梯與偽感測器模擬節點
    │       ├── launch/
    │       │   ├── elevator_sim_headless.launch.py
    │       │   ├── gazebo.launch.py
    │       │   └── gazebo_elevator.launch.py
    │       ├── urdf/ikea_mecanum_bot.urdf.xacro
    │       └── worlds/campus_elevator.world
    └── scripts/
        ├── test_hal.py                           # HAL 單元與降級驗證（純 Python）
        ├── verify_central_brain.py               # 中央大腦 6 階段 E2E 驗證
        └── verify_digital_twin.py                # Digital Twin 7 階段 Headless 驗證
```

---

## API、Bridge REST 與 ROS 2 Topic 一覽

### 1. FastAPI 後端 REST API（Port `8000`，經 Nginx `/api/*` 代理）

#### 系統與健康檢查（`routers/system.py`、`main.py`）

| Method | Path | 說明 |
|---|---|---|
| `GET` | `/` | 服務資訊（名稱、版本、文件與健康檢查路徑） |
| `GET` | `/api/v1/health` | 整合健康檢查（PostgreSQL + `ros2-bridge`） |
| `GET` | `/api/v1/system/status` | 取得機器人／FSM 即時狀態（支援 `refresh=true` 強制查詢） |
| `POST` | `/api/v1/system/heartbeat` | 接收 `ros2-bridge` 主動推播之心跳狀態 |
| `GET` | `/api/v1/system/bridge/health` | `ros2-bridge` 連線健康狀態 |
| `POST` | `/api/v1/system/command` | 轉送 9 種控制指令至 `ros2-bridge`（離線時回 `503`） |
| `GET` | `/api/v1/system/info` | 微服務資料庫與 Bridge 連線資訊 |

> 支援的 9 種控制指令：`start_inspection`、`goto_floor`、`stop_inspection`、`pause`、`resume`、`switch_map`、`call_elevator`、`press_button`、`reset_fsm`。

#### 樓層資訊與按鈕特徵（`routers/floors.py`）

| Method | Path | 說明 |
|---|---|---|
| `GET` | `/api/v1/floors` | 樓層清單（支援 `active_only`、`has_elevator`、`keyword`） |
| `GET` | `/api/v1/floors/active` | 機器人目前所在樓層（結合快取與資料庫） |
| `GET` | `/api/v1/floors/route/plan?from=1F&to=5F` | 跨樓層路徑規劃（同樓層 2 步／跨樓層 8 步） |
| `GET` | `/api/v1/floors/stats/count` | 樓層總數與含電梯樓層數統計 |
| `GET` | `/api/v1/floors/{floor_code}` | 單一樓層資訊（不存在回 `404`） |
| `POST` | `/api/v1/floors` | 新增樓層（重複代號回 `409`） |
| `PUT` / `PATCH` | `/api/v1/floors/{floor_code}` | 部分更新樓層資訊 |
| `DELETE` | `/api/v1/floors/{floor_code}` | 刪除樓層（`204`） |
| `GET` | `/api/v1/floors/{floor_code}/buttons` | 查詢該樓層電梯按鈕特徵（支援 `elevator_id`、`active_only`） |
| `POST` | `/api/v1/floors/{floor_code}/buttons` | 新增或更新按鈕特徵（Upsert，`201`） |
| `DELETE` | `/api/v1/floors/{floor_code}/buttons/{button_id}` | 刪除單一按鈕特徵（`204`） |

#### 巡檢日誌與中央大腦策略（`routers/inspections.py`）

| Method | Path | 說明 |
|---|---|---|
| `POST` | `/api/v1/inspections/logs` | 寫入單筆巡檢日誌，並於按鈕事件觸發中央大腦線上學習 |
| `POST` | `/api/v1/inspections/logs/batch` | 批次寫入日誌（最多 200 筆）並批次觸發學習 |
| `GET` | `/api/v1/inspections/logs` | 多條件篩選與分頁查詢（`limit` 1~500） |
| `GET` | `/api/v1/inspections/latest` | 最新巡檢動態（預設 20 筆） |
| `GET` | `/api/v1/inspections/tasks` | 巡檢任務彙總（讀取 `v_inspection_summary`） |
| `GET` | `/api/v1/inspections/summary?days=7` | 成功率與事件／狀態／樓層分布統計 |
| `GET` | `/api/v1/inspections/policy` | 中央大腦目前按鈕策略與偏移／收斂狀態（支援 `floor_code`、`only_learned`） |
| `GET` | `/api/v1/inspections/adaptations` | 中央大腦按鈕參數學習稽核歷史（查詢 `detail ? 'central_brain'`） |
| `GET` / `DELETE` | `/api/v1/inspections/logs/{log_id}` | 查詢或刪除單筆巡檢日誌 |

### 2. `bridge_rest_node` 內部 REST 端點（Port `8080`）

| Method | Path | 說明 |
|---|---|---|
| `GET` | `/health` | 回報節點狀態、`ROS_DOMAIN_ID`、`fsm_online` 與訂閱數 |
| `GET` | `/status` | 回傳 `/robot_status` 快取、uptime 與事件上報計數 |
| `GET` | `/topics` | 列出橋接核心 Topic 清單 |
| `POST` | `/api/command` | 驗證指令後發佈 JSON 至 `/inspection/command` |

### 3. ROS 2 Topic 一覽（對應 `common.py` 與各節點實作）

| Topic | 訊息型別 | 發佈端 → 訂閱端 | 用途 |
|---|---|---|---|
| `/inspection/command` | `std_msgs/String` (JSON) | `bridge_rest_node` → `fsm_node` | 下達 9 種巡檢控制指令 |
| `/robot_status` | `std_msgs/String` (JSON) | `fsm_node` → `bridge_rest_node` / `elevator_sim_node` / `rosbridge` | 5 Hz 機器人與 FSM 即時狀態廣播 |
| `/inspection/event_log` | `std_msgs/String` (JSON) | `fsm_node` → `bridge_rest_node` | 狀態轉移與巡檢稽核事件 |
| `/elevator/button/request` | `std_msgs/String` (JSON) | `fsm_node` → `button_recognizer` | 按鈕視覺／觸覺確認請求（含中央大腦門檻與按壓時間） |
| `/elevator/button/result` | `std_msgs/String` (JSON) | `button_recognizer` → `fsm_node` | 雙重確認完整結果與錯誤碼 |
| `/elevator/vision_result` | `std_msgs/String` (JSON) | `button_recognizer` → 儀表板 / 測試節點 | 視覺階段比對信心度與像素偏移量 |
| `/actuator/cmd` | `std_msgs/String` (JSON) | `button_recognizer` (HAL) → MCU / `elevator_sim_node` | 線性推桿按壓指令 |
| `/actuator/status` | `std_msgs/String` (JSON) | MCU / `elevator_sim_node` → `button_recognizer` (HAL) | 微動開關觸覺回饋（`tactile_ok`、`force_kg`） |
| `/cmd_vel` | `std_msgs/String` (HAL) / `Twist` (Gazebo) | `fsm_node` (HAL) → 底盤 / Gazebo 插件 | 麥克納姆輪全向速度控制（含 `linear.y` 橫移） |
| `/scan` | `sensor_msgs/LaserScan` / `std_msgs/String` | LiDAR / `elevator_sim_node` → `fsm_node` (HAL) | 2D LiDAR 掃描，以正前方中位數判斷電梯門開關 |
| `/camera/color/image_raw` | `sensor_msgs/Image` | 相機 / `elevator_sim_node` → `rosbridge` / 前端 | 按鈕面板即時影像串流 |
| `/elevator/sim_state` | `std_msgs/String` (JSON) | `elevator_sim_node` → `fsm_node` (HAL) | Digital Twin 電梯門、樓層與車廂內外狀態 |
| `/elevator/door_cmd` | `std_msgs/String` (JSON) | `elevator_sim_node` → Gazebo 門板控制器 | 選配 Gazebo 滑門開關控制 |

---

## 已知限制與未來延伸方向

- **目前設計邊界**：
  - `fsm_node.py` 的 `/cmd_vel` 與 `/scan` 目前以 `std_msgs/String` JSON 橋接 HAL（以相容 Headless 測試）；銜接標準 Nav2 / Gazebo 實機驅動時需將發佈型別對應為原生 `geometry_msgs/Twist` 與 `sensor_msgs/LaserScan`。
  - 前端 `app.js` 雖已訂閱 `/camera/color/image_raw` 並實作 `applyImage()` 供解碼渲染，但 `ws.onmessage` 目前僅針對 `/robot_status` 觸發更新，實機影像渲染需在 `ws.onmessage` 串接影像 topic 或改接壓縮影像（`CompressedImage`）。
  - `fsm_node.py` 跨樓層模擬包含 5% 隨機樓層不符（`ErrorCode.FLOOR_MISMATCH`）以示範異常處理；正式實機應改由氣壓計／視覺樓層顯示辨識回報實際樓層。
  - 後端 API 尚未內建使用者驗證（JWT / RBAC），且 `.env` 預設帳密僅供開發示範，正式部署務必更換並搭配 TLS。
- **未來延伸方向**：
  - 串接真實 MCU 韌體與 `pyserial` 實測微動開關觸覺回傳，並以實拍電梯按鈕資料訓練輕量 YOLO 模型取代固定模板比對。
  - 將 Nav2 `map_server` 動態切換服務（`nav2_msgs/srv/LoadMap`）與 AMCL 初始位姿重置正式接線至 `EXITING_ELEVATOR`。
  - 擴充多機台巡檢任務排程與異常告警 Webhook（Slack / LINE / Email）。

---

## 參考資料

- [ROS 2 Humble Documentation](https://docs.ros.org/en/humble/)
- [rosbridge_suite](https://github.com/RobotWebTools/rosbridge_suite)
- [Nav2 Documentation](https://docs.nav2.org/)
- [FastAPI Documentation](https://fastapi.tiangolo.com/)
- [SQLAlchemy 2.0 Documentation](https://docs.sqlalchemy.org/en/20/)
- [PostgreSQL 15 Documentation](https://www.postgresql.org/docs/15/)
