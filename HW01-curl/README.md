# HW01-curl — 從殼層到底層，重新理解 HTTP

> 現代軟體工程 · HW1 · 以 **Bash（`curl`）**、**Python（`socket` + `ssl`）** 與 **PowerShell（`TcpClient` + `SslStream`）** 三個漸進版本實作同一個 HTTP GET 工具，並搭配可部署於 GitHub Pages 的互動式教學網頁與 `curl -v` 真實抓封包動畫，從「黑盒子呼叫」一路拆解到 TCP / TLS 與純文字 HTTP/1.1 協定底層。

> **開源與展示說明**：本專案同時包含**可獨立於本機執行的跨語言 CLI 工具**（零外部套件依賴，只使用系統內建 `curl`、Python 標準函式庫或 Windows .NET Framework）以及**純靜態教學展示網頁**（[GitHub Pages 線上版](https://NaroFeng.github.io/_se/HW01-curl/)，亦可於本機直接啟動靜態伺服器預覽）。本文件整理實機網頁截圖、跨語言架構圖、核心實作解析與自動化測試驗證結果。

---

## 目錄

- [學習目標與三版本演進](#學習目標與三版本演進)
- [技術棧](#技術棧)
- [系統架構與 HTTP 請求流程](#系統架構與-http-請求流程)
- [核心實作解析](#核心實作解析)
- [畫面展示與實測輸出](#畫面展示與實測輸出)
- [自動化測試項目與驗證結果](#自動化測試項目與驗證結果)
- [快速執行方式](#快速執行方式)
- [檔案結構](#檔案結構)
- [參考資料](#參考資料)

---

## 學習目標與三版本演進

表面上的題目是「寫一個 curl」，真正的學習重點是打開網路請求的黑盒子，回答四個核心問題：

1. **看懂 HTTP 封包**：理解 HTTP/1.1 Request / Response 真實送出的純文字與 `\r\n` 分隔格式。
2. **理解網路分層**：釐清網路層（IP）、傳輸層（TCP）、加密層（TLS/SSL）與應用層（HTTP）各自扮演的角色。
3. **黑盒子 vs 白盒子**：比較「直接呼叫 `curl`」與「自己開啟 TCP socket、執行 TLS 握手、組裝 HTTP 標頭與解碼 `chunked` 回應」的差異。
4. **理解 API 認證與協定無關性**：理解 `Host`、`User-Agent`、`Authorization` 等 Header 的意義，並以 Python 與 PowerShell 實作完全相同的邏輯，驗證 HTTP 協定與程式語言無關。

| 版本 | 檔案 | 語言 | 底層介面 | 實作層次 |
|---|---|---|---|---|
| **v1** | `fetch.sh` + `lib/api.sh` | Bash | `curl` | 黑盒子：呼叫系統 `curl` 執行檔，專注於 CLI 介面、狀態碼判斷與錯誤輸出 |
| **v2** | `fetch_raw.py` + `lib/http_client.py` | Python 3 | `socket` + `ssl` | 白盒子：手動建立 TCP 連線、TLS 包裝、組裝 HTTP/1.1 純文字與解碼 `chunked` / `Content-Length` |
| **v3** | `fetch_raw.ps1` | PowerShell | `TcpClient` + `SslStream` | 白盒子（跨語言驗證）：以 .NET 實作與 v2 完全對等的流程，證明協定與語言無關 |

---

## 技術棧

- **v1（Shell）**：Bash（`set -euo pipefail`）、`curl`、`mktemp`
- **v2（Python）**：Python 3 標準函式庫（`socket`、`ssl`、`urllib.parse`、`pathlib`、`unittest`），零第三方套件
- **v3（PowerShell）**：Windows PowerShell / PowerShell + .NET（`System.Uri`、`System.Net.Sockets.TcpClient`、`System.Net.Security.SslStream`、`System.IO.MemoryStream`）
- **教學展示網頁**：純靜態 HTML5（`index.html`）、CSS3 Variables（`style.css`，支援深淺色主題切換與 RWD 響應式佈局）、原生 Vanilla JS（`localStorage` 主題持久化）、`assets/curl-v-animation.gif` 終端機抓封包錄影
- **測試目標 API**：`https://jsonplaceholder.typicode.com`（公開唯讀 JSON REST 測試端點）

---

## 系統架構與 HTTP 請求流程

### 1. 跨語言實作與教學網頁總覽

```mermaid
flowchart LR
    User["使用者 / 測試腳本<br/>fetch &lt;resource&gt; [id]"]

    subgraph V1["v1 · Bash (黑盒子)"]
        FSH["fetch.sh / lib/api.sh"]
        CURL["curl 執行檔"]
        FSH --> CURL
    end

    subgraph V2["v2 · Python (白盒子)"]
        FPY["fetch_raw.py"]
        HCLI["lib/http_client.py<br/>HttpClient + _decode_chunked"]
        PYNET["socket + ssl"]
        FPY --> HCLI --> PYNET
    end

    subgraph V3["v3 · PowerShell (白盒子)"]
        FPS["fetch_raw.ps1<br/>Decode-Chunked"]
        DOTNET["TcpClient + SslStream"]
        FPS --> DOTNET
    end

    subgraph Web["靜態教學展示頁 (GitHub Pages)"]
        HTML["index.html + style.css"]
        GIF["assets/curl-v-animation.gif"]
        HTML --> GIF
    end

    API[("JSONPlaceholder API<br/>https://jsonplaceholder.typicode.com<br/>TCP 443 · TLS · HTTP/1.1")]

    User --> FSH
    User --> FPY
    User --> FPS
    CURL --> API
    PYNET --> API
    DOTNET --> API
```

### 2. 白盒子版本（v2 / v3）單次 HTTPS GET 生命週期

```mermaid
sequenceDiagram
    participant CLI as fetch_raw.py / fetch_raw.ps1
    participant DNS as OS DNS Resolver
    participant TCP as TCP / TLS (Port 443)
    participant API as jsonplaceholder.typicode.com

    CLI->>DNS: 解析主機名稱 (jsonplaceholder.typicode.com)
    DNS-->>CLI: 回傳 IP 位址
    CLI->>TCP: 建立 TCP 連線 (create_connection / TcpClient.Connect)
    TCP->>API: TCP 三次握手 (SYN / SYN-ACK / ACK)
    CLI->>TCP: TLS 握手與憑證驗證 (wrap_socket / AuthenticateAsClient)
    TCP-->>CLI: 加密通道建立完成
    CLI->>API: 送出純文字 HTTP/1.1 Request (含 Host, Connection: close, \r\n\r\n)
    API-->>CLI: 回傳狀態列 + Headers + \r\n\r\n + Body (Content-Length 或 chunked)
    CLI->>CLI: 切分 Header / Body，依 Transfer-Encoding 解碼 chunked
    API-->>TCP: 伺服器關閉連線 (EOF)
    CLI-->>CLI: 2xx 輸出至 stdout (exit 0)；非 2xx 輸出錯誤至 stderr (exit 1)
```

---

## 核心實作解析

### 1. v1 · Bash + `curl`（`fetch.sh`、`lib/api.sh`）

- **`fetch.sh`**：
  - 啟用 `set -euo pipefail` 確保管線與未定義變數錯誤不靜默忽略。
  - 接受 `<resource> [id]` 參數，未傳入參數時印出 `Usage` 並以 `exit 1` 結束。
  - 透過 `curl -s -o /tmp/fetch_response.$$ -w "%{http_code}" "$url"` 將回應內容與 HTTP 狀態碼分離取得，並立即清理暫存檔。
  - 狀態碼介於 `200..299` 時輸出 body 至 `stdout` 並回傳 `0`；否則將 `HTTP <code>` 與 body 導向 `stderr` 並回傳 `1`。
- **`lib/api.sh`**：
  - 封裝 `api_get <path>`（使用 `mktemp` 暫存並寫入全域變數 `HTTP_STATUS`、`HTTP_BODY`）與 `require_status <expected>`，供 `tests/test_fetch.sh` 重複呼叫。

### 2. v2 · Python + 原生 Socket/TLS（`fetch_raw.py`、`lib/http_client.py`）

- **`lib/http_client.py`（`HttpClient`）**：
  - `__init__(base_url)`：透過 `urllib.parse.urlparse` 解析 `host`、`scheme`、`port`（預設 `https` 用 `443`、`http` 用 `80`）與 `use_tls`。
  - `get(path, headers=None)`：
    - 使用 `socket.create_connection((self.host, self.port), timeout=10)` 建立 TCP 連線。
    - 若為 HTTPS，以 `ssl.create_default_context().wrap_socket(sock, server_hostname=self.host)` 執行 SNI 與憑證驗證。
    - 手動拼接 `GET {path} HTTP/1.1`、`Host`、`User-Agent: fetch_raw.py`、`Accept: */*`、`Connection: close`（並支援自訂 `extra_headers`），結尾補上 `\r\n\r\n` 後送出。
    - 迴圈呼叫 `sock.recv(4096)` 直到伺服器關閉連線（收到空 bytes）。
  - `_parse(raw)` 與 `_decode_chunked(data)`：
    - 以 `b"\r\n\r\n"` 切分 Header 與 Body；缺漏分隔符或狀態列格式錯誤時拋出 `ValueError`。
    - Header 依 RFC 慣例以 `iso-8859-1` 解碼並正規化為小寫 key 字典。
    - 若 `transfer-encoding` 為 `chunked`，呼叫 `_decode_chunked` 逐塊讀取十六進位區塊長度（亦相容 `;` chunk extension），直到 `0` 結束；否則若有 `content-length` 則依長度截斷。
- **`fetch_raw.py`**：
  - CLI 入口，透過 `sys.stdout.buffer.write(body_bytes)` 保留原始 UTF-8 bytes 輸出，避免 Windows 終端機編碼轉換問題；2xx 回傳 `0`，非 2xx 或連線例外回傳 `1`。

### 3. v3 · PowerShell + .NET（`fetch_raw.ps1`）

- 與 v2 維持完全一致的命令列介面（`param($Resource, $Id)`）與協定處理流程：
  - 使用 `[System.Uri]::new($BASE_URL)` 解析主機、協定與埠號。
  - 以 `[System.Net.Sockets.TcpClient]::new()` 建立 TCP 連線；HTTPS 模式下包裝 `[System.Net.Security.SslStream]` 並呼叫 `AuthenticateAsClient($Server)`。
  - 手動組裝含 `` `r`n `` 的 HTTP/1.1 請求字串並以 UTF-8 bytes 寫入資料流，再透過 `[System.IO.MemoryStream]` 的 `CopyTo` 讀取完整回應。
  - 拆解狀態列與 Header 雜湊表，遇 `transfer-encoding: chunked` 時以 `Decode-Chunked`（支援十六進位長度與 `;` extension 解析）還原 body。
  - 透過 `[Console]::Out.Write` / `[Console]::Error.WriteLine` 輸出並回傳對應退出碼（`0` / `1`）。

### 4. 靜態教學展示網頁（`index.html`、`style.css`）

- 以 9 個主題區塊（目標、版本比較、為何寫多版本與網路分層、HTTP 深度解析、檔案結構、快速上手、33 個測試總覽、延伸學習、參考資料）將 CLI 實作轉化為圖文教學頁。
- 內建語法著色的 HTTP Request / Response 封包拆解面板、逐項註解卡片、`curl -v` 終端機抓封包動畫（`assets/curl-v-animation.gif`），以及透過 CSS Custom Properties 與 `localStorage` 實作的深／淺色主題切換。

---

## 畫面展示與實測輸出

### 1. 網頁首屏與學習目標（淺色模式）
> **展示重點**：頂部黏性導覽列（含深淺色主題切換鈕）、Hero 標題與四欄對齊的學習目標卡片（已微調 `.card-grid` 最小欄寬，使桌機視窗下四張卡片完整排成一列無孤立換行）。

![網頁首屏與學習目標](docs/screenshots/01-hero-goals.png)

---

### 2. 三個版本對照表
> **展示重點**：以彩色徽章（`v1` / `v2` / `v3`）對比 Bash、Python、PowerShell 三種視角的底層介面與抽象層次。

![三個版本對照表](docs/screenshots/02-versions-compare.png)

---

### 3. 黑盒子 vs 白盒子與網路四層架構
> **展示重點**：透過自問自答引出「理解 ≠ 重新發明」，並以視覺化分層圖標示應用層（HTTP）、加密層（TLS/SSL）、傳輸層（TCP）與網路層（IP）的上下關係。

![網路四層架構圖解](docs/screenshots/03-network-layers.png)

---

### 4. HTTP/1.1 Request 封包語法高亮與逐行註解
> **展示重點**：將真實送出的純文字封包依 Method、Path、Version、Header 與 `\r\n` 分色標註，下方搭配 5 張註解卡片與 `lib/http_client.py` 實作程式碼對照（已修正 `.section.highlight` 內封包框與主欄寬度切齊）。

![HTTP Request 封包拆解](docs/screenshots/04-http-packet-anatomy.png)

---

### 5. 測試項目總覽卡片與執行指令
> **展示重點**：視覺化呈現 Shell（10）、Python（9）、PowerShell（14）共 33 項測試配置，以及跨平台執行指令與檢查項目。

![測試總覽與執行指令](docs/screenshots/05-tests-summary.png)

---

### 6. 深色模式與 `curl -v` 封包過程演示
> **展示重點**：點擊右上角主題切換按鈕後切換為 `.dark` 深色配色並記錄於 `localStorage`；畫面呈現實際執行 `curl -v` 時的 DNS、TCP、TLS ALPN 協商、`> GET` 請求與 `< HTTP/1.1 200 OK` 回應。

![深色模式與 curl -v 畫面](docs/screenshots/06-dark-mode-curl-v.png)

> 亦可以直接檢視專案內建的完整 `curl -v` 動畫檔：
>
> ![curl -v 動畫演示](assets/curl-v-animation.gif)

---

### 7. 本機實測終端機輸出範例

#### 無參數 CLI 錯誤提示與語法檢查
```text
$ python fetch_raw.py
Usage: fetch_raw.py <resource> [id]
Examples:
  fetch_raw.py posts
  fetch_raw.py posts 1
  fetch_raw.py users
(exit code: 1)

$ powershell -NoProfile -ExecutionPolicy Bypass -File .\fetch_raw.ps1
Usage: fetch_raw.ps1 <resource> [id]

Examples:
  fetch_raw.ps1 posts
  fetch_raw.ps1 posts 1
  fetch_raw.ps1 users
(exit code: 1)
```

#### 本機 HTTP/1.1 測試伺服器端對端驗證輸出（涵蓋 `chunked`、`Content-Length`、404、錯誤格式與 PowerShell Socket）
```text
test_01_get_posts_chunked_200 ... ok
test_02_get_single_post_content_length_200 ... ok
test_03_get_users_has_email ... ok
test_04_get_404 ... ok
test_05_decode_chunked_edge_cases ... ok
test_06_parse_malformed_raises ... ok
test_07_python_cli_no_args_usage ... ok
test_08_powershell_cli_no_args_usage ... ok
test_09_powershell_local_socket_and_chunked ... ok

----------------------------------------------------------------------
Ran 9 tests in 6.977s

OK
```

---

## 自動化測試項目與驗證結果

本專案原有三支自動化測試腳本，總計 **33 項驗證斷言 / 測試案例**（均直接請求外部 `https://jsonplaceholder.typicode.com` 實測真實 HTTPS 伺服器）：

| 測試檔案 | 目標版本 | 測試數量 | 驗證項目 | 備註 |
|---|---|---:|---|---|
| `tests/test_fetch.sh` | v1 (`fetch.sh` + `lib/api.sh`) | 10 項斷言（含 4 次狀態碼檢查） | `GET /posts`（200 陣列）、`/posts/1`、`/users`（含 `email`）、`/posts/9999`（404）、CLI 端對端呼叫 | 需連線外部 API；LF 換行已驗證 |
| `tests/test_fetch_raw.py` | v2 (`fetch_raw.py` + `lib/http_client.py`) | 9 項 `unittest` | `TestHttpClient`（5 項：200/404、JSON 內容、Header、chunked/長度解碼）+ `TestFetchRawCLI`（4 項：CLI 200/404/無參數 Usage） | 8 項需連線外部 API；1 項無參數 Usage 可離線直接通過 |
| `tests/test_fetch_raw.sh` | v3 (`fetch_raw.ps1`) | 14 項斷言 | 透過 `powershell.exe` 端對端驗證 `posts`、`posts 1`、`users`、`posts 9999`（非零退出碼與 404）與無參數 Usage | 已修正原寫死之絕對路徑，改為依 `SCRIPT_DIR` + `cygpath`/`wslpath` 動態定位 `fetch_raw.ps1` |

### 本次盤點與本機實測結果

1. **腳本換行與語法檢查**：
   - `fetch.sh`、`lib/api.sh`、`tests/test_fetch.sh`、`tests/test_fetch_raw.sh` 全數確認為 **LF 換行**（`CRLF=0`、UTF-8 無 BOM），避免 Bash / Git Bash 執行時出現 `\r` 錯誤。
   - Python 檔案（`fetch_raw.py`、`lib/http_client.py`、`tests/test_fetch_raw.py`）通過 `python -m py_compile` 編譯檢查。
   - PowerShell 腳本（`fetch_raw.ps1`）通過 .NET `System.Management.Automation.Language.Parser` AST 語法檢查（0 錯誤），純 ASCII 內容於 Windows PowerShell 5.1 與 PowerShell 7+ 皆可穩定執行。
2. **既有測試套件實測（離線沙盒環境說明）**：
   - 執行 `python -m unittest discover -s tests -p "test_fetch_raw.py" -v`：`test_cli_no_args_shows_usage` **通過**；其餘 8 項因測試檔直接連線外部 `https://jsonplaceholder.typicode.com`（未使用 mock），在無外網之受限環境會如預期回報 `socket.gaierror: getaddrinfo failed`，於具網際網路連線之本機或 GitHub Actions 環境即可完整執行。
3. **本機 HTTP/1.1 端對端補強驗證**：
   - 於本機起臨時 HTTP/1.1 伺服器實測 `lib/http_client.py`（`HttpClient.get`、`_decode_chunked`、`_parse`）與 `fetch_raw.ps1`（`TcpClient` + `Decode-Chunked` + 200/404/Usage）：**9 / 9 全數通過**。
4. **靜態網頁實機瀏覽器驗證（Playwright + Chromium）**：
   - 於 `http://127.0.0.1:18081/index.html` 檢驗桌機（`1280×860`）與手機（`390×844`）視窗：**0 Console 錯誤、0 Page 錯誤、0 失敗請求、0 水平溢位**，`assets/curl-v-animation.gif`（`980×540`）正常載入，深淺色切換正常。

### 執行測試指令（具網際網路環境）

```bash
# v1: Bash + curl（10 項斷言）
./tests/test_fetch.sh

# v2: Python socket + ssl（9 項 unittest）
python -m unittest discover -s tests -p "test_fetch_raw.py" -v

# v3: PowerShell TcpClient + SslStream（14 項斷言，需於 Windows Git Bash / WSL 呼叫 powershell.exe）
./tests/test_fetch_raw.sh
```

---

## 快速執行方式

### 1. CLI 工具（三個版本參數格式一致：`資源 [id]`）

```bash
# v1: Bash + curl（Git Bash / macOS / Linux）
./fetch.sh posts
./fetch.sh posts 1
./fetch.sh users
./fetch.sh posts 9999   # 404 → 錯誤輸出至 stderr 並回傳 exit 1

# v2: Python 原生 socket + ssl（跨平台）
python fetch_raw.py posts 1

# v3: PowerShell .NET TcpClient + SslStream（Windows）
powershell -ExecutionPolicy Bypass -File .\fetch_raw.ps1 posts 1
```

### 2. 本機預覽靜態教學網頁

```bash
# 於 HW01-curl 目錄下啟動本機靜態伺服器
python -m http.server 18081
# 瀏覽器開啟：http://127.0.0.1:18081/index.html
```

亦可直接造訪 GitHub Pages 線上版：[https://NaroFeng.github.io/_se/HW01-curl/](https://NaroFeng.github.io/_se/HW01-curl/)。

---

## 檔案結構

```text
HW01-curl/
├── README.md                       # 本專案說明文件
├── index.html                      # 靜態互動教學展示頁（GitHub Pages 入口）
├── style.css                       # 樣式表（CSS Variables、深淺色模式、RWD）
├── assets/
│   └── curl-v-animation.gif        # curl -v 真實封包過程終端機錄影動畫
├── docs/
│   └── screenshots/                # 實機瀏覽器截圖（01 ~ 06）
├── fetch.sh                        # v1: Bash + curl 實作
├── fetch_raw.py                    # v2: Python + socket/ssl CLI 入口
├── fetch_raw.ps1                   # v3: PowerShell + .NET TcpClient/SslStream 實作
├── lib/
│   ├── api.sh                      # Shell 測試共用函式（api_get / require_status）
│   └── http_client.py              # Python 原生 HTTP/1.1 Client 與 chunked 解碼器
└── tests/
    ├── test_fetch.sh               # v1 自動化測試（10 項斷言）
    ├── test_fetch_raw.py           # v2 自動化測試（9 項 unittest）
    └── test_fetch_raw.sh           # v3 自動化測試（14 項斷言）
```

---

## 參考資料

- [RFC 7230 — HTTP/1.1: Message Syntax and Routing](https://datatracker.ietf.org/doc/html/rfc7230)
- [RFC 7231 — HTTP/1.1: Semantics and Content](https://datatracker.ietf.org/doc/html/rfc7231)
- [RFC 8446 — The Transport Layer Security (TLS) Protocol Version 1.3](https://datatracker.ietf.org/doc/html/rfc8446)
- [Python `socket` 官方文件](https://docs.python.org/3/library/socket.html)
- [Python `ssl` 官方文件](https://docs.python.org/3/library/ssl.html)
- [everything curl — curl 內部運作](https://everything.curl.dev/)

## License

MIT
