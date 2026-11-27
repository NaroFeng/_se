# PLAN.md - v2 Refactor: Reading-First Technical Book + Step Debugger (Ch 1 & Ch 2)

## 1. Scope & File Migration
- **KEEP**: `manifest.json`, `assets/icon-192.png`, `assets/icon-512.png`, `data/files.js`.
- **DELETE OBSOLETE FILES**: `js/player.js`, `js/inspector.js`, `data/chapters.js`, `data/traces/ch1.json`, `data/traces/ch2.json` (and remove empty `data/traces/` directory).
- **BUILD IN THIS PHASE**:
  - Clean editorial Book UI (`index.html`, `css/style.css`, `js/book.js`).
  - Unified Inline Step Debugger (`js/debugger.js`) + Wire JSON Renderer (`js/json_view.js`).
  - Book index (`data/book_index.js`) listing all 7 planned chapters + Appendix (Ch 3–Ch 7 & Appendix clearly marked as `status: "planned"` and disabled in TOC with short roadmap descriptions; Ch 1 & Ch 2 marked `status: "ready"`).
  - Full, substantive long-form content + interactive debugger scripts for **Ch 1** and **Ch 2**.
  - Updated `sw.js` (`CACHE_NAME = "llm-agent-book-v2"`) matching 100% of current files.

## 2. Book Layout & Editorial Typography Spec
- **Visual Style**: Clean paper-like light theme (`#fcfcfa` background, `#1c1e21` ink, crisp dark `#181a1f` code blocks, muted accent color `#2563eb` for active code lines and links). Comfortable line-height (`1.78`), clear vertical rhythm, max reading column `740px` centered on desktop, full-bleed readable padding on `375px` mobile.
- **Navigation**:
  - Sticky minimal header: Book title (`從 LLM API 到 Agent：系統介面與迴圈設計`), TOC Drawer toggle (`目錄`), and Virtual Files drawer button (`範例檔案`).
  - Top thin reading progress bar synced to scroll position.
  - Bottom chapter footer: `上一章` / `下一章` cards.
- **Structured Block Renderer (`js/book.js`)**:
  Chapter files export an ordered `blocks` array supporting these semantic block types:
  - `h2`, `h3`: Section headings (auto-linked to in-chapter outline).
  - `p`: Rich paragraph (supports inline `` `code` `` and `**bold**` safely parsed without raw HTML injection).
  - `ul` / `ol`: Bulleted or numbered lists.
  - `code`: Syntax-highlighted code block with `lang` label (e.g., `python`, `json`, `http`) and optional `caption`.
  - `table`: Clean scrollable comparison table (`headers`, `rows`).
  - `callout`: Highlighted box with `variant` (`"concept"` | `"pitfall"` | `"rule"`), `title`, and body text.
  - `debugger`: Embeds an interactive Step Debugger instance by `debuggerId` right inside the reading flow.

## 3. Unified Debugger Data Schema
Each chapter file (`data/chapters/ch1.js`, `ch2.js`) exports `{ meta, blocks, debuggers }`.
Each entry in `debuggers` follows this schema:

```js
{
  title: "除錯器標題",
  subtitle: "引導讀者觀察的具體重點",
  scenarios: [
    {
      id: "default",
      label: "情境名稱",
      code_lines: [
        "import requests",
        "..."
      ],
      steps: [
        {
          step_label: "第 1 步：...",
          phase: "host", // "host" | "request" | "response" | "error" | "done"
          active_lines: [4, 5], // 1-based line numbers highlighted in code_lines
          metrics: {
            prompt_tokens: 65,
            completion_tokens: 0,
            cumulative_tokens: 65,
            finish_reason: null
          },
          stack_items: [
            { role: "system", preview: "你是嚴謹的 Python 除錯助手。", status: "normal" },
            { role: "user", preview: "程式報 ZeroDivisionError...", status: "new" }
            // status: "normal" | "resent" | "new" | "error"
          ],
          console_output: null, // Optional string shown in mini terminal block (e.g., Python stdout or JSONDecodeError)
          explanation: "紮實的技術說明，指出這一步控制權在哪裡、資料發生了什麼變化。",
          wire_view: {
            direction: "POST /v1/chat/completions",
            payload: { /* Valid OpenAI Chat Completions JSON */ },
            annotations: {
              "messages[0]": "說明文字..."
            }
          }
        }
      ]
    }
  ]
}
```

