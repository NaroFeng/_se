# html-block-assembler — 建置期 HTML 區塊組裝 CLI 工具

> 現代軟體工程 · HW7 · 以 **Node.js ESM 原生架構 + `node-html-parser` + `chokidar` + `picocolors`** 打造的建置期 HTML 區塊組裝命令列工具（套件名 `html-block-assembler`，指令名 `html-block`）。專為 HTML 初學者設計，採「單層平鋪架構」與「直接輸出至專案根目錄」，在編譯期將 `<block>` 標籤展開為完整靜態網頁，並提供嚴格語法防呆、即時監聽防無限迴圈與 24 項自動化單元測試。

> **開源與專案型態說明**：本專案為**純 Node.js CLI 工具與 ESM 程式庫**（不含網頁應用程式伺服器或資料庫），遵循標準 npm 套件規範（具備 `bin`、`exports`、`files`、`engines` 欄位與 MIT 授權），並於目錄內以 `.gitattributes` 強制統一 `LF` 換行格式，確保 `bin/cli.js` 的 `#!/usr/bin/env node` 在 Windows、macOS 與 Linux 上皆可跨平台直接執行。

---

## 目錄

- [設計動機、哲學與學習目標](#設計動機哲學與學習目標)
- [技術棧與依賴清冊](#技術棧與依賴清冊)
- [系統架構與核心流程](#系統架構與核心流程)
- [核心模組設計解析](#核心模組設計解析)
- [語法規範與輸出格式](#語法規範與輸出格式)
- [CLI 指令參考與實機實測展示](#cli-指令參考與實機實測展示)
- [自動化測試項目與驗證結果](#自動化測試項目與驗證結果)
- [快速安裝、使用方式與程式化 API](#快速安裝使用方式與程式化-api)
- [跨平台相容性與品質檢核](#跨平台相容性與品質檢核)
- [檔案結構](#檔案結構)
- [已知限制與延伸方向](#已知限制與延伸方向)
- [授權與參考資料](#授權與參考資料)

---

## 設計動機、哲學與學習目標

HTML 初學者在製作多頁靜態網站時，常遇到導覽列（Navbar）、頁尾（Footer）、卡片（Card）需要在每個頁面重複貼上、修改一處就要改動多檔的痛點；但若直接導入前端框架（React / Vue / Vite），又會引入打包組態、路由與相對路徑等過高的學習門檻。

`html-block-assembler` 以「**零組態、低認知負荷、絕不破壞既有檔案**」為核心出發點，確立四大設計哲學：

| 設計原則 | 具體做法與理由 |
|---|---|
| **單層平鋪架構** | `src/pages/` 與 `src/blocks/` 僅掃描第一層 `.html` 檔案，不使用子資料夾；若偵測到子目錄會印出黃色警告並略過，避免初學者陷入相對路徑混亂。 |
| **直接輸出至專案根目錄** | 預設將組裝後的 `.html` 輸出到 `./`（專案根目錄），因此頁面中的 `css/style.css`、`js/`、`images/` 靜態資源路徑完全不需調整。 |
| **單點覆寫、不刪除任何檔案** | 僅針對 `src/pages/*.html` 執行同名 `.html` 覆寫，**絕不清空輸出目錄**，保護根目錄既有的 `css/`、`images/` 與其他檔案。 |
| **對初學者友善的容錯機制** | 找不到區塊、缺少 `src`、循環引用、誤寫自閉合 `<block />` 或漏寫 `</block>` 時，均於終端機印出繁體中文錯誤，並在 HTML 原位插入醒目紅框提示，不中斷其餘頁面的建置。 |

### 學習目標

1. 實踐 **DOM/AST 驅動的 HTML 模板編譯引擎**（以 `node-html-parser` 解析 `<block>` 與 `<slot>` 節點，拒絕以脆弱的 Regex 解析 HTML 標籤）。
2. 設計 **不可變原始碼 + 單次前向位移掃描**（Offset-Safe Replacement）演算法，確保多同層區塊長度劇烈變化時不會發生位移錯亂。
3. 透過 **原始碼層級字元掃描器** 補足 HTML 解析器對自閉合 / 未閉合自訂標籤的寬容盲區，建立嚴格語法檢查。
4. 實作具備 **輸出目錄排除與防抖（Debounce）** 的檔案監聽機制，徹底杜絕 watch 模式無限重編迴圈。
5. 使用 Node.js 內建 API（`util.parseArgs`、`node:test`、`node:assert/strict`）打造輕量、可測試、跨平台的標準 npm CLI 套件。

---

## 技術棧與依賴清冊

- **執行環境**：Node.js `>=18.3.0`（原生 ESM `"type": "module"`、`node:util` 的 `parseArgs`、`node:test` 測試執行器、`performance.now()`）
- **套件管理與跨平台規範**：npm（`package.json` `bin` + `exports`）、`.gitattributes`（強制全目錄文字檔 `eol=lf`）

| 依賴套件 | 版本範圍 | 用途說明 |
|---|---|---|
| `node-html-parser` | `^7.0.1` | 將 HTML 原始碼解析為 DOM/AST，取得 `<block>` 與 `<slot>` 節點及其原始碼位移範圍（`element.range`） |
| `chokidar` | `^4.0.3` | `watch` 模式跨平台檔案系統監聽（支援 `awaitWriteFinish` 等待寫入穩定） |
| `picocolors` | `^1.1.1` | 輕量無依賴的終端機 ANSI 著色工具，呈現 `ℹ` / `✔` / `⚠` / `✖` 彩色繁體中文訊息 |

> 設計原則：除上述 3 個精簡執行期依賴外，參數解析與測試框架皆直接使用 Node.js 內建模組，安裝快速且無需額外建置工具。

---

## 系統架構與核心流程

### 1. CLI 模組分層架構

```mermaid
flowchart LR
    User["使用者終端機<br/>npx html-block init / build / watch"] --> CLI["bin/cli.js<br/>參數解析 (util.parseArgs)<br/>指令分派與訊號處理"]

    CLI -- "init" --> Init["lib/init.js<br/>範本結構產生器 (冪等不覆寫)"]
    CLI -- "build" --> Compiler["lib/compiler.js<br/>核心編譯引擎<br/>AST 解析 + 嚴格語法掃描"]
    CLI -- "watch" --> Watcher["lib/watcher.js<br/>檔案監聽器 (chokidar)<br/>防無限迴圈 + 80ms 防抖"]

    Watcher -- "首次建置 &amp; 變更重組" --> Compiler

    CLI --> Logger["lib/logger.js<br/>統一彩色終端機日誌 (picocolors)"]
    Init --> Logger
    Compiler --> Logger
    Watcher --> Logger

    Init -- "建立範例檔" --> SrcDir[("src/pages/*.html<br/>src/blocks/*.html<br/>css/style.css")]
    Compiler -- "單層平鋪讀取" --> SrcDir
    Compiler -- "同名單點覆寫" --> OutDir[("專案根目錄 / --out<br/>index.html 等組裝結果")]
    Watcher -- "僅監聽 src/ 內 .html" --> SrcDir
```

### 2. 核心編譯管線（`compilePage` / `expandHtml` / `buildBlock`）

```mermaid
flowchart TD
    Start["讀取 src/pages/*.html<br/>readSourceFile (自動剝除 UTF-8 BOM)"] --> Scan["平行分析原始碼"]

    subgraph Analyze["雙軌分析 (不可變原始碼)"]
        direction LR
        AST["node-html-parser<br/>尋找所有 block 元素與 range"]
        Strict["scanBlockSyntax 字元掃描器<br/>偵測自閉合 / 未閉合 / 多餘結束標籤"]
    end

    Scan --> AST
    Scan --> Strict
    AST --> Merge["合併待替換區間 regions<br/>依 start 升冪排序，語法錯誤優先 (priority 0 &lt; 1)"]
    Strict --> Merge

    Merge --> Loop["單次前向掃描拼接 (cursor 跳過重疊巢狀區間)"]
    Loop --> IsErr{"該區間是<br/>語法錯誤？"}

    IsErr -- "是" --> ErrBox["記錄錯誤並替換為紅框提示<br/>保留後續頁面內容不被吞掉"]
    IsErr -- "否 (DOM 元素)" --> Validate["檢查 src 屬性、區塊檔是否存在<br/>與 context.chain 循環引用"]

    Validate -- "缺失或循環" --> ErrBox
    Validate -- "通過" --> Recurse["讀取區塊檔並遞迴呼叫 expandHtml<br/>(chain 加入當前區塊路徑)"]
    Recurse --> Slot["若有外部子內容亦遞迴展開<br/>呼叫 applySlots 替換 slot 或保留預設值"]
    Slot --> Interp["interpolate 插值替換<br/>key / key | 預設文字"]
    Interp --> Comment["依 --no-comments 決定是否包覆<br/>BLOCK START / END 邊界註解"]

    ErrBox --> Join["pieces.join 組合完成 HTML"]
    Comment --> Join
    Join --> FinalClean["最終 interpolate 清理殘留佔位符<br/>首行加上防呆警告註解"]
    FinalClean --> Write["單點覆寫輸出至 outDir/page.html"]
```

### 3. `watch` 模式防無限迴圈與防抖流程

```mermaid
flowchart LR
    Boot["啟動 watchProject"] --> First["執行首次完整 buildProject"]
    First --> Watch["chokidar.watch(srcDir)<br/>ignoreInitial: true"]
    Watch --> Filter{"createIgnoreFilter<br/>(srcDir, outDir)"}

    Filter -- "位於 outDir 且不在 srcDir<br/>(如根目錄 index.html)" --> Ignore1["忽略 (防無限迴圈)"]
    Filter -- "非 .html 且非目錄" --> Ignore2["忽略"]
    Filter -- "srcDir 內目錄或 .html" --> WriteWait["awaitWriteFinish<br/>stabilityThreshold: 120ms<br/>pollInterval: 30ms"]

    WriteWait --> Events["add / change / unlink 事件"]
    Events --> Debounce["scheduleRebuild<br/>80ms 防抖合併連續寫入"]
    Debounce --> Rebuild["重新執行 buildProject<br/>輸出耗時 (ms) 與錯誤數"]
```

---

## 核心模組設計解析

### 1. `bin/cli.js` — 命令列進入點

- **執行權限與環境防護**：第一行宣告 `#!/usr/bin/env node`（純 LF 換行）；啟動時檢查 `typeof parseArgs !== 'function'`，若使用者誤在 Node.js `<18.3.0` 環境執行，會印出明確中文升級提示而非難懂的 `TypeError`。
- **否定式參數預處理**：由於 Node 內建 `util.parseArgs` 不支援 `--no-xxx` 否定式選項，`preprocessArgs()` 先將 `--no-comments` 攔截並轉為布林旗標，再以 `strict: true` 交由 `parseArgs` 驗證其餘旗標（`--src`、`--out`、`--comments`、`-h/--help`、`-v/--version`）。
- **子指令與結束碼**：分派 `init`、`build`、`watch`；`build` 若有任何編譯錯誤會設定 `process.exitCode = 1`（方便 CI 偵測）；`watch` 註冊 `SIGINT` 與 `SIGTERM` 監聽器以呼叫 `close()` 優雅結束。

### 2. `lib/compiler.js` — 核心編譯引擎

- **DOM/AST 展開與字元掃描器的精確分工**：
  - 正常區塊展開 100% 透過 `node-html-parser` v7 的 DOM/AST（設定 `comment: true` 與 `blockTextElements: { script, noscript, style, pre }`）定位 `<block>` 與 `<slot>`。
  - 由於 HTML 解析器對自閉合 `<block />` 會視為空元素、對未閉合 `<block>` 會將後續內容誤納為子節點或直接丟棄，因此設計了原始碼層級的字元掃描器 `scanBlockSyntax()` 與 `inspectStartTag()`（不使用 Regex）：會自動跳過 `<!-- ... -->` 註解、辨識屬性單雙引號內的 `>` 避免誤判，並以堆疊配對精準抓出 `self-closing`、`unclosed` 與 `stray-end` 三種語法錯誤。
- **位移安全（Offset-Safe）替換**：
  - 所有待替換區間 `regions` 的 `[start, end]` 位移均參照「不可變」的原始碼 `html`，依 `start` 升冪與 `priority`（語法錯誤 `0` 優先於正常 DOM `1`）排序。
  - 單次前向掃描搭配 `cursor` 記錄上一個區間結尾：巢狀 `<block>` 因 `region.start < cursor` 會自動跳過，交由外層遞迴展開，同時避免前一個區塊展開長度劇烈增減導致後續位移偏移。
- **路徑正規化、循環防護與插槽插值**：
  - `toBlockFileName()` 會自動補齊 `.html` 副檔名並取 basename（同時相容 `/` 與 Windows `\` 分隔符），讓 `navbar`、`navbar.html`、`../blocks/navbar.html` 皆解析至 `src/blocks/navbar.html`。
  - `context.chain` 沿遞迴呼叫鏈追蹤已開啟的區塊絕對路徑，一旦重複出現即回報呼叫鏈（例如 `a.html → b.html → a.html`）並插入錯誤提示框。
  - `applySlots()` 以傳入的外部子內容取代 `<slot>`（若未傳入則保留 `<slot>` 內預設內容；若區塊檔內沒有 `<slot>` 卻傳入子內容，則印出黃色警告提示內容將被忽略）。
  - `interpolate()` 支援 `{{key}}` 與 `{{key | 預設文字}}`（`<block>` 屬性名稱自動轉為小寫），最後於頁面層級再執行一次 `interpolate(expanded.html, {})` 清空所有未提供且無預設值的佔位符。
  - `readSourceFile()` 自動偵測並移除檔案開頭的 UTF-8 BOM（`\uFEFF`），避免 Windows 編輯器存檔時讓隱形字元滲入區塊展開位置。

### 3. `lib/watcher.js` — 即時監聽模組

- **`createIgnoreFilter(srcDir, outDir)` 雙重防護**：只對 `srcDir` 啟動 `chokidar.watch`，並顯式過濾「位於 `outDir` 但不在 `srcDir` 內」的所有檔案，確保編譯輸出至根目錄的 `index.html` 絕不會反過來觸發監聽。
- **寫入穩定與防抖**：啟用 `awaitWriteFinish: { stabilityThreshold: 120, pollInterval: 30 }` 等待編輯器寫檔完成，並在 `scheduleRebuild()` 以 `80 ms` 計時器合併瞬間多次事件，印出觸發事件類型（`新增` / `變更` / `刪除`）、相對路徑與重新組裝耗時。

### 4. `lib/init.js` — 範例專案初始化器

- 內建 `SAMPLES` 定義 5 個開箱即用的範例檔案：`src/pages/index.html`、`src/blocks/navbar.html`、`src/blocks/footer.html`、`src/blocks/card.html`、`css/style.css`。
- `initProject()` 逐一檢查目標檔案是否已存在，**只建立不存在的檔案**，已存在的檔案一律略過並回報 `created` 與 `skipped` 清單，重複執行不會覆蓋使用者的作品。

### 5. `lib/logger.js` — 統一終端機日誌

- `createLogger({ silent })` 封裝 7 種輸出方法：`info`（青色 `ℹ`）、`success`（綠色 `✔`）、`warn`（黃色 `⚠`）、`error`（紅色 `✖`，寫入 `stderr`）、`plain`、`dim`、`title`。
- 支援 `silent: true` 靜音模式，讓自動化測試可乾淨驗證錯誤與警告行為而不汙染測試輸出。

---

## 語法規範與輸出格式

### 嚴格語法規範：`<block>` 必須成對閉合

```html
<!-- 正確 -->
<block src="navbar.html"></block>

<!-- 錯誤：不支援自閉合 /> -->
<block src="navbar.html" />

<!-- 錯誤：缺少結束標籤 </block> -->
<block src="navbar.html">
```

> **設計原因**：在 HTML5 語意中，自訂標籤 `<block />` 的斜線會被瀏覽器忽略並視為開啟標籤，導致後方整段頁面被吞進 `<block>` 內。嚴格掃描器會只替換掉該不合法標籤本身，**完整保留後續頁面內容**；且 HTML 註解 `<!-- ... -->` 內的範例寫法不會被誤報。

### 區塊引用、屬性插值與 `<slot>` 插槽

```html
<!-- src/blocks/card.html -->
<article class="card">
  <h2>{{title | 未命名區塊}}</h2>
  <p>{{desc | 這張卡片還沒有描述。}}</p>
  <div class="card-body">
    <slot>預設內容（未傳入子元素時保留）</slot>
  </div>
</article>
```

```html
<!-- src/pages/index.html -->
<block src="card.html" title="免費模板" desc="開箱即用的 HTML 版面">
  <p>透過 slot 傳入的自訂內文</p>
</block>

<!-- 省略 .html 副檔名與預設值示範 -->
<block src="card" title="預設值示範"></block>
```

| 語法 / 情境 | 編譯行為 |
|---|---|
| `src="navbar"` / `src="../blocks/navbar.html"` | 一律正規化為 `src/blocks/navbar.html` |
| `{{key}}` 有傳屬性 / 沒傳屬性 | 替換為屬性值 / 清成空字串 `""`（不殘留 `{{...}}`） |
| `{{key \| 預設文字}}` 沒傳屬性 / 傳入空字串 `""` | 使用 `預設文字` / 使用空字串 `""` |
| `<block>內有內容</block>` 對應 `<slot>` | 以遞迴展開後的外部內容取代 `<slot>` |
| `<block></block>` 對應 `<slot>預設</slot>` | 保留 `<slot>` 內部預設內容 |
| 區塊檔無 `<slot>` 卻傳入子內容 | 保留區塊原貌，終端機印出黃色警告 |

### 產出結果與防呆註解

每個輸出頁面第一行都會自動注入防呆警告註解，每個展開區塊前後預設附上邊界註解（加上 `--no-comments` 可省略邊界註解）：

```html
<!-- ⚠️ 警告：此檔案由 html-block 自動組裝生成，請勿直接修改！請至 src/pages/index.html 進行編輯 ⚠️ -->
...
<!-- [BLOCK START: src/blocks/navbar.html] -->
<nav class="navbar">...</nav>
<!-- [BLOCK END: src/blocks/navbar.html] -->
```

### 錯誤與警告處理總表

| 異常情境 | 終端機輸出 | HTML 產出與流程影響 |
|---|---|---|
| 找不到區塊檔 / 缺少 `src` 屬性 | `stderr` 印紅色 `✖` 錯誤 | 原位插入 `<!-- [ERROR: ...] -->` 紅框，建置不中斷，結束碼 `1` |
| `<block />` 自閉合 / 缺少 `</block>` / 多餘 `</block>` | `stderr` 印紅色 `✖` 語法錯誤 | 只替換不合法標籤本身，**不吞掉後續內容**，結束碼 `1` |
| 循環引用（`a.html → b.html → a.html`） | `stderr` 印紅色 `✖` 呼叫鏈錯誤 | 中止該區塊展開並插入紅框，防止無限遞迴，結束碼 `1` |
| `src/pages/` 或 `src/blocks/` 出現子目錄 | `stdout` 印黃色 `⚠` 警告 | 忽略該子目錄（遵守單層平鋪約束），不影響其餘頁面 |
| 區塊檔沒有 `<slot>` 卻傳入子內容 | `stdout` 印黃色 `⚠` 警告 | 忽略多餘子內容，正常完成組裝 |

---

## CLI 指令參考與實機實測展示

### 指令與參數選項一覽

| 指令 / 選項 | 預設值 | 說明 |
|---|---|---|
| `html-block init` | — | 在當前目錄建立標準範例結構（不覆寫既有檔案） |
| `html-block build [選項]` | — | 將 `src/pages/*.html` 組裝並單點覆寫輸出至目標目錄 |
| `html-block watch [選項]` | — | 先執行一次完整組裝，接著監聽 `src/` 的 `.html` 變更自動重組 |
| `--src <dir>` | `./src` | 指定來源目錄（內含 `pages/` 與 `blocks/`） |
| `--out <dir>` | `./` | 指定輸出目錄（預設為專案根目錄） |
| `--no-comments` | 關閉 | 不產生 `[BLOCK START/END]` 區塊邊界註解（`build` 與 `watch` 皆支援） |
| `-h`, `--help` | — | 顯示繁體中文指令說明與範例 |
| `-v`, `--version` | — | 顯示套件版本號（`1.0.0`） |

### 實機終端機實測輸出

以下皆為在獨立暫存目錄以 `node ./bin/cli.js` 實際執行所擷取的真實輸出（環境：Windows / Node.js `v26.12.1`）：

#### 1. 檢視版本與說明（`--version` / `--help`）

```text
$ node ./bin/cli.js --version
1.0.0

$ node ./bin/cli.js --help

html-block v1.0.0 — 建置期 HTML 區塊組裝器（專為 HTML 初學者設計）

用法
  npx html-block <指令> [選項]

指令
  init     在當前目錄建立標準範例結構（src/pages、src/blocks、css）
  build    把 src/pages/*.html 組裝成完整網頁，輸出到專案根目錄
  watch    組裝一次之後，持續監聽 src/ 的變更並自動重新組裝

選項
  --src <dir>     來源目錄（預設：./src）
  --out <dir>     輸出目錄（預設：./，也就是專案根目錄）
  --no-comments   不產生 [BLOCK START/END] 區塊邊界註解
  -h, --help      顯示這份說明
  -v, --version   顯示版本號碼

範例
  # 一鍵建立範例並組裝
  npx html-block init
  npx html-block build

  # 輸出到別的資料夾，並且不要區塊邊界註解
  npx html-block build --out dist --no-comments
```

#### 2. 初始化專案與冪等保護（`init` 執行兩次）

```text
$ node ./bin/cli.js init
ℹ 正在建立範例結構…
✔ 已建立 src/pages/index.html
✔ 已建立 src/blocks/navbar.html
✔ 已建立 src/blocks/footer.html
✔ 已建立 src/blocks/card.html
✔ 已建立 css/style.css

接下來可以這樣做：
  npx html-block build    # 組裝成根目錄的 index.html
  npx html-block watch    # 邊改邊看，自動重新組裝

提示：請到 src/pages/index.html 編輯內容，根目錄的 index.html 是自動產生的。

$ node ./bin/cli.js init
ℹ 正在建立範例結構…
ℹ 已存在，略過：src/pages/index.html
ℹ 已存在，略過：src/blocks/navbar.html
ℹ 已存在，略過：src/blocks/footer.html
ℹ 已存在，略過：src/blocks/card.html
ℹ 已存在，略過：css/style.css
ℹ 所有範例檔案都已經存在，沒有任何變更。
```

#### 3. 預設組裝與自訂輸出目錄（`build` / `build --out dist --no-comments`）

```text
$ node ./bin/cli.js build
ℹ 開始組裝：src → .
✔ 已輸出 index.html（2.9 KB）

✔ 組裝完成：共 1 個頁面，耗時 109.8 ms

$ node ./bin/cli.js build --out dist --no-comments
ℹ 開始組裝：src → dist
✔ 已輸出 dist/index.html（2.5 KB）

✔ 組裝完成：共 1 個頁面，耗時 103.8 ms
```

節錄預設組裝產出的 `index.html`（已展開 `navbar.html`、`card.html` 屬性與 `<slot>`、預設值與 `footer.html`）：

```html
<!-- ⚠️ 警告：此檔案由 html-block 自動組裝生成，請勿直接修改！請至 src/pages/index.html 進行編輯 ⚠️ -->
<!DOCTYPE html>
<html lang="zh-Hant">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>我的第一個網站</title>
  <link rel="stylesheet" href="css/style.css">
</head>
<body>
  <!-- ① 引用區塊：src 直接寫檔名，工具會到 src/blocks/ 底下找 -->
  <!-- [BLOCK START: src/blocks/navbar.html] -->
<nav class="navbar">
  <a class="navbar-brand" href="index.html">MySite</a>
  ...
  <p class="navbar-hint">目前頁面：首頁</p>
</nav>
<!-- [BLOCK END: src/blocks/navbar.html] -->
```

#### 4. `watch` 模式自動重組與防無限迴圈實測

於監聽啟動後修改 `src/blocks/navbar.html`，可觀察到僅觸發一次自動重組（`22.3 ms`），輸出至根目錄的 `index.html` 被過濾器安全忽略，未造成重複觸發：

```text
ℹ 正在進行首次組裝：src → .
✔ 已輸出 index.html（2.9 KB）
✔ 重新組裝完成：1 個頁面（耗時 122.0 ms）
ℹ 👀 正在監控：src（只監控 .html 檔案）
ℹ 📦 編譯輸出：.
ℹ 已忽略輸出目錄內的 .html 檔案，避免編譯結果觸發無限迴圈。按 Ctrl+C 結束。
ℹ 偵測到檔案變更：src/blocks/navbar.html
✔ 已輸出 index.html（2.9 KB）
✔ 重新組裝完成：1 個頁面（耗時 22.3 ms）
```

#### 5. 錯誤容錯與單層平鋪警告實測（exit code `1`）

同時測試子目錄 `src/pages/sub/ignored.html`、自閉合 `<block src="a.html" />`、不存在區塊 `missing.html`、以及循環引用 `a.html ↔ b.html`：

```text
$ node ./bin/cli.js build
ℹ 開始組裝：src → .
⚠ 為避免路徑混亂，本工具僅支援單層平鋪檔案，已忽略子目錄：src/pages/sub
✖ <block> 不支援自閉合 /> 寫法，請使用完整的 <block src="..."></block>。
✖ 找不到區塊 missing.html（預期路徑：src/blocks/missing.html）。
✖ 偵測到循環引用：a.html → b.html → a.html。已中止這個區塊的展開，避免無限迴圈。
✔ 已輸出 demo.html（1.4 KB）

✖ 組裝完成，但有 3 個錯誤（已產生 1 個頁面，耗時 204.4 ms）
# Exit code: 1
```

---

## 自動化測試項目與驗證結果

本專案以 Node.js 內建 `node --test` 撰寫 `test/compiler.test.js`，所有測試均在系統暫存目錄（`os.tmpdir()`）動態建立隔離專案並於 `finally` 清除，完全不汙染工作區。

### 測試案例分組清冊（共 24 項）

| 測試分組 | 測試數 | 涵蓋驗證項目 | 實測結果 |
|---|---:|---|---|
| **純函式工具** | 4 | `interpolate` 基本插值 / 預設值 / 空白容錯、`toBlockFileName` 副檔名補齊與跨平台斜線處理 | ✅ 4/4 |
| **核心編譯行為** | 7 | 區塊展開 + 插值 + 插槽、邊界註解開關（`--no-comments`）、找不到區塊錯誤框、循環引用攔截、非循環巢狀引用、無預設值佔位符清空、頁面層級預設值 | ✅ 7/7 |
| **多同層位移安全** | 2 | 同層多區塊長度暴增/縮減（`big`/`tiny`/`mid`）之 `range` 位移安全與靜態內容保留、巢狀區塊不重複替換 | ✅ 2/2 |
| **嚴格語法規範** | 5 | 自閉合 `<block />` 不吞後續內容、未閉合 `<block>` 不吞後續內容、多餘 `</block>` 偵測、HTML 註解內不誤判、正常巢狀配對不誤報 | ✅ 5/5 |
| **專案建置與安全鐵律** | 6 | 頁首防呆警告註解、不刪除輸出目錄既有檔案、只單點覆寫 `src/pages/*.html`、子目錄忽略警告（單層平鋪）、自訂 `--out` 目錄、UTF-8 BOM 不滲入輸出 | ✅ 6/6 |

### 實機 `npm test` 執行紀錄

```text
> html-block-assembler@1.0.0 test
> node --test

✔ interpolate：{{key}} 取屬性值，沒有就清成空字串 (2.4053ms)
✔ interpolate：{{key | 預設文字}} 支援預設值 (0.4356ms)
✔ interpolate：佔位符前後空白不影響解析 (0.2634ms)
✔ toBlockFileName：支援省略副檔名與相對路徑 (0.4044ms)
✔ 基本組裝：區塊展開 + 屬性插值 + 插槽 (78.1362ms)
✔ 區塊邊界註解：預設開啟，--no-comments 可關閉 (13.091ms)
✔ 找不到區塊：不會崩潰，改成錯誤提示框 (2.851ms)
✔ 循環引用：被攔截並回報中文錯誤 (15.7322ms)
✔ 巢狀引用：區塊可以互相引用（無循環時） (14.4184ms)
✔ 未傳入且無預設值的佔位符最終清成空字串 (10.1926ms)
✔ 頁面層級的佔位符：無屬性來源時使用預設值 (2.4094ms)
✔ 多同層 block：前一個區塊展開後長度大變，不會錯亂後續區塊的位移 (18.3368ms)
✔ 多同層 block：巢狀區塊不會被重複替換 (16.7535ms)
✔ 嚴格語法：自閉合 <block /> 視為語法錯誤，且不會吞掉後面的內容 (6.7268ms)
✔ 嚴格語法：未閉合的 <block> 視為語法錯誤，且不會吞掉後面的內容 (6.6749ms)
✔ 嚴格語法：多餘的 </block> 結束標籤會被偵測 (2.3814ms)
✔ 嚴格語法：HTML 註解裡的 <block /> 不會被誤判成語法錯誤 (8.7338ms)
✔ 嚴格語法：巢狀 <block> 正常配對時不會誤報 (13.7574ms)
✔ build：輸出檔案第一行一定是防呆警告註解 (16.1951ms)
✔ build：絕對不會刪除輸出目錄裡既有的檔案 (19.1668ms)
✔ build：只輸出 src/pages 底下的同名 .html（單點覆寫） (41.9294ms)
✔ build：子目錄會被忽略並印出警告（單層平鋪約束） (18.5779ms)
✔ compilePage：輸出到自訂的 out 目錄 (12.041ms)
✔ 來源檔案帶 UTF-8 BOM 時，BOM 不會滲入組裝結果 (18.1989ms)
ℹ tests 24
ℹ suites 0
ℹ pass 24
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 1321.2543
```

---

## 快速安裝、使用方式與程式化 API

### 1. 本機原始碼開發與執行

```bash
# 進入專案目錄並安裝依賴（需 Node.js >= 18.3.0）
npm install

# 執行 24 項自動化單元測試
npm test

# 使用 npm scripts 或直接呼叫 CLI
npm run init          # 等同 node ./bin/cli.js init
npm run build         # 等同 node ./bin/cli.js build
npm run watch         # 等同 node ./bin/cli.js watch
```

### 2. 透過 npm 套件使用

```bash
# 免安裝直接執行
npx html-block-assembler init
npx html-block-assembler build
npx html-block-assembler watch

# 或全域安裝後使用短指令 html-block
npm install -g html-block-assembler
html-block init
html-block build --out dist --no-comments
```

### 3. 程式化 ESM API（`package.json` `exports`）

除了 CLI 之外，本套件亦透過 `exports` 匯出核心模組供其他 Node.js 腳本呼叫：

```js
import { buildProject, compileHtml, compilePage } from 'html-block-assembler';
// 或指定子路徑：'html-block-assembler/compiler'
import { watchProject, createIgnoreFilter } from 'html-block-assembler/watcher';
import { initProject } from 'html-block-assembler/init';

initProject({ cwd: './my-site' });
const result = buildProject({ cwd: './my-site', srcDir: 'src', outDir: '.', comments: true });
console.log(`已編譯 ${result.count} 頁，耗時 ${result.durationMs.toFixed(1)} ms`);
```

---

## 跨平台相容性與品質檢核

- **Shebang 與換行格式**：`bin/cli.js` 第一行為 `#!/usr/bin/env node`；經實測盤點，專案內全部 12 個檔案皆為純 **UTF-8（無 BOM）+ LF 換行**（`CRLF = 0`），並由 `.gitattributes` 明確鎖定 `* text=auto eol=lf`，避免在 Windows 檢出後於 Unix / macOS 出現 `/usr/bin/env: 'node\r': No such file or directory` 錯誤。
- **Windows PowerShell 相容性**：`package.json` 內建 `scripts`（`init`、`build`、`watch`、`test`）均直接呼叫跨平台的 `node ./bin/cli.js ...` 與 `node --test`，不含 Unix 專屬環境變數前綴或 Shell 語法，在 Windows PowerShell 5.1、PowerShell 7、macOS 與 Linux 下皆可直接執行。
- **Git 忽略規則保護**：目錄內的 `.gitignore` 特別加入 `!lib/`，避免受上層儲存庫 Python 規則影響而誤忽略 `lib/` 核心程式碼。

---

## 檔案結構

```text
HW07-/
├── bin/
│   └── cli.js                  # CLI 進入點（util.parseArgs、--no-comments 預處理、訊號處理）
├── lib/
│   ├── compiler.js             # 核心編譯引擎（node-html-parser AST、scanBlockSyntax、slot、插值）
│   ├── watcher.js              # Watch 模式（chokidar、createIgnoreFilter、80ms 防抖）
│   ├── init.js                 # init 範例產生器（5 個範例檔、冪等不覆寫）
│   └── logger.js               # 彩色繁體中文終端機日誌（picocolors）
├── test/
│   └── compiler.test.js        # 24 項 Node.js 原生單元與整合測試（node --test）
├── .gitattributes              # 強制本目錄文字檔維持 LF 換行（保護 shebang）
├── .gitignore                  # 忽略 node_modules、編譯產出，並以 !lib/ 保護核心目錄
├── package.json                # 套件中繼資料（bin / exports / files / engines / scripts）
├── package-lock.json           # 依賴鎖定檔
├── LICENSE                     # MIT 授權條款
└── README.md                   # 本專案技術文件
```

---

## 已知限制與延伸方向

- **目前設計邊界**：
  - **刻意限制單層平鋪**：不支援 `src/pages/` 或 `src/blocks/` 下的多層子目錄（防止初學者迷失相對路徑），若需大型多層級靜態網站建議評估 Astro 或 Eleventy。
  - **單一匿名插槽**：目前僅支援單一預設 `<slot>`，尚未實作具名插槽（如 `<slot name="header">`）。
  - **插值順序與跳脫**：屬性插值 `interpolate()` 在 `applySlots()` 之後執行，且預設直接代入原始字串（未做 HTML 實體跳脫），撰寫屬性值時需注意避免誤注入未預期 HTML。
  - **僅負責建置期組裝**：未內建本機 HTTP 預覽伺服器或瀏覽器 Live Reload，開發時可搭配 VS Code Live Server 延伸模組使用。
- **未來可延伸方向**：
  - 擴充 `test/` 涵蓋 `bin/cli.js` 子進程端對端測試、`init.js` 冪等性測試與 `watcher.js` 過濾器測試。
  - 支援具名 `<slot name="...">` 與可選的 HTML 跳脫插值語法。
  - 支援全域資料檔（例如 `site.json`）供頁面與區塊共享站台層級變數（如網站標題、年份與社群連結）。

---

## 授權與參考資料

- **授權**：MIT © 2026 NaroFeng — 詳見 [LICENSE](./LICENSE)
- **參考資料**：
  - [Node.js `util.parseArgs` Documentation](https://nodejs.org/api/util.html#utilparseargsconfig)
  - [Node.js Built-in Test Runner (`node:test`)](https://nodejs.org/api/test.html)
  - [node-html-parser](https://github.com/taoqf/node-html-parser)
  - [chokidar](https://github.com/paulmillr/chokidar)
  - [picocolors](https://github.com/alexeyraspopov/picocolors)
