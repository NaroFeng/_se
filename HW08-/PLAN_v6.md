# PLAN_v6.md - Final Release: Ch 7, Runnable Appendix, Offline PWA QR Installer & README

## 1. Scope & Final Milestones
- **Complete Book Content**:
  - `data/chapters/ch7.js` (Architecture Selection: Prompt vs. Workflow vs. Router vs. Agent)
  - `data/chapters/appendix.js` (Zero-Framework ~55-Line Python Agent using pure `requests` + Line-to-Chapter Architecture Map)
  - Update `data/book_index.js`: ALL 8 entries (`ch1`–`ch7` + `appendix`) marked `status: "ready"`.
- **Reading UX Polish**:
  - Add a lightweight `複製程式碼` button to `{ type: "code" }` blocks in `js/book.js` so readers can copy the Appendix Python script in one click.
- **Non-PWA Floating QR Code & Install Prompt (`js/qrcode.js`, `js/pwa_install.js`)**:
  - Pure offline vanilla JS QR Code SVG generator (zero CDN, zero external image API).
  - Floating non-PWA install trigger + QR modal + mobile `?install=1` auto bottom-sheet confirmation/guide.
- **GitHub Pages Documentation & SW v6**:
  - Create clean `README.md` for coursework repo presentation and GitHub Pages setup.
  - Bump `sw.js` `CACHE_NAME` to `"llm-agent-book-v6"` and update precache manifest to match 100% of disk files.

---

## 2. Chapter 7 (`data/chapters/ch7.js`): 架構選型——Prompt、Workflow 還是 Agent？
- **Meta**: `id: "ch7"`, `status: "ready"`, tags: `["#架構選型", "#確定性管線", "#成本權衡", "#奧卡姆剃刀"]`.
- **Target Length**: 1,600–2,000 Traditional Chinese characters of structured technical prose.
- **Required Sections**:
  1. `7.1 工程上最大的反模式：什麼問題都丟給 Agent` — Explain why autonomy has a steep price: non-deterministic execution paths, compounding token latency (as seen in Ch 4), harder unit testing, and expanded security surface (Ch 6). State the core engineering rule: **能用確定性程式碼解決的，不要交給 LLM；能用固定 Workflow 解決的，不要交給自主 Agent。**
  2. `7.2 四層光譜：從單次呼叫到自主迴圈` — Clear 4-tier architecture comparison table covering:
     - **Level 1：單次呼叫（Single Prompt + Structured Outputs）** — Classification, extraction, translation. 1 API call, fixed cost.
     - **Level 2：固定管線（Deterministic Workflow / Prompt Chaining）** — Python code controls fixed step order `A -> B -> C`; LLM only fills structured slots. Predictable, easy to test.
     - **Level 3：意圖路由（Router）** — 1 cheap LLM call classifies task type (`bug_fix` / `explain` / `style_check`) and dispatches to specialized deterministic branches.
     - **Level 4：自主代理（Autonomous Agent Loop）** — Open-ended tasks where the number and order of tool calls cannot be predicted in advance (e.g., debugging an unknown stack trace across unfamiliar files).
  3. `7.3 步進除錯：同一任務在 Workflow 與 Agent 下的執行成本對決` — **Embed `debugger` (`ch7_arch_compare`) here** using the existing dual-scenario format:
     - Task: `"檢查 app.py 的型別與除零風險，產出一份固定格式的程式碼健檢報告"`.
     - **Scenario A (`固定管線 Workflow -> 2 步完成、極致穩定`)**, 5 steps, Python code directly reading `app.py` (no LLM guessing), sending 1 `response_format` JSON Schema call, and rendering a report:
       1. Host reads `app.py` deterministically in Python (`0` tokens).
       2. Single `POST /v1/chat/completions` with `response_format: json_schema` (`prompt: 180`).
       3. Receive strictly typed JSON findings (`completion: 75`, `cumulative: 255`, `finish_reason: "stop"`).
       4. Host formats final Markdown report directly in Python (`console_output`: `Report generated | API calls: 1 | Total tokens: 255 | Predictability: HIGH`).
       5. Architecture verdict: When steps are known upfront, Workflow beats Agent on speed, cost, and reliability.
     - **Scenario B (`過度設計 Agent -> 4 輪繞路、8 倍成本`)**, 6 steps, wrapping the exact same predictable task in an open Agent loop with 3 tools:
       1. Send goal with 3 tool schemas attached (`prompt: 260`).
       2. LLM decides to list directory first (`tool_calls: list_files`, `completion: 18`, `cumulative: 278`).
       3. Host returns file list; Loop iter 2 -> LLM calls `read_file("app.py")` (`prompt: 330`, `completion: 22`, `cumulative: 630`).
       4. Host returns `app.py`; Loop iter 3 -> LLM decides to also run `run_test()` just in case (`prompt: 420`, `completion: 20`, `cumulative: 1070`).
       5. Host returns test result; Loop iter 4 -> LLM writes final text report (`prompt: 510`, `completion: 95`, `cumulative: 1675`, `finish_reason: "stop"`).
       6. Contrast summary: `1,675` tokens & `4` round-trips vs. Workflow's `255` tokens & `1` round-trip (`6.5x` token cost and `4x` latency for an identical predictable output).
  4. `7.4 專案選型決策清單（四問檢核）` — Practical 4-question checklist (`步驟是否事先已知？` / `失敗代價是否高？` / `是否需要動態探索未知環境？` / `Token 與延遲預算為何？`) plus a `rule` Callout summarizing when Agent truly earns its keep (open-ended coding/debugging, multi-source investigation, recovery from unknown tool failures).
  5. `terms` block (4 items): Deterministic Workflow vs. Agentic System (確定性工作流與代理系統), LLM Router / Orchestrator (意圖路由與編排器), Evaluation / Evals (離線評測與回歸測試), Latency & Cost Trade-off (延遲與成本權衡).
  6. `7.5 全書總結與附錄導引` — Tie Ch 1 through Ch 7 together into one coherent mental model, leading into the runnable Appendix.