## 4. Chapter Content Requirements (Substantive Technical Depth)

### Shared Scenario Context (from `data/files.js`)
Use the consistent 3-file bug scenario (`app.py` with `get_avg` missing empty-list check, `test_app.py`, `error.log`) as concrete grounding across chapters, without restricting explanations to trivial chat.

---

### Chapter 1 (`data/chapters/ch1.js`): API 的物理本質——無狀態協定與 Token 計費
- **Target Length**: 1,400–1,800 Traditional Chinese characters of real, structured technical writing (excluding code & debugger JSON).
- **Required Sections**:
  1. `1.1 打破錯覺：為什麼模型其實沒有「記憶」` — Explain HTTP Statelessness. Contrast ChatGPT Web UI (which stores chat history in a backend database) with raw `/v1/chat/completions` API (every request is completely isolated).
  2. `1.2 拆解請求結構：messages 陣列與三種角色` — Explain `system` (behavioral contract), `user` (current input), `assistant` (past model replies fed back as context). Include a clean comparison table of the 3 roles and a complete Python `requests.post` minimal example.
  3. `1.3 步進觀察：多輪對話背後的重傳與 Token 膨脹` — **Embed `debugger` (`ch1_stateless`) here**.
     - **Single Scenario (`2 輪除錯對話`)**, **7 steps**, Python code (~14 lines) showing `messages = [...]`, `append`, and two `requests.post(...)` calls:
       - Step 1: Initialize `messages` with `system` + Turn 1 `user` ("跑測試出現 ZeroDivisionError").
       - Step 2: First `requests.post` (`prompt_tokens: 65`, `cumulative: 65`).
       - Step 3: Receive `assistant` reply (guessing blindly because it has no code) and `messages.append(reply)` (`completion: 55`, `cumulative: 120`, `finish_reason: "stop"`).
       - Step 4: User pastes `app.py`; Host runs `messages.append(user_2)`.
       - Step 5 (**Key Step**): Second `requests.post` — show first 3 items marked `[重傳]` and item 4 marked `[新增]`. `prompt_tokens` jumps to `185`, `cumulative_tokens` hits `305` (demonstrating why multi-turn cost grows quadratically / triangularly).
       - Step 6: Receive accurate fix (`if not nums: return 0`), `completion: 70`, `cumulative: 375`.
       - Step 7: Host prints final answer; summarize total cost vs. single-turn cost.
  4. `1.4 工程視角：Token 計費的平方級陷阱與常見誤區` — Explain with concrete arithmetic why a 20-turn conversation resends early turns 19 times (`1 + 2 + ... + N = N(N+1)/2`). Include a `pitfall` Callout ("別把整份日誌無腦塞進 system prompt") and a `concept` Callout bridging raw `requests.post` to the `openai` Python SDK (with a 5-line equivalence snippet).
  5. `1.5 本章小結與下一章銜接` — Now we know how to send and receive text, why can't a program reliably act on free-form text? Lead into Ch 2.

---

