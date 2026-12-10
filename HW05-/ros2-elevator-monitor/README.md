# ROS 2 跨樓層巡檢機器人監控後台系統（專案技術手冊）

> 本目錄為 HW5 專案主體程式與 Docker 編排根目錄；完整作業導覽、實機介面預覽截圖與總覽說明請見上層 [`../README.md`](../README.md)。
>
> **架構環境**：Docker Compose v2 微服務 + Ubuntu 22.04 LTS（ROS 2 Humble）+ FastAPI + PostgreSQL 15 + Nginx 1.25

---

## 目錄

- [一、微服務拓撲與部署模式](#一微服務拓撲與部署模式)
- [二、核心節點與模組對照](#二核心節點與模組對照)
- [三、9 狀態 FSM 與中央大腦閉環](#三9-狀態-fsm-與中央大腦閉環)
- [四、資料庫 Schema 與種子資料](#四資料庫-schema-與種子資料)
- [五、API 與 ROS 2 Topic 參考](#五api-與-ros-2-topic-參考)
- [六、啟動、驗證與維運指令](#六啟動驗證與維運指令)
- [七、除錯與環境約束筆記](#七除錯與環境約束筆記)

---

## 一、微服務拓撲與部署模式

### 1.1 標準四容器模式（`docker-compose.yml`）

```mermaid
graph LR
    U["瀏覽器<br/>(監控人員)"]

    subgraph DockerNet["Docker Network: elevator-net"]
        FE["frontend<br/>Nginx 1.25<br/>:80"]
        BE["backend<br/>FastAPI<br/>:8000"]
        ROS["ros2-bridge<br/>ROS 2 Humble<br/>:9090 WS / :8080 REST"]
        DB[("db<br/>PostgreSQL 15<br/>:5432")]
    end

    U -->|"HTTP :80"| FE
    U -.->|"HTTP :8000/docs"| BE
    FE -->|"/api/* · /docs"| BE
    FE -->|"/rosbridge WS"| ROS
    BE -->|"SQLAlchemy / psycopg 3"| DB
    BE -->|"REST :8080"| ROS
    ROS -.->|"心跳 & 事件批次寫入"| BE
```

| 服務 | 容器名稱 | 映像 / 基礎映像 | 對外埠 | 職責 |
|---|---|---|---|---|
| `frontend` | `elevator-frontend` | `nginx:1.25-alpine` | `${FRONTEND_PORT:-80}:80` | 靜態監控儀表板；`/api/`、`/docs`、`/rosbridge` 反向代理與 `/healthz` |
| `backend` | `elevator-backend` | `python:3.11-slim-bookworm` | `${BACKEND_PORT:-8000}:8000` | 樓層／按鈕 CRUD、跨樓層路徑規劃、巡檢日誌、中央大腦參數學習、指令轉送 |
| `ros2-bridge` | `elevator-ros2-bridge` | `ros:humble-ros-base` | `${ROSBRIDGE_WS_PORT:-9090}:9090`、`${ROS2_BRIDGE_PORT:-8080}:8080` | `rosbridge_server`、`bridge_rest_node`、`fsm_node`、`button_recognizer`、選配 `elevator_sim_node` |
| `db` | `elevator-db` | `postgres:15` | `${POSTGRES_PORT:-5432}:5432` | 持久化 `floors`、`floor_button_features`、`inspection_logs` 與 `v_inspection_summary` |

### 1.2 車載邊緣模式（`docker-compose.edge.yml`）

用於樹莓派（ARM64）或車載迷你電腦（AMD64），**只啟動 `ros2-bridge`** 並透過區網連線遠端中央伺服器（需在 `.env` 設定 `BACKEND_URL=http://<中央伺服器IP>:8000`），同時掛載 `/dev/video0`、`/dev/ttyUSB0`、`/dev/ttyACM0` 與 `video`/`dialout` 群組。

---

## 二、核心節點與模組對照

| 區域 | 檔案 | 職責 |
|---|---|---|
| **Frontend** | `frontend/nginx.conf`、`proxy_common.conf` | Docker DNS 延遲解析代理 `/api/` 與 WebSocket `/rosbridge` |
| | `frontend/src/index.html`、`css/style.css`、`js/app.js` | 三欄深色監控儀表板、輪詢、9 狀態按鈕聯動、中央大腦策略篩選 |
| **Backend** | `backend/app/main.py`、`config.py`、`database.py` | FastAPI 進入點、背景備援輪詢（5s）、SQLAlchemy 連線池與啟動重試 |
| | `backend/app/routers/floors.py` | 樓層 CRUD、按鈕 Upsert/刪除、跨樓層路徑規劃（`/route/plan`） |
| | `backend/app/routers/inspections.py` | 單筆/批次日誌寫入、查詢、統計、`/policy`、`/adaptations` |
| | `backend/app/routers/system.py` | `/health`、`/system/status`、`/system/heartbeat`、`/system/command`、`/system/info` |
| | `backend/app/services/adaptation.py` | 中央大腦線上參數學習（EMA + 安全範圍夾限 + 基準值雙向收斂） |
| | `backend/app/services/robot_state.py`、`ros_bridge.py` | 執行緒安全狀態快取（30s 逾時判定離線）與非同步 HTTPX Bridge Client |
| **ROS 2** | `ros2_ws/entrypoint.sh` | 依序啟動 `rosbridge_server`、`bridge_rest_node`、`fsm_node`、`button_recognizer`（與條件啟動 `elevator_sim_node`） |
| | `elevator_inspection/common.py` | Topic 名稱、9 指令白名單、錯誤碼 `1001`–`1009`、`EventType`、`Config` |
| | `elevator_inspection/central_knowledge.py` | 動態拉取中央大腦樓層／按鈕參數（TTL 預設 300s，失敗自動降級） |
| | `elevator_inspection/hardware_hal.py` | `CameraInterface`、`ActuatorInterface`、`MecanumBaseInterface`（支援 `mock`/`hybrid`/`gazebo`/`real` 與自動降級） |
| | `elevator_inspection/bridge_rest_node.py` | Port 8080 REST 端點、1Hz 心跳推送、0.5s 批次事件寫入 |
| | `elevator_inspection/fsm_node.py` | 9 狀態跨樓層巡檢狀態機（10 Hz tick / 5 Hz 狀態廣播） |
| | `elevator_inspection/button_recognizer.py` | 視覺＋觸覺雙重確認節點（透過 HAL 呼叫相機與推桿） |
| | `elevator_inspection/elevator_sim_node.py` | Digital Twin 5 狀態電梯模擬（偽 LiDAR `/scan` + 偽相機 `640×360 @ 5Hz`） |
| **Digital Twin** | `launch/elevator_sim_headless.launch.py`、`gazebo*.launch.py` | Headless 與完整 Gazebo 啟動檔 |
| | `urdf/ikea_mecanum_bot.urdf.xacro`、`worlds/campus_elevator.world` | IKEA 三層麥克納姆輪推車模型與單層電梯廳場景 |
| **Scripts** | `scripts/test_hal.py`、`verify_central_brain.py`、`verify_digital_twin.py` | HAL 單元驗證、中央大腦 6 階段 E2E、Digital Twin 7 階段 Headless 驗證 |

---

## 三、9 狀態 FSM 與中央大腦閉環

### 3.1 `fsm_node.py` 實際狀態定義

`IDLE`、`APPROACHING_ELEVATOR`、`WAITING_ELEVATOR`、`ENTERING_ELEVATOR`、`MOVING_FLOOR`、`EXITING_ELEVATOR`、`INSPECTING`、`PAUSED`、`ERROR` 共 9 個狀態，與 `frontend/src/js/app.js` 的 `FSM_STATE_LABELS` 及控制按鈕啟停規則完全對應。

### 3.2 中央大腦自適應規則（`backend/app/services/adaptation.py`）

- **安全範圍**：`press_duration_ms` 夾限於 `800 ~ 2500 ms`、`confidence_threshold` 夾限於 `0.65 ~ 0.90`。
- **基準收斂目標**：`BASE_PRESS_MS = 1200`、`BASE_THRESHOLD = 0.75`。
- **調整方向**：
  1. 失敗或重試後才成功（`attempt > 1`）：按壓 `+150ms`、門檻以 EMA（`alpha=0.25`）放寬。
  2. 視覺信心貼近門檻（`< threshold + 0.05`）：以 EMA 適度收緊門檻。
  3. 首次即成功且信心充裕：讓高於基準值的按壓時間與門檻逐步衰減回基準，避免長期單向漂移。

---

## 四、資料庫 Schema 與種子資料

`init-db/01-init.sql`（PostgreSQL 15，使用 `pgcrypto`）建立：

- **`floors`**：7 筆預設樓層（`B2`、`B1`、`1F`、`2F`、`3F`、`4F`、`5F`），皆設為 `has_elevator = TRUE`，含 JSONB 位姿（`dock_pose`、`waiting_pose`、`nav_goal_pose`）。
- **`floor_button_features`**：49 筆按鈕座標特徵（7 樓層 × 7 按鈕，1920×1080 雙排配置，預設 `confidence_threshold = 0.80`、`press_duration_ms = 1200`）。
- **`inspection_logs`**：1 趟範例巡檢任務（UUID `11111111-1111-4111-8111-000000000001`）共 4 筆事件（`task_start`、`button_press`、`map_switch`、`nav_result`）。
- **`v_inspection_summary`**：依 `inspection_uuid` 彙總事件數、錯誤數、成敗判定與最終目標樓層的統計檢視。

---

## 五、API 與 ROS 2 Topic 參考

互動式 Swagger UI：`http://localhost:8000/docs`（亦支援 `/redoc` 與舊版 `/api/docs` 轉址）。

- **樓層（`/api/v1/floors`）**：`GET /`、`GET /active`、`GET /route/plan?from=1F&to=5F`、`GET /stats/count`、`GET/PUT/PATCH/DELETE /{code}`、`POST /`、`GET/POST /{code}/buttons`、`DELETE /{code}/buttons/{button_id}`
- **巡檢與中央大腦（`/api/v1/inspections`）**：`POST /logs`、`POST /logs/batch`、`GET /logs`、`GET/DELETE /logs/{id}`、`GET /latest`、`GET /tasks`、`GET /summary?days=7`、`GET /policy`、`GET /adaptations`
- **系統（`/api/v1`）**：`GET /health`、`GET /system/status`、`POST /system/heartbeat`、`GET /system/bridge/health`、`POST /system/command`、`GET /system/info`
- **支援控制指令（9 項）**：`start_inspection`、`goto_floor`、`stop_inspection`、`pause`、`resume`、`switch_map`、`call_elevator`、`press_button`、`reset_fsm`
- **Bridge REST（`:8080`）**：`GET /health`、`GET /status`、`GET /topics`、`POST /api/command`
- **核心 ROS 2 Topics**：`/inspection/command`、`/robot_status`、`/inspection/event_log`、`/elevator/button/request`、`/elevator/button/result`、`/elevator/vision_result`、`/actuator/cmd`、`/actuator/status`、`/cmd_vel`、`/scan`、`/camera/color/image_raw`、`/elevator/sim_state`、`/elevator/door_cmd`

---

## 六、啟動、驗證與維運指令

### 標準 4 容器啟動與停止

```bash
docker compose up -d --build
docker compose ps
docker compose logs -f backend

# 停止（加 -v 會清空 PostgreSQL Volume）
docker compose down
```

### 車載邊緣端啟動

```bash
# 確認 .env 已設定 BACKEND_URL 與 HARDWARE_MODE
docker compose -f docker-compose.edge.yml up -d --build
```

### 驗證腳本

```bash
# 1. HAL 驗證（免 Docker / 免 ROS 2，本機純 Python 即可執行）
python scripts/test_hal.py

# 2. 中央大腦 6 階段閉環驗證（需已啟動 db + backend）
python scripts/verify_central_brain.py --base http://localhost:8000

# 3. Digital Twin 7 階段 Headless 驗證（需於 ROS 2 Humble 環境先啟動 elevator_sim_headless.launch.py）
ros2 launch elevator_inspection elevator_sim_headless.launch.py
python3 scripts/verify_digital_twin.py
```

### 資料庫備份與還原

```bash
docker compose exec db pg_dump -U elevator elevator_monitor > backup.sql
docker compose exec -T db psql -U elevator elevator_monitor < backup.sql
```

---

## 七、除錯與環境約束筆記

- **`init-db/01-init.sql` 只在首次建立 Volume 時執行**：若需重新初始化資料表，請執行 `docker compose down -v && docker compose up -d`。
- **`ros2_ws/Dockerfile` 刻意不用 pip 覆蓋 numpy / OpenCV**：Ubuntu 22.04 內建 pip 22.0.2 不支援 `--break-system-packages`，且 pip 版本 OpenCV 會蓋過 ROS 2 Humble `cv_bridge` 對應的 apt 版本。
- **Gazebo 選配建置**：預設 `INSTALL_GAZEBO=false` 省下約 500 MB；需要完整 Gazebo 仿真時執行 `docker compose build --build-arg INSTALL_GAZEBO=true ros2-bridge`。
- **儀表板預覽截圖**：見 [`../docs/screenshots/02-dashboard-seed-preview.png`](../docs/screenshots/02-dashboard-seed-preview.png) 與上層 [`../README.md`](../README.md)。

---

## License

本專案為課程作業，僅供學習與研究用途。