---

## 3. Appendix (`data/chapters/appendix.js`): 從零手寫——55 行純 `requests` 最小可執行 Agent
- **Meta**: `id: "appendix"`, `status: "ready"`, tags: `["#純requests實作", "#零框架依賴", "#全書總串聯", "#可執行範本"]`.
- **Target Length**: 900–1,300 Traditional Chinese characters of crisp engineering commentary + full annotated code + mapping table.
- **Required Sections**:
  1. `A.1 為什麼不用框架，只用一支 requests` — Explain why writing a 55-line pure `requests` script proves you truly understand the protocol: zero hidden magic, 100% portable across OpenAI, DeepSeek, Groq, Gemini OpenAI-compatible endpoint, or local Ollama by changing just 3 config constants (`BASE_URL`, `API_KEY`, `MODEL`).
  2. `A.2 完整程式碼：mini_agent.py（可直接複製執行）` — A clean, valid, syntactically tested ~55-line Python script in a `{ type: "code", lang: "python", caption: "mini_agent.py（只需 pip install requests）" }` block combining EVERY concept from Ch 1–Ch 6:
     - Top 3-line config block (commented presets for Cloud OpenAI-compatible API and Local Ollama `http://localhost:11434/v1/chat/completions`, emphasizing pure standard HTTP).
     - Path-sandboxed `safe_read_file(path)` and `safe_write_file(path, content)` (`Path.resolve()` + `is_relative_to(WORKSPACE)` from Ch 6, returning error strings instead of crashing).
     - `TOOLS` schema list (Ch 3) & `TOOL_MAP` dispatcher.
     - `run_agent(goal)` with `MAX_STEPS = 6` (Ch 4), `temperature = 0` (Ch 2), appending `assistant(tool_calls)` + `{ role: "tool", tool_call_id, content }` (Ch 1 & Ch 3), and exiting on `finish_reason == "stop"`.
  3. `A.3 程式碼與全書章節對照地圖` — Clean `table` mapping each section of `mini_agent.py` back to Ch 1–Ch 7 so readers can audit every line against the theory.
  4. `A.4 下一步延伸方向（從這 55 行長出去）` — Concise bulleted roadmap of 4 real-world upgrades readers can explore next: **Streaming（SSE 串流輸出）**、**MCP（Model Context Protocol 標準工具介面）**、**Observability（執行軌跡追蹤與 Eval）**、**Multi-Agent（多代理分工與交接）**, followed by a `terms` block (4 cards covering SSE Streaming, MCP, LLM Observability/Tracing, Multi-Agent Handoff).

---

