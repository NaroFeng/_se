# AGENTS.md - Project Engineering Rules (v2: Interactive Technical Book)

## 1. Core Architecture (Zero-Build Static PWA)
- Use ONLY Vanilla HTML5, CSS3 (CSS custom properties), and native ES Modules (`<script type="module">`).
- DO NOT introduce bundlers (Vite, Webpack), frameworks (React, Vue), or external CDN dependencies. Everything must run 100% offline.
- **GitHub Pages Subpath Safety**: NEVER use root-relative paths starting with `/`. ALWAYS use `./` relative paths across HTML, JS `fetch()`, `manifest.json`, and `sw.js`.
- **PWA Cache Hygiene**: Whenever files are added, renamed, or removed, update `sw.js` precache list AND bump `CACHE_NAME` (e.g., `llm-agent-book-v2`) with cleanup of old caches on `activate`.

## 2. Book-First Philosophy & Strict Separation
- **Reading Comes First (75% Prose / 25% Inline Debugger)**: This is a serious, well-structured technical book, NOT a flashy animation landing page. Optimize typography for comfortable long-form reading on mobile (375px–430px) and desktop (optimal measure ~68ch inside a clean centered layout).
- **No Dumbed-Down Dialogue**: Write in clear, rigorous, plain Traditional Chinese (zh-TW). Explain *why* a design exists, *how* the I/O works, and *where* it breaks in production.
- **Data vs. Engine Separation**:
  - `js/book.js`, `js/debugger.js`, and `js/json_view.js` must contain ZERO hardcoded chapter prose or trace payloads.
  - Each chapter lives in its own ES module under `data/chapters/ch*.js` and registers metadata in `data/book_index.js`.
  - Inline debuggers are rendered at exact placement markers inside chapter sections (`{ type: "debugger", id: "..." }`), NOT forced to the top of the page.

## 3. Unified Inline Step Debugger (`js/debugger.js`)
- DO NOT use `<canvas>` or floating-dot node-graph animations.
- Every inline debugger renders a vertical, mobile-friendly 3-part stack:
  1. **Scenario Tabs** (if the debugger has 2+ scenarios, e.g., Free Text vs. JSON Schema) + Step Controls (`上一步` / `下一步` / `重設` + `Step X / N`).
  2. **Python Host Code Pane**: Compact 10–18 line Python code with line numbers; currently executing line(s) are highlighted cleanly.
  3. **Live State & I/O Pane**:
     - Cumulative `messages[]` stack (older turns stay visible and dimmed with `[重傳]` tag; newly added items highlight with `[新增]`), OR live Python console output (`stdout` / `Traceback`) when relevant.
     - Live token/status strip (`本次 Prompt` / `本次 Output` / `累積計費 Tokens` / `finish_reason`).
     - Dual-view toggle for the current step: `[ 重點解讀 ]` vs. `[ 原始 OpenAI JSON ]` (wire dump with clickable inline field annotations).

## 4. State & Tracking
- Persist `last_chapter_id`, `inspector_mode` (`explain` | `wire`), and scroll/reading progress in `localStorage`.
- Remove obsolete Phase 1 files cleanly (no dead code left in repo) and update `_DEV_PROGRESS.md` with verification results.