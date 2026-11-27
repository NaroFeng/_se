# PLAN_v4.md - SW Network-First Fix, Chinese #Tag Styling, and Chapters 3 & 4

## 1. Bug Fix & Infrastructure Hardening (Priority 1)
1. **Service Worker Strategy Upgrade (`sw.js`)**:
   - Bump `CACHE_NAME` to `"llm-agent-book-v4"`.
   - Call `self.skipWaiting()` in `install` and `self.clients.claim()` in `activate` (cleaning all caches !== `CACHE_NAME`).
   - Change `fetch` handler from pure Cache-First to **Network-First with Cache Fallback** for same-origin GET requests: try `fetch(req)` (with `cache: "no-cache"` for app shell assets so F5 never serves stale mixed CSS/JS), update cache on HTTP 200, and fall back to `caches.match(req)` when offline.
   - Update precache list to include `./data/chapters/ch3.js` and `./data/chapters/ch4.js` (100% match with disk files).
2. **Drawer Defensive Guards (`css/style.css`, `js/book.js`)**:
   - Add explicit `.drawer[hidden], .drawer-backdrop[hidden] { display: none !important; }` in `css/style.css`.
   - In `js/book.js` init, always enforce `closeDrawers()` before first paint so no cached DOM state leaves drawers open on reload.

## 2. Chinese `#Tag` Readability Upgrade (`js/book.js`, `css/style.css`, Ch 1 & Ch 2)
- Support an optional `tags: ["#無狀態協定", "#Token膨脹", ...]` array on chapter `meta` (rendered as clean Chinese pill tags under the chapter title) AND support inline `#中文標籤` highlight tokens (or a clean `{ type: "tags", items: [...] }` / inline pill syntax like `[#無狀態協定]`) so key concepts stand out cleanly without heavy English parenthetical clutter.
- **Refine Ch 1 & Ch 2 prose**: Reduce excessive inline English parentheses in narrative paragraphs (keep protocol/code identifiers like `messages`, `finish_reason`, `response_format` in monospace `` `code` ``, and keep full English search keywords inside the chapter-end `terms` cards). Add 3–4 focused Chinese `#標籤` pills to Ch 1 & Ch 2.
- **Progressive Terminology Rule (Ch 3 onward)**: From Ch 3 and Ch 4 onward, gradually introduce standard industry English terms alongside Chinese explanations (e.g., Function Calling, Tool Schema, ReAct, Agent Loop) while still providing Chinese `#標籤` pills for quick scanning.