## 4. Non-PWA Floating QR Code & Install Prompt (`js/qrcode.js`, `js/pwa_install.js`)
1. **Pure Offline QR Code SVG Encoder (`js/qrcode.js`)**:
   - Zero external dependencies, zero network calls. Implements standard ISO/IEC 18004 Byte-mode QR Code (supporting URLs up to ~120 chars cleanly, Error Correction Level M or L, automatic Version selection, proper Reed-Solomon error correction over GF(256), finder/timing/alignment patterns, masking, and format info).
   - Exports `renderQrSvg(text, { size, margin })` returning a crisp `<svg>` element (with dark `#1c1e21` modules on pure `#ffffff` quiet zone so mobile cameras scan effortlessly).
   - **Mandatory Verification**: During testing, verify the generated QR code actually decodes back to the exact target URL (e.g., via Python `cv2.QRCodeDetector` / `zbar` if installed, or deterministic ISO standard test vector verification).
2. **Floating PWA Installer (`js/pwa_install.js`)**:
   - **Auto-Hide Inside Installed PWA**: Check `window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true`. If true, render NOTHING.
   - **Non-PWA Floating Trigger**: Render a compact, unobtrusive floating pill at bottom-right (`手機安裝 / QR`), positioned cleanly so it never overlaps chapter footer buttons or causes horizontal overflow on 375px screens.
   - **Install Modal / Bottom Sheet**:
     - Builds dynamic install URL: current origin + pathname + `?install=1` (works automatically on both `localhost` and GitHub Pages subpath like `https://<user>.github.io/<repo>/`).
     - **Desktop / General View**: Shows crisp offline SVG QR Code + short URL preview + `"用手機掃碼開啟，即可確認加入主畫面離線閱讀"` caption. If `beforeinstallprompt` is captured on desktop Chrome/Edge, also shows a `"直接安裝到本機"` button.
     - **Mobile View / `?install=1` Auto-Open**:
       - When page loads with `?install=1` in non-PWA mode, automatically opens the clean bottom-sheet install confirmation card (can be dismissed with 1 tap; clean `?install=1` via `history.replaceState` or remember dismissal in `sessionStorage` so F5 doesn't nag repeatedly).
       - If `beforeinstallprompt` is available (Android Chrome/Edge): displays primary button `"確認加入主畫面（離線閱讀）"` calling `deferredPrompt.prompt()`.
       - If iOS Safari (detected via UA/platform): displays a crisp 2-step guide (`1. 點擊瀏覽器底部「分享」圖示` → `2. 選擇「加入主畫面」`).
       - Otherwise: displays concise browser menu hint (`點擊右上角選單 ⋮ → 選擇「安裝應用程式 / 加入主畫面」`).
       - Also includes a collapsible `"顯示給別人掃碼的 QR Code"` toggle on mobile so users can share the book with classmates.

---

## 5. `README.md` & Service Worker v6
- Create a concise, professional Traditional Chinese `README.md` in repo root covering:
  1. Book overview & 7 Chapters + Appendix table of contents.
  2. Architectural highlights (Zero-build Vanilla ES Modules, Dual-view OpenAI Wire JSON Inspector, Offline-first PWA with QR Installer).
  3. Local run command (`python -m http.server 8000`).
  4. GitHub Pages deployment steps (Settings → Pages → Deploy from branch) & PWA mobile install notes (noting HTTPS requirement on GitHub Pages).
- Update `sw.js`:
  - Bump `CACHE_NAME` to `"llm-agent-book-v6"`.
  - Precache list includes `./js/qrcode.js`, `./js/pwa_install.js`, `./data/chapters/ch7.js`, `./data/chapters/appendix.js` (100% match with all web runtime assets on disk).

---

## 6. Verification Checklist (Isolated Chrome PID Only)
1. Strictly launch and terminate ONLY your own isolated `--user-data-dir` Headless Chrome PID (NEVER kill system-wide Chrome).
2. Verify Python syntax of the `mini_agent.py` code string inside `data/chapters/appendix.js` via `ast.parse()` (must be 100% valid Python!).
3. Verify offline QR code output (`js/qrcode.js`) decodes cleanly to the exact `?install=1` URL (zero external network requests).
4. Verify non-PWA floating button visibility, QR modal opening/closing, `?install=1` auto-sheet trigger, and standalone-mode suppression (`matchMedia` mock or flag test).
5. Verify ALL 8 chapters (`ch1`–`ch7` + `appendix`) are `ready`, render cleanly at 375px and 1280px with zero horizontal overflow, zero console errors, all Wire JSON steps parse cleanly, code-block copy buttons work, and `sw.js` v6 precache list matches disk 100%.
6. Update `_DEV_PROGRESS.md` and `AGENTS.md`.