### Chapter 2 (`data/chapters/ch2.js`): 讓文字變成介面——參數控制與結構化輸出
- **Target Length**: 1,500–1,900 Traditional Chinese characters of real, structured technical writing.
- **Required Sections**:
  1. `2.1 從「給人看」到「給程式讀」的斷層` — Explain why LLM output is fundamentally a probabilistic token stream, whereas software pipelines require deterministic data structures (dicts, typed fields).
  2. `2.2 影響 I/O 穩定性的三個關鍵參數` — Concrete engineering breakdown (with a reference table):
     - `temperature` (sampling randomness: why `0` or low values like `0.0–0.2` are used for extraction/routing/coding, and why even `temperature: 0` isn't 100% bitwise deterministic).
     - `max_tokens` (hard output cap, NOT a summarization instruction—exceeding it truncates mid-JSON and breaks parsers).
     - `finish_reason` (`"stop"` vs. `"length"` vs. `"content_filter"` vs. upcoming `"tool_calls"`): why Host code MUST inspect `finish_reason` before parsing `content`.
  3. `2.3 步進對照：自由文字崩潰 vs. Structured Outputs 穩定解析` — **Embed `debugger` (`ch2_structured`) here**.
     - **Dual Scenarios** inside the same debugger so readers can switch and compare side-by-side:
       - **Scenario A (`無約束自由文字 -> 解析失敗`)**, 5 steps, Python code calling `requests.post` without `response_format` and then running `data = json.loads(content)`:
         1. Build prompt asking LLM to return JSON diagnosis for `error.log` (without `response_format`).
         2. `POST /v1/chat/completions` (`temperature: 0.7`, no schema).
         3. LLM replies politely wrapped in Markdown fences: ```` ```json\n{"file": "app.py", ...}\n``` ```` plus leading text `"好的，以下是分析結果："`. (`finish_reason: "stop"`).
         4. Python runs `json.loads(content)` -> **Error Step (`phase: "error"`)** showing real `console_output`: `json.decoder.JSONDecodeError: Expecting value: line 1 column 1 (char 0)`.
         5. Diagnostic takeaway: relying on prompt begging ("請只輸出 JSON，不要廢話") always leaks in production.
       - **Scenario B (`Structured Outputs -> 穩定入庫`)**, 5 steps, Python code adding `temperature: 0` and `response_format: { type: "json_schema", json_schema: { name: "bug_diagnosis", strict: true, schema: {...} } }`:
         1. Define `response_format` JSON Schema requiring `file` (string), `line` (integer), `severity` (enum: `low|medium|high`), `fix_summary` (string).
         2. `POST /v1/chat/completions` with `temperature: 0` and `response_format` (annotated in Wire JSON view).
         3. LLM returns pure guaranteed JSON string matching schema (`{"file":"app.py","line":2,"severity":"high","fix_summary":"在除法前檢查 nums 是否為空串列"}`).
         4. Python checks `finish_reason == "stop"`, runs `json.loads(content)` -> **Success** showing clean `console_output`: `Parsed OK -> file='app.py', line=2, severity='high'`.
         5. Engineering takeaway: Constrained Decoding forces token probabilities at the API layer, turning probabilistic text into a typed contract.
  4. `2.4 JSON Mode 與 Structured Outputs 的差異，以及何時該檢查 finish_reason` — Clear table comparing: Prompt-only JSON vs. `json_object` (JSON Mode: guarantees valid JSON syntax, NOT exact keys/types) vs. `json_schema` with `strict: true` (Structured Outputs: guarantees both syntax and schema). Add a `pitfall` Callout explaining what happens when `max_tokens` is too small (`finish_reason: "length"` cuts JSON in half).
  5. `2.5 本章小結與下一章銜接` — Once a model can reliably emit structured JSON contracts, we are just one step away from letting it emit **action intents**—which is exactly how Function Calling works in Ch 3.

## 5. Verification Checklist
1. Serve via `python -m http.server 8000` and verify with headless browser (375px mobile & 1280px desktop):
   - Zero console errors, zero failed network requests, zero horizontal overflow.
   - TOC drawer opens/closes cleanly; Ch 1 and Ch 2 load full multi-section prose; Ch 3–Ch 7 + Appendix display cleanly as planned roadmap items.
   - Inline debugger renders *inside* section 1.3 and 2.3 (not at page top).
   - Stepping through Ch 1 highlights active Python lines, accumulates `messages[]` with `[重傳]` / `[新增]` tags, and updates cumulative token metrics.
   - Switching between Scenario A and Scenario B in Ch 2 cleanly resets step index, displays `JSONDecodeError` console output in Scenario A, and valid parsed output in Scenario B.
   - Clicking annotated keys in `原始 OpenAI JSON` view expands inline explanations; all wire payloads parse as valid JSON.
   - `sw.js` precache list matches 100% of actual files on disk; `CACHE_NAME` bumped to `v2`.