## 3. Chapter 3 (`data/chapters/ch3.js`): Function Calling——決策權與執行權分離
- **Meta**: `id: "ch3"`, `status: "ready"`, tags: `["#工具呼叫", "#控制反轉", "#參數契約", "#因果鏈配對"]`.
- **Target Length**: 1,600–2,000 Traditional Chinese characters of structured technical prose.
- **Required Sections**:
  1. `3.1 打破最大誤解：LLM 永遠不能直接碰你的電腦` — Clarify the boundary between **決策層（LLM）** and **執行層（Host Python 程式）**. The model never opens files or runs shell commands; it only outputs a structured JSON intent asking the Host to act on its behalf.
  2. `3.2 兩段式協定：如何把工具「註冊」給模型看` — Explain the `tools[]` parameter in OpenAI Chat Completions (`type: "function"`, `name`, `description`, `parameters` JSON Schema). Emphasize that `description` is effectively part of the prompt that teaches the model *when* to call the function.
  3. `3.3 拆解關鍵 I/O：tool_calls、content: null 與 tool_call_id` — Explain the exact wire contract:
     - Why `finish_reason` becomes `"tool_calls"` instead of `"stop"`.
     - Why `arguments` is a **JSON-encoded string** (must be parsed via `json.loads()` on the Host side).
     - **Crucial Causality Rule**: Why the second API request MUST include BOTH the assistant's `tool_calls` message AND the `{ "role": "tool", "tool_call_id": "...", "content": "..." }` message (otherwise the API rejects it with HTTP 400 or loses causality).
  4. `3.4 步進除錯：親眼看一次完整的本地讀檔呼叫` — **Embed `debugger` (`ch3_tool_call`) here**.
     - Single scenario (`單輪 Tool Calling 完整往返`), **8 steps**, Python code (~18 lines) using `requests.post`, `TOOLS` schema, `read_file(path)` local function, and `json.loads`:
       1. Define `TOOLS` specification for `read_file` and initialize `messages` with user's bug report (`ZeroDivisionError at app.py line 2`).
       2. First `POST /v1/chat/completions` carrying both `messages` AND `tools` (`prompt: 165`, `cumulative: 165`).
       3. Receive `HTTP 200` with `finish_reason: "tool_calls"`, `content: null`, `tool_calls: [{ id: "call_read_01", function: { name: "read_file", arguments: "{\"path\": \"app.py\"}" } }]` (`completion: 28`, `cumulative: 193`).
       4. Host appends the raw `assistant` message (containing `tool_calls`) into `messages[]` — highlight why skipping this breaks the chain.
       5. Host runs `args = json.loads(...)` and executes local Python `read_file("app.py")` (LLM is completely idle; show `console_output`: `Local exec -> read_file('app.py') returned 52 bytes`).
       6. Host appends `{ role: "tool", tool_call_id: "call_read_01", content: "def get_avg(nums):\n    return sum(nums) / len(nums)" }` into `messages[]`.
       7. Second `POST /v1/chat/completions` resending full 4-item `messages[]` (`system`, `user`, `assistant(tool_calls)`, `tool`) with `[重傳]` / `[新增]` tags (`prompt: 248`, `cumulative: 441`).
       8. Receive final `HTTP 200` (`finish_reason: "stop"`) pinpointing the empty-list division bug (`completion: 82`, `cumulative: 523`).
  5. `3.5 工程視角：為什麼這其實是「控制反轉」` — Include a clean comparison table (`誰負責思考 / 誰負責執行 / 誰承擔安全責任`) and a `pitfall` Callout ("別忘了驗證模型傳來的 arguments：模型可能傳不存在的路徑，甚至嘗試路徑穿越 `../../`").
  6. `terms` block (4 items): Function Calling / Tool Use, JSON Schema Tool Definition, `tool_call_id` 因果綁定 (Tool Call Correlation), Parallel Tool Calling (單輪同時呼叫多支工具的延伸角度).
  7. `3.6 本章小結與下一章銜接` — Right now our Python code hardcoded *two* API calls. What if fixing a bug requires 3, 5, or unknown numbers of tool calls? Lead directly into Ch 4's `while` loop.

