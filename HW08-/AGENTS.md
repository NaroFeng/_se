# AGENTS.md - Project Engineering Rules (v2: Interactive Technical Book)

## 1. Core Architecture (Zero-Build Static PWA)
- Use ONLY Vanilla HTML5, CSS3 (CSS custom properties), and native ES Modules (`<script type="module">`).
- DO NOT introduce bundlers (Vite, Webpack), frameworks (React, Vue), or external CDN dependencies. Everything must run 100% offline.
- **GitHub Pages Subpath Safety**: NEVER use root-relative paths starting with `/`. ALWAYS use `./` relative paths across HTML, JS `fetch()`, `manifest.json`, and `sw.js`.
- **PWA Cache Hygiene**: Whenever files are added, renamed, or removed, update `sw.js` precache list AND bump `CACHE_NAME` (e.g., `llm-agent-book-v2`) with cleanup of old caches on `activate`.

## 2. Book-First Philosophy & Strict Separation
- **Reading Comes First (75% Prose / 25% Inline Debugger)**: This is a serious, well-structured technical book, NOT a flashy animation landing page. Optimize typography for comfortable long-form reading on mobile (375px–430px) and desktop (optimal measure ~68ch inside a clean centered layout).
- **No Dumbed-Down Dialogue**: Write in clear, rigorous, plain Traditional Chinese (zh-TW). Explain *why* a design exists, *how* the I/O works, and *where* it breaks in production.
- **Bilingual First-Use Terminology**: Core engineering concepts MUST be annotated with a precise Chinese–English pairing at their first occurrence in each chapter (e.g. 無狀態協定（Stateless Protocol）、受限解碼（Constrained Decoding）、結束原因（Finish Reason）), and key concepts should be emphasized with `**bold**` for scanability.
- **Data vs. Engine Separation**:
  - `js/book.js`, `js/debugger.js`, and `js/json_view.js` must contain ZERO hardcoded chapter prose or trace payloads.
  - Each chapter lives in its own ES module under `data/chapters/ch*.js` and registers metadata in `data/book_index.js`.
  - Inline debuggers are rendered at exact placement markers inside chapter sections (`{ type: "debugger", id: "..." }`), NOT forced to the top of the page.

### 2.1 Structured Block Renderer (`js/book.js`)

Chapter files export an ordered `blocks` array. Supported semantic block types:

- `h2`, `h3`: Section headings (auto-linked to in-chapter outline).
- `p`: Rich paragraph (supports inline `` `code` `` and `**bold**` safely parsed without raw HTML injection).
- `ul` / `ol`: Bulleted or numbered lists.
- `code`: Syntax-highlighted code block with `lang` label (e.g., `python`, `json`, `http`) and optional `caption`.
- `table`: Clean scrollable comparison table (`headers`, `rows`).
- `callout`: Highlighted box with `variant` (`"concept"` | `"pitfall"` | `"rule"`), `title`, and body text.
- `debugger`: Embeds an interactive Step Debugger instance by `debuggerId` right inside the reading flow.
- `terms`: **本章專有名詞與延伸搜尋地圖** — see §2.2.

### 2.2 Terms Map Block (`type: "terms"`)

A chapter-level reference panel that consolidates the vocabulary introduced in the chapter and points readers at further reading **without any external URL** (the app must stay a fully offline PWA).

Data format:

```js
{
  type: "terms",
  title: "本章專有名詞與延伸搜尋地圖",
  items: [
    {
      term_zh: "無狀態協定",              // 中文專有名詞
      term_en: "Stateless Protocol",       // 英文對照（等寬字體顯示）
      summary: "一句話的工程定位說明。",     // 一句話定位
      angle: "往上看：…；往旁看：…",         // 延伸切入角度
      search_query: "stateless protocol api request independence"
    }
  ]
}
```

Rendering requirements:

- Card-based, easy to scan. Single column on 375px mobile, 2-column grid on ≥620px desktop.
- Each card shows: `term_zh` (bold) + `term_en` (mono, muted) + `summary` + `angle` (labelled 「延伸切入」) + a search-query button.
- The search-query button copies `search_query` to the clipboard via `navigator.clipboard.writeText()`, with a `document.execCommand("copy")` fallback for non-secure contexts, and briefly shows 「已複製」 as feedback (reverting to the original label afterwards).
- **No outbound links**: never render `<a href="http…">` inside a terms block.
- Placement: before the chapter's closing summary section (e.g. Ch 1 before `1.5`, Ch 2 before `2.5`); it is not numbered and does not enter the in-chapter outline.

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
- **Chapter navigation must be explicit about intent** (`js/book.js` → `selectChapter(id, { restoreScroll })`):
  - `restoreScroll: true` — **page (re)load only**: restore the saved reading position for that chapter. The saved ratio MUST be read BEFORE the progress bar recomputes, otherwise the freshly computed `scrollY = 0` overwrites the stored progress and the position is lost.
  - `restoreScroll: false` — **user-initiated switch** (TOC entry, 上一章 / 下一章 card, or clicking the chapter already open): close the TOC drawer and release any scroll lock → render the chapter → force `window.scrollTo({ top: 0, left: 0, behavior: "instant" })` → reset every internal scroll container (`scrollTop`/`scrollLeft = 0`) → immediately zero the reading progress bar and the stored reading progress.
- Remove obsolete Phase 1 files cleanly (no dead code left in repo) and update `_DEV_PROGRESS.md` with verification results.