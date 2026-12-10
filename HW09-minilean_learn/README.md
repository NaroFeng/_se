# Lean 4 與 mini-lean-lib 形式化證明學習筆記與演示

> 現代軟體工程 · HW9 · 透過研讀 [`lean-minilib`](https://github.com/ccc-lean/lean-minilib/) 與實際操作 **Lean 4**，系統整理「形式化定理證明究竟在證明什麼」以及「為何通過 Lean 核心檢查與公理稽核即可保證定理證明完畢」，並附上實際於線上環境操作 Infoview 的實錄演示影片。

> **作業型態與素材說明**：本作業屬於**技術研究筆記與實作演示影片**類型，不包含獨立的應用程式前後端或自動化測試專案。所有完整論述與程式碼拆解收錄於 [lean_mini_lean_lib.md](lean_mini_lean_lib.md)，實機驗證畫面收錄於 [Lean演示.mp4](Lean演示.mp4)。

---

## 目錄

- [作業素材導覽](#作業素材導覽)
- [學習目標](#學習目標)
- [核心概念與技術背景](#核心概念與技術背景)
- [概念架構與驗證流程](#概念架構與驗證流程)
- [學習筆記重點導讀](#學習筆記重點導讀)
- [演示影片說明](#演示影片說明)
- [重現筆記範例的參考環境](#重現筆記範例的參考環境)
- [檔案結構](#檔案結構)
- [參考資料](#參考資料)

---

## 作業素材導覽

| 素材檔案 | 型態 | 規格 / 規模 | 內容簡介 |
|---|---|---|---|
| [lean_mini_lean_lib.md](lean_mini_lean_lib.md) | 學習筆記（Markdown） | 6 大章節、112 行（約 7.0 KiB） | 釐清 Lean 4 與 `mini-lean-lib` 角色差異、從遞迴直覺銜接型別論（Curry–Howard 對應）、Tactics Mode 與 Term Mode 語法對照、證明完畢三大鐵律與公理稽核。 |
| [Lean演示.mp4](Lean演示.mp4) | 實作演示影片（MP4） | `1920×1080` · 60 fps · 約 25 秒（13.38 MiB） | 於 Lean 4 官方線上環境實作範例，展示游標逐行移動時 Infoview 從 `⊢ C` 消滅目標至 `No goals` 與 `#print axioms` 公理檢查結果。 |
| [Lean 4 線上範例連結](https://live.lean-lang.org/#codez=C4Cwpg9gTmC2AEBjEBDAlgOwPpgB4tgAcAbMeACgEF4AheAYXgBF4AueABSgkIEoAoeEIohKddtUBJhLQHCRNJo3Z1pLafVnDyotvEqah2luya9dSgLzwARgE9B8VADcyIcbTZXRdUQ7wpEYEcFRjdHJiA) | 互動網頁（外部） | 免安裝瀏覽器執行 | 筆記第五節附帶之 `live.lean-lang.org` 分享連結，開啟後可直接互動檢視範例程式碼與 Infoview 狀態變化。 |

---

## 學習目標

1. **釐清工具與函式庫的定位**：區分 **Lean 4 核心檢查器（裁判）** 與 **`mini-lean-lib` 精簡數學函式庫（教材／定理庫）** 各自扮演的角色。
2. **建立形式化證明的心智模型**：從程式設計常見的「遞迴依賴鏈（DAG）」直覺出發，銜接至底層的 **型別論與 Curry–Howard 對應**。
3. **讀懂 Lean 4 雙模式語法**：實際對照 **策略模式（Tactics Mode）** 與 **底層程式模式（Term Mode）**，理解函式呼叫與括號結合規則。
4. **掌握「證明完畢」的客觀判準**：理解 `No goals` 核心型別檢查、公理透明性、`sorry` / `sorryAx` 偵測與 `#print axioms` 稽核機制。
5. **完成線上實作與錄影驗證**：透過 Lean 4 線上環境（`live.lean-lang.org`）實際觀察 Infoview 目標消滅過程與公理檢查輸出，並錄製演示影片留存佐證。

---

## 核心概念與技術背景

本節彙整 [lean_mini_lean_lib.md](lean_mini_lean_lib.md) 所涵蓋的核心知識重點：

### 1. Lean 4 與 `mini-lean-lib` 的分工關係

- **Lean 4（裁判／核心檢查器）**：制定嚴格邏輯規則的程式語言與驗證核心，負責逐行檢查推導步驟是否存在邏輯漏洞。
- **`mini-lean-lib`（精簡版數學函式庫）**：並非「仿製的 Lean 工具」，而是以**真正的 Lean 4 語言**從零撰寫的精簡數學庫（small mathlib），不依賴龐大的官方 Mathlib，僅憑 Lean 核心即建構出涵蓋**邏輯、數論、代數、微積分、複變函數與機率統計**等約 **1,200 個定理**。
- **可信度基礎**：由於最終裁判是官方 Lean 4 核心，即使程式碼由 AI 協助撰寫，只要能通過編譯與公理稽核，定理的邏輯推導即無漏洞。

### 2. 從「遞迴依賴鏈」到 Curry–Howard 對應

- **遞迴依賴鏈與 DAG**：若命題 $C$ 依賴 $B$ 與 $D$，而 $B$ 由 $A$ 嚴格推導，依賴鏈一路向下追溯並最終落地於底層基礎規則即成立。在 `mini-lean-lib` 中，此特性體現於**模組依賴圖（DAG）**——上層定理（如代數基本定理、中央極限定理）僅能依賴下層已證明模組，嚴禁循環論證。
- **型別檢查（Type Checking）本質**：Lean 並非執行程式回傳布林值 `true`，而是依據 **Curry–Howard 對應**：
  - **數學命題 ＝ 資料型別（Type）**
  - **數學證明 ＝ 符合該型別的程式／函式（Term）**
  - 證明「若 $A$ 則 $B$」（$A \to B$）等同於寫出一個函式：接收「$A$ 的證明」，輸出「$B$ 的證明」。

### 3. 策略模式 vs. 底層程式模式

以筆記中的核心範例「已知 $A \to B$、$B \to D \to C$、$A$、$D$，求證 $C$」為例（完整解說見 [lean_mini_lean_lib.md](lean_mini_lean_lib.md) 第三節）：

| 撰寫模式 | 範例名稱 | 核心寫法 | 特色與語法重點 |
|---|---|---|---|
| **策略模式（Tactics Mode）** | `chain_example` | 使用 `:= by`，搭配 `have hB : B := hAB hA` 與 `exact hBDC hB hD` | 適合一步步消滅 Infoview 中的待證目標（`⊢ C` → `No goals`）。 |
| **底層程式模式（Term Mode）** | `chain_example_term` | 拿掉 `by`，直接寫成 `:= hBDC (hAB hA) hD` | 證明本質即是函式呼叫；Lean 以空白傳遞參數且由左至右結合，因此必須用 `(hAB hA)` 先組裝出型別為 `B` 的中繼結果再傳入 `hBDC`。 |

### 4. 判定「證明完畢」的三大鐵律

1. **通過核心型別檢查（`No goals`）**：執行 `lake build` 時由 Lean 核心逐行驗證型別是否吻合；即使過程使用 `ring_ac`、`grind` 等自動化策略，最終都必須產出能通過核心檢查的合法證明物件，且所有待證目標歸零。
2. **公理透明（Axiom Transparency）**：依賴鏈的遞迴終止條件是不證自明的**公理（Axioms）**。`mini-lean-lib` 全庫僅明確依賴 **4 條公理**（排中律 `em`、實數 `Real`、有序域結構、Dedekind 完備性）加上代數／機率類別欄位，起點完全透明。
3. **禁止作弊（`sorry`）與公理稽核**：使用 `#print axioms` 可檢視定理實際依賴的公理（如 `#print axioms chain_example` 會回報不依賴任何額外公理）；若以 `sorry` 跳過證明，將被標記為 `sorryAx`。`mini-lean-lib` 於 CI 中透過 `scripts/AxiomAudit.lean` 稽核全庫，出現任何 `sorry` 或額外公理即判定失敗。

---

## 概念架構與驗證流程

以下 Mermaid 圖依據 [lean_mini_lean_lib.md](lean_mini_lean_lib.md) 的內容，整理 `mini-lean-lib` 的公理／模組依賴結構，以及 Lean 4 從撰寫證明到判定「證明完畢」的驗證路徑：

```mermaid
flowchart TD
    subgraph Foundation["底層起點：公理透明"]
        Axioms["4 條明確公理：em · Real · 有序域結構 · Dedekind 完備性 + 代數／機率類別欄位"]
    end

    subgraph Lib["mini-lean-lib 模組依賴圖（DAG · 嚴禁循環論證 · 約 1,200 定理）"]
        BaseMod["基礎模組：邏輯 · 數論 · 代數"]
        MidMod["進階模組：微積分 · 複變函數 · 機率統計"]
        TopThm["上層代表定理：代數基本定理 · 中央極限定理"]
        BaseMod --> MidMod --> TopThm
    end

    subgraph Authoring["Lean 4 證明撰寫（Curry–Howard 對應：命題 = Type · 證明 = Term）"]
        Tactics["策略模式 Tactics Mode（by have / exact · Infoview 消滅目標）"]
        Term["底層程式模式 Term Mode（函式組裝：hBDC (hAB hA) hD）"]
        Tactics -- "皆展開為合法證明 Term" --> Term
    end

    subgraph Verify["Lean 4 核心裁判：證明完畢三大鐵律"]
        TypeCheck["1. 核心型別檢查（lake build · 所有目標歸零 No goals）"]
        Transparency["2. 依賴鏈追溯（無循環論證 · 終止於已知公理）"]
        Audit["3. 禁止作弊稽核（#print axioms / scripts/AxiomAudit.lean · 無 sorryAx）"]
        Done["證明完畢（從底層公理到結論 100% 嚴謹無誤）"]
        TypeCheck --> Transparency --> Audit --> Done
    end

    Axioms --> BaseMod
    TopThm -. "各層定理皆以 Lean 4 撰寫與驗證" .-> Tactics
    Term --> TypeCheck
    Axioms -. "公理邊界基準" .-> Transparency
```

---

## 學習筆記重點導讀

以下為 [lean_mini_lean_lib.md](lean_mini_lean_lib.md) 各章節的內容索引，方便快速查閱：

| 章節 | 主題 | 關鍵概念 / 語法 | 重點摘要 |
|---|---|---|---|
| **一** | 先釐清觀念：`mini-lean-lib` 不是「仿 Lean」 | Lean 4 核心、`mini-lean-lib`、約 1,200 定理 | 說明 Lean 4 是官方驗證裁判，而 `mini-lean-lib` 是以原生 Lean 4 撰寫、不依賴 Mathlib 的精簡數學函式庫。 |
| **二** | 核心直覺：從「遞迴依賴鏈」到「型別檢查」 | 遞迴、DAG、Curry–Howard 對應、`Type` / `Term` | 從 $A \to B$ 與 $(B, D) \to C$ 的依賴追溯直覺切入，轉化為「命題即型別、證明即函式」的型別檢查觀點。 |
| **三** | 實際程式碼拆解：看懂 Lean 語法與證明路徑 | `theorem`、`Prop`、`by`、`have`、`exact`、`⊢ C`、`No goals` | 對照 `chain_example`（Tactics Mode）與 `chain_example_term`（Term Mode），並詳解 `(hAB hA)` 加括號的原因。 |
| **四** | 為何「那樣」就算證明完畢？ | `lake build`、`ring_ac`、`grind`、4 條公理、`sorry` / `sorryAx`、`#print axioms`、`scripts/AxiomAudit.lean` | 歸納「核心型別檢查歸零」、「公理透明」與「無 `sorry` 稽核」三大鐵律。 |
| **五** | 實際操作與錄影展示 | `live.lean-lang.org`、Infoview、`Lean演示.mp4` | 附上可互動的線上程式碼連結，並說明實作錄影的展示內容。 |
| **六** | 總結與參考資料 | 型別檢查、函式組裝、公理稽核 | 濃縮全篇核心結論，並整理 `lean-minilib` 倉庫、教材、安裝與線上試用連結。 |

---

## 演示影片說明

本資料夾附有實作錄影檔 [Lean演示.mp4](Lean演示.mp4)，作為筆記第五節之實際操作佐證。

### 檔案規格

| 屬性 | 資訊 |
|---|---|
| 檔案名稱 | [Lean演示.mp4](Lean演示.mp4) |
| 容器與編碼 | MP4（視訊：`H.264`／音訊：`AAC`） |
| 解析度與影格率 | `1920 × 1080`（Full HD）· `60 fps` |
| 影片時長 | 約 `25` 秒（`25.15s`） |
| 檔案大小與位元率 | `13.38 MiB`（`14,033,791 bytes`）· 約 `4.46 Mbps` |

### 影片內容與觀看方式

- **演示重點**：對應 [lean_mini_lean_lib.md](lean_mini_lean_lib.md) 第三至第五節，於 Lean 4 官方線上環境中移動編輯器游標，實際展示 **Infoview** 如何從初始待證目標 `⊢ C` 透過 `have` 與 `exact` 逐步消滅至 `No goals`，並搭配 `#print axioms` 驗證定理未依賴非法公理或 `sorryAx`。
- **本機觀看**：下載或開啟資料夾後，直接以系統內建播放器（Windows 媒體播放器、QuickTime、VLC 等）雙擊播放 `Lean演示.mp4`。
- **線上檢視**：若於 GitHub 網頁瀏覽本目錄，可點擊 [Lean演示.mp4](Lean演示.mp4) 進入檔案頁後點擊下載／檢視原始檔播放；亦建議同步開啟筆記附帶的 [live.lean-lang.org 線上範例](https://live.lean-lang.org/#codez=C4Cwpg9gTmC2AEBjEBDAlgOwPpgB4tgAcAbMeACgEF4AheAYXgBF4AueABSgkIEoAoeEIohKddtUBJhLQHCRNJo3Z1pLafVnDyotvEqah2luya9dSgLzwARgE9B8VADcyIcbTZXRdUQ7wpEYEcFRjdHJiA) 親自操作。

---

## 重現筆記範例的參考環境

本資料夾僅收錄學習筆記與演示影片，未另行建置獨立的 Lean 專案檔（如 `lakefile.lean` 或 `.lean` 原始碼）。若要親手重現 [lean_mini_lean_lib.md](lean_mini_lean_lib.md) 中的 `chain_example`、`chain_example_term` 與 `#print axioms` 範例，可採用以下兩種方式：

### 方式一：免安裝線上環境（最快速）

1. 直接點擊筆記第五節提供的 [live.lean-lang.org 範例連結](https://live.lean-lang.org/#codez=C4Cwpg9gTmC2AEBjEBDAlgOwPpgB4tgAcAbMeACgEF4AheAYXgBF4AueABSgkIEoAoeEIohKddtUBJhLQHCRNJo3Z1pLafVnDyotvEqah2luya9dSgLzwARgE9B8VADcyIcbTZXRdUQ7wpEYEcFRjdHJiA)，或前往 <https://live.lean-lang.org/>。
2. 將筆記中的 Lean 4 程式碼貼入編輯區，逐行移動游標即可於右側 **Infoview** 觀察目標（`⊢ C` → `No goals`）與 `#print axioms` 的即時輸出。

### 方式二：本機安裝 Lean 4（進階研讀 `mini-lean-lib`）

- 依 [Lean 4 官方安裝指南](https://lean-lang.org/install/)（或[手動安裝說明](https://lean-lang.org/install/manual/)）安裝 Lean 4 工具鏈（包含 `elan`、`lean` 與建置工具 `lake`），並搭配 **VS Code** 的 Lean 4 擴充套件即可在本機檢視 Infoview。
- 若欲進一步建置完整 `mini-lean-lib` 函式庫並執行 `lake build` 或 `scripts/AxiomAudit.lean` 稽核，請直接參考官方專案倉庫：<https://github.com/ccc-lean/lean-minilib/>。

---

## 檔案結構

```text
HW09-minilean_learn/
├── README.md                 # 本作業總覽、概念架構圖、筆記導讀與影片說明
├── lean_mini_lean_lib.md     # Lean 4 與 mini-lean-lib 學習筆記原文（6 大章節）
└── Lean演示.mp4              # Lean 4 線上環境 Infoview 與公理檢查實作錄影（1080p · 60fps · ~25s）
```

---

## 參考資料

- [`lean-minilib` 官方 GitHub 專案](https://github.com/ccc-lean/lean-minilib/)
- [`minilib` 教材（舊版參考：Logic）](https://ccc-lean.github.io/lean-minilib-books/book/html/Logic.html)
- [Lean 4 官方安裝指南](https://lean-lang.org/install/) / [手動安裝](https://lean-lang.org/install/manual/)
- [Lean 4 免安裝線上試用環境（live.lean-lang.org）](https://live.lean-lang.org/)