## 4. Chapter 4 (`data/chapters/ch4.js`): Agent 誕生——20 行程式碼的 `while` 迴圈
- **Meta**: `id: "ch4"`, `status: "ready"`, tags: `["#代理迴圈", "#ReAct模式", "#自主決策", "#安全煞車"]`.
- **Target Length**: 1,700–2,100 Traditional Chinese characters of structured technical prose.
- **Required Sections**:
  1. `4.1 戳破神秘感：Agent 的最小定義就是一個 while 迴圈` — Show side-by-side how Ch 3's hardcoded "Call API -> Run Tool -> Call API" transforms into an autonomous Agent simply by wrapping it in `for step in range(MAX_STEPS):` and branching on `finish_reason`.
  2. `4.2 ReAct 心智模型如何對應到真實 API 封包` — Map the textbook **ReAct（Reasoning + Acting）** loop (`Thought -> Action -> Observation`) 1-to-1 onto OpenAI API fields:
     - `Thought` = model internal reasoning (or short content before tool call)
     - `Action` = `assistant` message with `tool_calls`
     - `Observation` = `role: "tool"` result returned by Host
  3. `4.3 步進除錯：20 行迴圈如何自動跑完「查錯 → 讀檔 → 改檔 → 驗證」` — **Embed `debugger` (`ch4_agent_loop`) here**.
     - Single scenario (`4 輪自主除錯迴圈`), **10 steps**, clean ~20-line Python `run_agent()` loop with a tool dispatch map `TOOL_MAP = {"run_test": run_test, "read_file": read_file, "write_file": write_file}` and `MAX_STEPS = 6`:
       1. Initialize `messages` with goal: `"執行測試並把 app.py 的 bug 修到全數通過"` and enter `for step in range(MAX_STEPS):` (Iteration 1).
       2. **Iter 1 (API Call #1)**: LLM sees no test output yet -> emits `tool_calls: run_test()` (`prompt: 240`, `completion: 22`, `cumulative: 262`).
       3. **Iter 1 (Host Tool)**: Host runs `run_test()` locally -> `console_output`: `FAILED test_app.py - ZeroDivisionError at app.py:2`; appends `role: "tool"`.
       4. **Iter 2 (API Call #2)**: Loop jumps back to top! LLM reads failure log -> emits `tool_calls: read_file("app.py")` (`prompt: 315`, `completion: 25`, `cumulative: 602`).
       5. **Iter 2 (Host Tool)**: Host reads `app.py` -> returns 2 lines of `get_avg`; appends `role: "tool"`.
       6. **Iter 3 (API Call #3)**: Loop continues! LLM identifies missing empty-list guard -> emits `tool_calls: write_file("app.py", "def get_avg(nums):\n    if not nums: return 0\n    return sum(nums) / len(nums)")` (`prompt: 390`, `completion: 48`, `cumulative: 1040`).
       7. **Iter 3 (Host Tool)**: Host writes patched code to `app.py` -> `console_output`: `Wrote 74 bytes to app.py`; appends `role: "tool"`.
       8. **Iter 4 (API Call #4)**: Loop continues! LLM decides to verify its own fix -> emits `tool_calls: run_test()` (`prompt: 465`, `completion: 20`, `cumulative: 1525`).
       9. **Iter 4 (Host Tool)**: Host executes `run_test()` -> `console_output`: `PASSED (2/2 tests passed in 0.01s)`; appends `role: "tool"`.
       10. **Iter 5 (API Call #5 & Exit)**: LLM sees all tests green -> returns final summary text with `finish_reason: "stop"` (`prompt: 520`, `completion: 65`, `cumulative: 2110`) -> Python hits `if not msg.get("tool_calls"): break` and exits cleanly!
  4. `4.4 迴圈的代價與煞車機制（MAX_STEPS 與 Token 曲線）` — Highlight the Token jump shown in the debugger (`262 -> 602 -> 1,040 -> 1,525 -> 2,110`): a 4-tool task consumed >2,100 tokens because every loop iteration re-sends the growing trajectory. Explain the two mandatory guardrails: `MAX_STEPS` hard cap and `budget / token_limit` check. Add a `concept` Callout comparing **固定管線（Workflow）** vs. **自主迴圈（Agent）** control flow.
  5. `terms` block (4 items): Agent Loop (代理執行迴圈), ReAct Framework (Reasoning and Acting), Stop Condition & `max_steps` (終止條件與步數熔斷), Execution Trajectory (執行軌跡與狀態累積).
  6. `4.5 本章小結與下一章銜接` — Now our Agent can loop autonomously, what happens when a real repository has 50 files and a 10,000-line error log that blows past the Context Window? Lead into Ch 5.

## 5. Update `data/book_index.js` & Verification Checklist
- Mark `ch3` and `ch4` as `status: "ready"` in `data/book_index.js` (Ch 5–Ch 7 + Appendix remain `planned`).
- Headless Chrome verification (IMPORTANT: ONLY launch/close your own isolated `--user-data-dir` Chrome instance; NEVER kill system-wide Chrome processes):
  1. Verify `sw.js` is `v4`, uses Network-First with offline fallback, and `F5` reload never opens drawers (`.drawer` has `hidden` and `display: none`).
  2. Verify Ch 1–Ch 4 all render cleanly on 375px and 1280px with zero horizontal overflow and zero console errors.
  3. Verify Ch 3 (8 steps) and Ch 4 (10 steps) debuggers: active Python line highlighting jumps back to the `while`/`for` loop header across iterations in Ch 4; all Wire JSON payloads pass `JSON.parse()` and clickable annotations expand cleanly.
  4. Verify Chinese `#標籤` pills render cleanly on Ch 1–Ch 4, and `terms` copy buttons work on Ch 3 & Ch 4.
  5. Update `_DEV_PROGRESS.md` and `AGENTS.md`.