# Git & GitHub 協作流程視覺化指南與 Fork 實戰紀錄

> 現代軟體工程 · HW4 · 以 **真實雙倉庫（Upstream / Fork）實戰** 與 **5 頁純靜態視覺化圖解教學網頁** 記錄完整的 `Fork → Clone → Branch → Commit → Push → Pull Request → Rebase → Merge` 協作流程，並透過 **Git Submodule** 將主教材倉庫與 Fork 演練倉庫掛載整合至課程專案。

> **開源與 Submodule 說明**：本作業的網頁與筆記內容以兩個獨立的 **Git Submodule**（`git-examples` 與 `my-fork-examples`，定義於根目錄 `.gitmodules`）掛載於本資料夾下；線上完整教材已透過 GitHub Pages 部署於 **[se-111410545.github.io/git-examples](https://se-111410545.github.io/git-examples/)**。本文件整理兩份 Submodule 的真實版本對照、Git 提交與 PR #1 紀錄、完整協作流程圖，以及 5 頁教材的實機截圖與本機預覽指引。

---

## 目錄

- [學習目標與實作演進](#學習目標與實作演進)
- [內容結構與技術棧](#內容結構與技術棧)
- [Git 分支與 Fork / PR 協作流程](#git-分支與-fork--pr-協作流程)
- [兩個 Submodule 對照與實作內容盤點](#兩個-submodule-對照與實作內容盤點)
- [教學網頁畫面展示與導覽](#教學網頁畫面展示與導覽)
- [本機瀏覽與 Submodule 初始化指引](#本機瀏覽與-submodule-初始化指引)
- [檔案結構](#檔案結構)
- [參考資源](#參考資源)

---

## 學習目標與實作演進

1. **掌握 Branch 隔離開發**：透過 `feature/git-branch-doc` 分支練習建立、提交、推送與合併流程，避免直接修改 `main` 主線。
2. **完成真實 Fork + Upstream + Pull Request 閉環**：將上游倉庫（`se-111410545/git-examples`）Fork 至個人帳號（`NaroFeng/git-examples`），分離設定 `origin` 與 `upstream`，從 `upstream/main` 切出乾淨的功能分支（`feat/fork-tutorial`）送出 **PR #1** 並完成合併。
3. **理解 Out-of-date 與 Rebase 同步**：在真實演練中記錄為何不可從自己的 `origin/main` 切分支（避免夾帶個人紀錄 `myfork.md`），以及如何以 `git fetch upstream` + `git rebase upstream/main` 保持 PR 分支線性與最新。
4. **將指令轉化為視覺化教材**：以 5 頁單檔深色主題 HTML + 內嵌 SVG 流程圖網頁，將每一步指令與背後的「為什麼」整理為可於 GitHub Pages 直接閱讀的入門指南。
5. **實踐 Git Submodule 整合管理**：在課程主倉庫以 `.gitmodules` 同時追蹤上游成品倉庫與 Fork 練習倉庫的指定 Commit。

### 實作演進紀錄（依據真實 Git 歷史）

| 階段 | 倉庫 / 分支 | Commit | 實作內容 |
|---|---|---|---|
| 初始化 | `git-examples` (`main`) | `8f105a2` | 建立倉庫基礎檔案（`.gitignore`、`LICENSE`、`README.md`） |
| 分支文件練習 | `git-examples` (`feature/git-branch-doc`) | `5c6797e` | 新增 `gitBranch.md`（Git Branch 基本指令、衝突合併與命名建議） |
| Fork 初期練習 | `my-fork-examples` (`main`) | `816ed66` | 於個人 Fork 的 `main` 分支新增 `myfork.md`（Fork 練習紀錄） |
| 視覺化網頁製作 | `git-examples` (`main`) | `cc7a8fa`、`a0f89a5` | 新增 `gitBranchFlow.html`、`gitCompleteTutorial.html` 與首頁索引 `index.html` |
| Fork 功能分支與 PR #1 | `my-fork-examples` (`feat/fork-tutorial`) → `git-examples` (`main`) | `8869a59` → `a193c8c` | 從 `upstream/main`（`a0f89a5`）切出 `feat/fork-tutorial`，新增 `forkTutorial.html` 與 `forkExercise.md`，發起並合併 **PR #1** |
| 實戰流程紀錄與首頁整理 | `git-examples` (`main`) | `039ae46`、`3392c84`、`55e9271`、`515c6e2` | 新增 `practiceFlow.html`，並移除首頁 `.md` 卡片與失效的 `gitBranch.html` 連結，保留 4 張可正常存取的 HTML 教學卡片 |

---

## 內容結構與技術棧

- **網頁教學（5 頁純靜態 HTML）**：
  - **HTML5 + 內嵌 CSS3**：零外部套件、零框架、零建置步驟，單一 `.html` 檔即可離線或透過靜態伺服器直接開啟。
  - **視覺設計**：深藍漸層背景（`#0f172a` → `#1e3a8a`）、卡片懸停動畫、頁內錨點快速導覽列（`gitCompleteTutorial.html`、`forkTutorial.html`）、時間軸排版（`practiceFlow.html`）與紫框「💡 為什麼？」觀念說明區。
  - **內嵌向量圖表（Inline SVG）**：跨 4 頁主題教學共繪製 **10 張手寫 SVG 流程圖**（涵蓋分支分岔合併、Fork / Clone / Push / PR / Merge、上下游雙向同步與 8 步驟實戰全覽）。
- **文字速查筆記（Markdown）**：`gitBranch.md`、`forkExercise.md`，以及保留於 `my-fork-examples` `main` 分支的 `myfork.md`。
- **版本控管與部署**：Git、GitHub Fork / Pull Request、Git Submodule（`.gitmodules`）、GitHub Pages（部署自 `se-111410545/git-examples`）。

> 本教材為純靜態 HTML + CSS + SVG 網頁（未使用 JavaScript 腳本、後端伺服器或自動化測試框架），已於本機以靜態 HTTP 伺服器搭配 Chromium 逐頁確認 5 頁皆為 HTTP 200、零 Console 錯誤且首頁連結無斷鏈。

---

## Git 分支與 Fork / PR 協作流程

### 1. 雙倉庫協作架構（Upstream / Fork / Local）

```mermaid
flowchart LR
    subgraph Upstream["上游主倉庫 (upstream)<br/>se-111410545/git-examples"]
        U_MAIN["main 分支<br/>GitHub Pages 來源"]
    end

    subgraph Origin["個人 Fork 倉庫 (origin)<br/>NaroFeng/git-examples"]
        O_MAIN["main 分支<br/>(含獨立紀錄 myfork.md)"]
        O_FEAT["feat/fork-tutorial 分支<br/>(乾淨的 PR 貢獻分支)"]
    end

    subgraph Local["本機開發環境"]
        L_FORK["my-fork-examples/<br/>origin + upstream 雙遠端"]
        L_UP["git-examples/<br/>上游主線工作區"]
    end

    U_MAIN -- "1. Fork (網頁複製)" --> O_MAIN
    O_MAIN -- "2. git clone" --> L_FORK
    U_MAIN -. "3. git fetch upstream<br/>切出 feat/fork-tutorial / rebase" .-> L_FORK
    L_FORK -- "4. git push origin feat/fork-tutorial" --> O_FEAT
    O_FEAT -- "5. Pull Request #1 + Merge" --> U_MAIN
    U_MAIN -- "6. git pull 同步最新主線" --> L_UP
```

### 2. 本作業真實提交與分支拓樸

下圖對照兩個 Submodule 內實際的 Git 歷史，說明為何 `my-fork-examples` 要從 `upstream/main`（`a0f89a5`）切出 `feat/fork-tutorial`，以避免夾帶個人 `main` 分支上的 `816ed66`（`myfork.md`）：

```mermaid
flowchart LR
    C0["8f105a2<br/>Initial commit"] --> C1["5c6797e<br/>gitBranch.md<br/>(feature/git-branch-doc)"]
    C1 --> C2["cc7a8fa<br/>gitBranchFlow +<br/>gitCompleteTutorial"]
    C1 --> M1["816ed66<br/>myfork.md<br/>(my-fork-examples/main)"]
    C2 --> C3["a0f89a5<br/>index.html"]
    C3 --> F1["8869a59<br/>forkTutorial + forkExercise<br/>(my-fork-examples HEAD:<br/>feat/fork-tutorial)"]
    C3 --> P1["039ae46<br/>practiceFlow.html"]
    C3 --> PR1["a193c8c<br/>Merge PR #1"]
    F1 --> PR1
    P1 --> MG["3392c84<br/>Merge main"]
    PR1 --> MG
    MG --> C4["55e9271<br/>移除 .md 卡片"]
    C4 --> C5["515c6e2<br/>移除失效卡片<br/>(git-examples HEAD: main)"]
```

---

## 兩個 Submodule 對照與實作內容盤點

### 1. `git-examples` vs `my-fork-examples` 真實狀態對照

| 比較項目 | `HW04-github/git-examples` | `HW04-github/my-fork-examples` |
|---|---|---|
| **遠端來源（`.gitmodules`）** | `https://github.com/se-111410545/git-examples.git` | `https://github.com/NaroFeng/git-examples.git` |
| **本機設定 Remotes** | `origin` → `se-111410545/git-examples` | `origin` → `NaroFeng/git-examples`<br/>`upstream` → `se-111410545/git-examples` |
| **父倉庫鎖定 Commit** | `515c6e2` | `8869a59` |
| **目前檢出分支** | `main`（另有 `feature/git-branch-doc`） | `feat/fork-tutorial`（另有 `main` 指向 `816ed66`） |
| **角色定位** | 上游主倉庫、完整 5 頁教材成品與 GitHub Pages 部署來源 | Fork 協作演練工作區，保留送出 PR #1 時的分支快照 |
| **HTML 網頁數** | **5 頁**（含 `practiceFlow.html`） | **4 頁**（尚無 `practiceFlow.html`） |
| **`index.html` 狀態** | 已清理完成（4 張正常 HTML 卡片：`gitBranchFlow`、`gitCompleteTutorial`、`forkTutorial`、`practiceFlow`） | 早期版本 `a0f89a5`（6 張卡片，仍含 `.md` 卡片與 `gitBranch.html` 舊連結，不含 `practiceFlow`） |
| **Markdown 檔案** | `gitBranch.md`、`forkExercise.md`、`README.md` | 工作區相同；另於 `main` 分支（`816ed66`）保有 `myfork.md` |
| **其餘共用檔案差異** | 與 `my-fork-examples` 的 `gitBranchFlow.html`、`gitCompleteTutorial.html`、`forkTutorial.html`、`gitBranch.md`、`forkExercise.md` **實質內容完全一致**（僅部分檔案換行符號為 LF / CRLF 差異） | 同左 |

### 2. Markdown 學習與演練筆記盤點

| 檔案 | 所在位置 | 內容摘要 |
|---|---|---|
| `gitBranch.md` | 兩份 Submodule 皆有（`5c6797e`） | Git Branch 基礎速查筆記：查看/建立/切換/刪除分支、功能開發與衝突合併流程、分支圖與 `-u` 追蹤、分支命名規範（`feature/`、`fix/`、`hotfix/`、`docs/`）與指令總表。 |
| `forkExercise.md` | 兩份 Submodule 皆有（`8869a59`） | 本次 Fork 實作 7 步驟紀錄（Fork → Clone → 設定 `upstream` → 從 `upstream/main` 開 `feat/fork-tutorial` → Commit → Push → 發 PR）與 5 項核心心得。 |
| `myfork.md` | 僅存於 `my-fork-examples` 的 `main` 分支（`816ed66`） | 早期於個人 Fork `main` 分支寫下的練習紀錄，正好作為「從 `upstream/main` 開分支可避免 PR 夾帶個人 commit」的真實對照案例。 |

---

## 教學網頁畫面展示與導覽

以下皆以 `HW04-github/git-examples`（完整 5 頁成品）於本機靜態伺服器實機渲染擷取：

### 頁面總覽

| 序號 | 檔案 | 頁面標題 | 內嵌 SVG 數 | 內容亮點 |
|---|---|---|---|---|
| 1 | `index.html` | Git 教學索引 | 0 | 4 張響應式入口卡片（含主題標籤），連結全部指向有效 HTML 教材頁 |
| 2 | `gitBranchFlow.html` | Git Branch 流程複習 | 1 | `main` vs `feature/git-branch-doc` 分支流程圖、6 步驟拆解與有無分支優劣對照 |
| 3 | `gitCompleteTutorial.html` | Git 完整協作流程教學 | 6 | 9 項錨點導覽列、4 大核心概念卡、Fork 到 Merge 的 7 大階段圖解與 3 種 Merge 模式 |
| 4 | `forkTutorial.html` | Git Fork 完整教學 | 2 | 7 項錨點導覽列、書本影印比喻、`origin` / `upstream` 雙向關係圖、同步步驟與 5 題常見問題 FAQ |
| 5 | `practiceFlow.html` | 本次練習完整流程紀錄 | 1 | 8 步驟整體流程 SVG、10 節點實戰時間軸（含真實倉庫名稱、Out-of-date Rebase 與 `push -f` 安全邊界） |

---

### 1. 教學索引首頁（`index.html`）
> **導覽重點**：深藍漸層卡片式首頁，經過 `55e9271` 與 `515c6e2` 清理後保留 4 張對應四份視覺化 HTML 教材的入口卡片，滑鼠移入具浮起與邊框發光效果，零斷鏈。

![Git 教學索引首頁](docs/screenshots/01-index.png)

---

### 2. Git Branch 流程複習（`gitBranchFlow.html`）
> **導覽重點**：以內嵌 SVG 呈現 `main` 主線與 `feature/git-branch-doc` 分支從建立、Commit、Push、PR 到 Merge 的五個節點；下方搭配 6 張步驟卡片（含「💡 為什麼？」原理說明）以及「直接改 `main` vs 使用 Branch」雙欄對照。

![Git Branch 流程複習](docs/screenshots/02-git-branch-flow.png)

---

### 3. Git 完整協作流程教學（`gitCompleteTutorial.html`）
> **導覽重點**：最完整的一站式長頁教材，頂部提供 9 個頁內錨點按鈕（基本概念、Fork、Clone、Branch、Commit、Push、PR、Merge、總結）；內含 4 張核心概念卡與 6 張專屬 SVG 圖解，涵蓋 `git add` 暫存意義、`git push -u` 與 GitHub 三種 Merge 策略（Merge commit / Squash / Rebase）。

![Git 完整協作流程教學](docs/screenshots/03-git-complete-tutorial.png)

---

### 4. Git Fork 完整教學 — 概念與比喻（`forkTutorial.html`）
> **導覽重點**：針對初學者最易混淆的 Fork 與 Clone 差異，以「影印別人的書寫筆記」作生活化比喻，配合 7 項錨點導覽列與 5 題常見問題（如 `out-of-date` 處理、發 PR 後追加 commit、撤回 PR）。

![Git Fork 完整教學首頁](docs/screenshots/04-fork-tutorial.png)

---

### 5. Git Fork 完整教學 — `origin` 與 `upstream` 上下游關係（`forkTutorial.html#upstream`）
> **導覽重點**：以雙向箭頭 SVG 釐清「從 `upstream`（`se-111410545/...`）同步更新」與「從 `origin`（`NaroFeng/...`）發起 PR」的資料流向，並附上 `git clone`、`git remote add upstream` 與 `git remote -v` 實際指令範例。

![origin 與 upstream 上下游關係圖](docs/screenshots/05-fork-upstream-sync.png)

---

### 6. 本次練習完整流程紀錄（`practiceFlow.html`）
> **導覽重點**：忠實還原本次作業從 `se-111410545`（upstream）→ `NaroFeng`（origin / fork）→ `my-fork-local`（本機）的實戰歷程，上方以單張 SVG 串起 Fork、Clone、Push、PR、Rebase 與 Merge，下方以 10 步驟垂直時間軸與黃色警示框記錄「為何從 `upstream/main` 開分支」及「`git push -f` 的安全使用前提」。

![本次練習完整流程紀錄](docs/screenshots/06-practice-flow.png)

---

## 本機瀏覽與 Submodule 初始化指引

### 方式一：直接瀏覽線上 GitHub Pages（免安裝）

- 線上教材入口：**https://se-111410545.github.io/git-examples/**

### 方式二：初始化 Submodule 並於本機預覽

由於 `git-examples/` 與 `my-fork-examples/` 是以 **Git Submodule** 掛載，單純 `git clone` 課程主倉庫時兩個資料夾預設為空，請於課程根目錄執行：

```bash
# 首次 clone 後初始化並拉取所有 Submodule
git submodule update --init --recursive
```

常用 Submodule 檢查指令：

```bash
git submodule status               # 查看兩個 Submodule 目前鎖定的 Commit Hash
git submodule update --remote      #（選用）將 Submodule 追蹤至遠端最新提交
```

初始化完成後，可透過任一方式在本機開啟教材：

```bash
# 方法 A：啟動本機靜態伺服器（推薦，路徑與線上 GitHub Pages 一致）
python -m http.server 8084 -d HW04-github/git-examples
# 開啟瀏覽器訪問：http://127.0.0.1:8084/

# 方法 B：純靜態檔案直接雙擊開啟
# HW04-github/git-examples/index.html
```

---

## 檔案結構

```text
HW04-github/
├── README.md                          # 本說明文件（盤點、對照、流程圖與截圖導覽）
├── docs/
│   └── screenshots/                   # 本機實機渲染截圖 (01 ~ 06)
│       ├── 01-index.png               # index.html 索引首頁
│       ├── 02-git-branch-flow.png     # gitBranchFlow.html 分支流程圖
│       ├── 03-git-complete-tutorial.png # gitCompleteTutorial.html 完整協作教學
│       ├── 04-fork-tutorial.png       # forkTutorial.html Fork 概念與比喻
│       ├── 05-fork-upstream-sync.png  # forkTutorial.html 上下游關係與同步
│       └── 06-practice-flow.png       # practiceFlow.html 本次練習實戰時間軸
├── git-examples/                      # [Submodule] 上游主倉庫 @ 515c6e2 (main)
│   ├── index.html                     # 教學索引頁（4 張有效 HTML 卡片）
│   ├── gitBranchFlow.html             # Git Branch 流程複習（1 張 SVG）
│   ├── gitCompleteTutorial.html       # Git 完整協作流程教學（6 張 SVG）
│   ├── forkTutorial.html              # Git Fork 完整教學（2 張 SVG）
│   ├── practiceFlow.html              # 本次練習流程紀錄（1 張 SVG，僅主倉庫有）
│   ├── gitBranch.md                   # Git Branch 指令速查筆記
│   ├── forkExercise.md                # Fork 練習步驟與心得紀錄
│   ├── README.md / LICENSE / .gitignore
└── my-fork-examples/                  # [Submodule] 個人 Fork 倉庫 @ 8869a59 (feat/fork-tutorial)
    ├── index.html                     # 早期版本索引頁（PR #1 合併前快照）
    ├── gitBranchFlow.html             # 同 git-examples
    ├── gitCompleteTutorial.html       # 同 git-examples
    ├── forkTutorial.html              # 於本分支新增並透過 PR #1 合入上游
    ├── gitBranch.md                   # 同 git-examples
    ├── forkExercise.md                # 於本分支新增並透過 PR #1 合入上游
    └── README.md / LICENSE / .gitignore
    # 註：本 Submodule 的 main 分支 (816ed66) 另含 myfork.md（未混入 PR #1）
```

---

## 參考資源

- 線上互動教材（GitHub Pages）：https://se-111410545.github.io/git-examples/
- 上游教材倉庫（`upstream`）：https://github.com/se-111410545/git-examples
- 個人 Fork 倉庫（`origin`）：https://github.com/NaroFeng/git-examples
- 課程專案目錄：https://github.com/NaroFeng/_se/tree/main/HW04-github
- [Git Documentation — Git Tools: Submodules](https://git-scm.com/book/en/v2/Git-Tools-Submodules)
- [GitHub Docs — Fork a repository & Pull requests](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/working-with-forks)
