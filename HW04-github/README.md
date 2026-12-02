# HW4 — Git & GitHub 協作流程視覺化指南

> 把 Fork、Branch、Merge、Pull Request 與完整實戰流程，轉化為 **5 頁互動式圖解教材**。

本專案不是一份純文字的 Git 筆記，而是一組可以直接點擊、逐步播放、邊看邊操作的網頁教材。
每一個概念（為什麼要 fork、分支該從哪裡切、衝突怎麼解、PR 怎麼開）都配上流程圖與實際指令，
讓初學者能在沒有基礎觀念的情況下，先建立正確的心智模型，再回去套用指令。

## 線上教材網址

**https://se-111410545.github.io/git-examples/**

- 線上版已透過 GitHub Pages 部署，任何裝置打開瀏覽器即可使用，不需安裝任何環境。
- 本機若要預覽，直接用瀏覽器開啟 `git-examples/index.html` 即可（純靜態頁面，無需建置步驟）。

## 教材頁面（5 頁互動式圖解）

| 頁面 | 檔案 | 內容說明 |
| :--- | :--- | :--- |
| 首頁 | `index.html` | 教材導覽與學習路徑總覽，說明五個頁面之間的先後關係。 |
| Fork 教學 | `forkTutorial.html` | Fork 與 Upstream 同步流程：從 fork 自己的倉庫，到定期把 upstream 的更新拉回來，逐步圖解「自己的倉庫」與「上游倉庫」兩條線如何保持同步。 |
| 分支流程圖 | `gitBranchFlow.html` | 分支、分岔、合併與衝突標記的可點擊流程圖；衝突時清楚指出「誰動了哪一段」以及解法順序。 |
| 完整指令教學 | `gitCompleteTutorial.html` | 每一個概念旁邊直接附上對應的 `git` 指令與用途說明，指令與心智模型一一對位，不再死背。 |
| 實戰演練 | `practiceFlow.html` | 把概念串成一條可跟著走的實戰路線：建立分支 → 提交 → 同步上游 → 開 Pull Request，全程標示每一步預期看到的結果。 |

教材同時涵蓋 **Git Submodule** 的整合管理：用 Submodule 把共用函式庫掛進多個專案，
說明 `.gitmodules` 的宣告方式、初始化步驟，以及提交子模組版本變更的正確做法。

## 目錄結構

```text
HW04-github/
├── README.md              # 本說明文件
├── git-examples/          # Submodule：互動式圖解教材本體（5 頁網頁）
└── my-fork-examples/      # Submodule：Fork 實作倉庫（練習用 fork 流程）
```

### 兩個 Git Submodule 的用途

- **`git-examples`** — 教材本體，承載 `index.html`、`forkTutorial.html`、`gitBranchFlow.html`、
  `gitCompleteTutorial.html`、`practiceFlow.html` 五個頁面及其樣式與腳本。
  這個倉庫同時是本專案 GitHub Pages 的部署來源。
- **`my-fork-examples`** — 示範與演練用倉庫，刻意做成「自己的 fork」的形式，
  用來實際跑一遍 fork → branch → commit → PR 的完整協作流程，
  並與 `git-examples` 形成 upstream / fork 的對照關係。

> 由於兩個目錄是以 Submodule 形式掛入的，**單純 clone 根目錄不會帶下它們的內容**，
> 必須額外初始化 Submodule。

## 初始化 Submodule

第一次取得本專案時（或 clone 之後補上），執行：

```bash
git submodule update --init --recursive
```

若想連同遞迴的子模組一起一次到位（Submodule 內若還有巢狀 Submodule），
上面的 `--recursive` 旗標就已經包含在內。

其他常用指令：

```bash
git submodule init                 # 只在 .git/config 登記 Submodule 路徑
git submodule update --remote      # 將 Submodule 更新到遠端最新版本
git submodule status               # 查看各 Submodule 目前的 commit 狀態
```

## 線上 Demo 與延伸資源

- 教材首頁：**https://se-111410545.github.io/git-examples/**
- 課程專案目錄：https://github.com/NaroFeng/_se/tree/main/HW04-github
- Fork 實作倉庫：https://github.com/NaroFeng/git-examples
