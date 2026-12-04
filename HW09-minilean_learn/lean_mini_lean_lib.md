# 理解 Lean 4 與 mini-lean-lib：什麼是「證明完畢」？

這份筆記整理了我在研究 [`lean-minilib`](https://github.com/ccc-lean/lean-minilib/) 與實際操作 Lean 4 後的學習心得，說明 **Lean 究竟在證明什麼**，以及 **為何通過 Lean 的檢查就能保證一個數學定理「證明完畢」**。

---

## 一、 先釐清觀念：`mini-lean-lib` 不是「仿 Lean」

一開始我以為 `mini-lean-lib` 是仿造 Lean 寫出來的工具，但深入了解後發現兩者的角色完全不同：

* **Lean 4 本身（裁判／核心檢查器）**：制定嚴格邏輯規則的程式語言與驗證核心，負責檢查每一步推導有沒有漏洞。
* **`mini-lean-lib`（精簡版數學課本）**：用**真正的 Lean 4 語言**撰寫的數學函式庫（small mathlib）。它不依賴龐大的官方 Mathlib，只靠 Lean 核心就從零建構出邏輯、數論、代數、微積分、複變函數與機率統計等約 1,200 個定理。

正因為裁判是官方的 Lean 4 核心，就算程式碼是透過 AI 協助撰寫，只要能通過 Lean 編譯與稽核，裡面的數學定理就保證沒有邏輯漏洞。

---

## 二、 核心直覺：從「遞迴依賴鏈」到「型別檢查」

### 1. 原本的直覺：遞迴依賴鏈
在接觸 Lean 時，我對它的第一直覺很像程式設計中的**遞迴（Recursion）**：
* 假設想證明命題 $C$，而 $C$ 需要依賴 $B$ 與 $D$ 才能成立。
* 我們必須先確認 $B$ 是由 $A$ 嚴格組成的，同時也要確認 $D$ 能由過去已證明的資訊推導出來。
* 只要這條依賴鏈一路往下追溯都成立，且最終落地在最底層的基礎規則上，$C$ 就證明完畢。

在 `mini-lean-lib` 中，這點直接體現在它的**模組依賴圖（DAG）**上：上層定理（如代數基本定理、中央極限定理）只能依賴下層已經證明的模組，絕不允許循環論證。

### 2. 深入後的理解：不是回傳 `true`，而是「型別檢查（Type Checking）」
進一步看底層運作後，我明白 Lean 並不是像一般程式去「執行並回傳布林值 `true`」，而是建立在**型別論（Curry–Howard 對應）**上：
* **一個數學命題 ＝ 一種資料型別（Type）**
* **一個數學證明 ＝ 一個符合該型別的程式／函式（Term）**

要證明「若 $A$ 則 $B$」（$A \to B$），在 Lean 裡就是寫出一個函式：接收一個「$A$ 的證明」作為輸入，輸出一個「$B$ 的證明」。

---

## 三、 實際程式碼拆解：看懂 Lean 語法與證明路徑

以「$A$ 推導出 $B$，且 $B$ 與 $D$ 推導出 $C$」為例，在 Lean 4 中可以寫成以下兩種形式：

### 1. 策略模式（Tactics Mode）：一步步消滅目標
```lean
theorem chain_example (A B C D : Prop)
    (hAB : A → B)
    (hBDC : B → D → C)
    (hA : A)
    (hD : D) : C := by
  have hB : B := hAB hA
  exact hBDC hB hD
```
在 VS Code 或線上環境的 **Infoview** 中，游標往下移動時可以看到目標（`⊢ C`）的變化：
1. `have hB : B := hAB hA`：把已知的 `hA` 丟進函式 `hAB`，產生出型別為 `B` 的證明 `hB`。
2. `exact hBDC hB hD`：把 `hB` 和 `hD` 依序餵給 `hBDC`，剛好組裝出目標 `C`。此時 Infoview 顯示 **`No goals`**，代表所有待證目標歸零。

### 2. 底層程式模式（Term Mode）：證明就是函式呼叫
拿掉 `by` 後，整段證明其實就是一行函式定義與呼叫：

```lean
theorem chain_example_term   -- ① 定理名稱（函式名稱）
    (A B C D : Prop)         -- ② 宣告任意四個命題（輸入參數）
    (hAB : A → B)            -- ③ 已知的前提條件（輸入參數）
    (hBDC : B → D → C)
    (hA : A)
    (hD : D)
    : C                      -- ④ 真正要證明的結論（回傳型別）
    := hBDC (hAB hA) hD      -- ⑤ 證明的路徑（函式本體）
```

**關鍵語法細節：為什麼 `(hAB hA)` 要加括號？**
* Lean 是用**空白**來呼叫函式的，且預設由左到右傳遞參數。
* 如果不加括號寫成 `hBDC hAB hA hD`，Lean 會誤以為要傳三個參數給 `hBDC` 而報錯。
* 加上括號 `(hAB hA)`，代表先把它組裝成一個整體（也就是前面型別為 `B` 的 `hB`），再作為第一個參數交給 `hBDC`。

---

## 四、 為何「那樣」就算證明完畢？

在 Lean 中，要認定一個定理真正「證明完畢」，必須同時滿足以下**三個鐵律**：

1. **通過核心型別檢查（`No goals`）**
   執行 `lake build` 時，Lean 核心會逐行檢查每一個步驟的型別是否吻合。無論過程中用了多聰明的自動化策略（Tactics，如 `ring_ac`、`grind`），最終都必須產生出能通過核心檢查的合法證明物件，且所有目標歸零。
2. **遞迴的終止條件：公理透明（Axiom Transparency）**
   依賴鏈不可能無限往下追，最終會停在不證自明的起點——**公理（Axioms）**。`mini-lean-lib` 整個函式庫只依賴 **4 條明確公理**（排中律 `em`、實數 `Real`、有序域結構、Dedekind 完備性）加上代數／機率類別欄位，完全透明。
3. **禁止作弊（`sorry`）與公理稽核**
   Lean 裡有個關鍵字 `sorry`，可以強迫編譯器先跳過未完成的證明。為了防止作弊，可以使用 `#print axioms` 檢查定理底層依賴了哪些公理：
   ```lean
   #print axioms chain_example
   -- 輸出：'chain_example' does not depend on any axioms
   ```
   如果偷懶用了 `sorry`，系統會抓包並顯示 `sorryAx`。在 `mini-lean-lib` 中，CI 會執行 `scripts/AxiomAudit.lean` 對全庫進行稽核，**只要出現任何一個 `sorry` 或額外公理，測試就會直接失敗**。

---

## 五、 實際操作與錄影展示

為了實際驗證上述的 Infoview 目標消滅過程與 `#print axioms` 檢查，我已透過 Lean 4 官方線上環境進行實作與畫面錄影：

* **線上實作程式碼連結**：[點此於 live.lean-lang.org 開啟範例](https://live.lean-lang.org/#codez=C4Cwpg9gTmC2AEBjEBDAlgOwPpgB4tgAcAbMeACgEF4AheAYXgBF4AueABSgkIEoAoeEIohKddtUBJhLQHCRNJo3Z1pLafVnDyotvEqah2luya9dSgLzwARgE9B8VADcyIcbTZXRdUQ7wpEYEcFRjdHJiA)
* **實作錄影檔**：已一併放置於本專案資料夾中，展示游標逐行移動時 Infoview 如何從 `⊢ C` 逐步推導至 `No goals`，以及公理檢查的結果。

---

## 六、 總結

> **Lean 把數學證明轉化為嚴格的「型別檢查」與「函式組裝」。當一個定理能通過 Lean 核心編譯（所有目標歸零為 `No goals`），且透過公理稽核確認沒有任何 `sorry`、也沒有偷渡非法公理時，就代表從最底層公理到目標結論的邏輯鏈條 100% 嚴謹無誤——這就是「證明完畢」。**

## 參考資料與環境安裝

* **mini-lean-lib 專案**：<https://github.com/ccc-lean/lean-minilib/>
* **minilib 教材（舊版參考）**：<https://ccc-lean.github.io/lean-minilib-books/book/html/Logic.html>
* **Lean 4 官方安裝指南**：<https://lean-lang.org/install/> / [手動安裝](https://lean-lang.org/install/manual/)
* **免安裝線上試用**：<https://live.lean-lang.org/>