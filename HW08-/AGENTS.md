# AGENTS.md - Project Engineering Rules (v2: Interactive Technical Book)

## 1. Core Architecture (Zero-Build Static PWA)
- Use ONLY Vanilla HTML5, CSS3 (CSS custom properties), and native ES Modules (`<script type="module">`).
- DO NOT introduce bundlers (Vite, Webpack), frameworks (React, Vue), or external CDN dependencies. Everything must run 100% offline.
- **GitHub Pages Subpath Safety**: NEVER use root-relative paths starting with `/`. ALWAYS use `./` relative paths across HTML, JS `fetch()`, `manifest.json`, and `sw.js`.
- **PWA Cache Hygiene**: Whenever files are added, renamed, or removed, update `sw.js` precache list AND bump `CACHE_NAME` (e.g., `llm-agent-book-v4`) with cleanup of old caches on `activate`.
- **Service Worker Strategy: Network-First with Cache Fallback**: same-origin `GET` requests MUST try `fetch(req, { cache: "no-cache" })` first, update the cache on HTTP 200, and fall back to `caches.match(req)` only when the network fails. Cache-First is forbidden — it can serve a stale `index.html` together with stale CSS/JS and produce mixed-version UI state. `install` MUST call `self.skipWaiting()` and `activate` MUST call `self.clients.claim()` (plus delete every cache whose name !== `CACHE_NAME`).
- **Drawer Defensive Guards**: a cached or partially rendered DOM must never leave a drawer visible. Keep `.drawer[hidden], .drawer-backdrop[hidden] { display: none !important; }` in `css/style.css`, and always call `closeDrawers()` during `js/book.js` initialization.

## 2. Book-First Philosophy & Strict Separation
- **Reading Comes First (75% Prose / 25% Inline Debugger)**: This is a serious, well-structured technical book, NOT a flashy animation landing page. Optimize typography for comfortable long-form reading on mobile (375px–430px) and desktop (optimal measure ~68ch inside a clean centered layout).
- **No Dumbed-Down Dialogue**: Write in clear, rigorous, plain Traditional Chinese (zh-TW). Explain *why* a design exists, *how* the I/O works, and *where* it breaks in production.
- **Bilingual First-Use Terminology**: Core engineering concepts MUST be annotated with a precise Chinese–English pairing at their first occurrence in each chapter (e.g. 無狀態協定（Stateless Protocol）、受限解碼（Constrained Decoding）、結束原因（Finish Reason）), and key concepts should be emphasized with `**bold**` for scanability.
- **Progressive Terminology Rule (Ch 3 onward)**: from Ch 3 and Ch 4 onward, introduce the standard industry English term alongside the Chinese explanation (Function Calling、Tool Schema、ReAct、Agent Loop…) and carry the Chinese `#標籤` pills for quick scanning; do NOT re-introduce every term bilingually in every chapter.
- **Inline Identifier Discipline**: protocol/code identifiers (`messages`, `tool_calls`, `finish_reason`, `response_format`, `tool_call_id`) always stay in monospace `` `code` ``; plain-English search keywords live only in the chapter-end `terms` cards so the narrative prose stays readable.
- **Data vs. Engine Separation**:
  - `js/book.js`, `js/debugger.js`, and `js/json_view.js` must contain ZERO hardcoded chapter prose or trace payloads.
  - Each chapter lives in its own ES module under `data/chapters/ch*.js` and registers metadata in `data/book_index.js`.
  - Inline debuggers are rendered at exact placement markers inside chapter sections (`{ type: "debugger", id: "..." }`), NOT forced to the top of the page.

### 2.1 Structured Block Renderer (`js/book.js`)

Chapter files export an ordered `blocks` array. Supported semantic block types:

- `h2`, `h3`: Section headings (auto-linked to in-chapter outline).
- `p`: Rich paragraph (supports inline `` `code` `` and `**bold**` safely parsed without raw HTML injection).
- `ul` / `ol`: Bulleted or numbered lists.
- `code`: Syntax-highlighted code block with `lang` label (e.g., `python`, `json`, `http`) and optional `caption`. Every code block MUST offer a lightweight 「複製程式碼」 button (same clipboard helper as the terms search button), so readers can copy a runnable script in one click.
- `table`: Clean scrollable comparison table (`headers`, `rows`).
- `callout`: Highlighted box with `variant` (`"concept"` | `"pitfall"` | `"rule"`), `title`, and body text.
- `debugger`: Embeds an interactive Step Debugger instance by `debuggerId` right inside the reading flow.
- `terms`: **本章專有名詞與延伸搜尋地圖** — see §2.2.
- `tags`: a row of Chinese `#標籤` pills (`{ type: "tags", items: ["#無狀態協定", …] }`) — see §2.3.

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

### 2.3 Chinese `#標籤` Convention

Chinese hashtag pills are the book's primary scan-level vocabulary marker. Two supported placements:

1. **Chapter-level (recommended)**: `meta.tags = ["#工具呼叫", "#控制反轉", "#參數契約", "#因果鏈配對"]` in `data/chapters/chN.js`. The renderer draws them as pills directly under the chapter title (`meta.tags` OR `chapter.tags` may supply them).
2. **Inline**: a `#中文標籤` token inside any paragraph is rendered as an inline pill (`.inline-tag`).

Rules:

- 3–4 focused tags per chapter; they must complement, not duplicate, the `terms` cards.
- The tag text is Chinese-first and short (2–6 characters) — the English counterpart belongs in the `terms` card (`term_en`), not in the pill.
- The inline parser only treats `#` + a CJK character as a tag, so ordinary text such as `#1` or markdown headings are never swallowed.
- Long inline code spans (> 32 chars) MUST be allowed to wrap (`inline-code--wrap`), otherwise they break the 375px layout.

## 3. Unified Inline Step Debugger (`js/debugger.js`)
- DO NOT use `<canvas>` or floating-dot node-graph animations.
- Every inline debugger renders a vertical, mobile-friendly 3-part stack:
  1. **Scenario Tabs** (if the debugger has 2+ scenarios, e.g., Free Text vs. JSON Schema) + Step Controls (`上一步` / `下一步` / `重設` + `Step X / N`).
  2. **Python Host Code Pane**: Compact Python code (10–18 lines for a single call; up to ~21 lines when an agent loop needs its `TOOL_MAP` / `MAX_STEPS` scaffolding) with line numbers; currently executing line(s) are highlighted cleanly.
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

## 5. Offline QR Code & PWA Install Guide (`js/qrcode.js`, `js/pwa_install.js`)

### 5.1 Pure Offline QR Encoder (`js/qrcode.js`)
- MUST be a self-contained ISO/IEC 18004 **Byte Mode** encoder: GF(256) arithmetic, Reed-Solomon error correction, automatic Version selection, block splitting + interleaving, finder/separator/timing/alignment patterns, data placement, 8 mask patterns with penalty scoring, and BCH format information.
- **Zero external dependencies and zero network calls** — calling any third-party QR API or loading a remote image is forbidden; the SVG is generated entirely in the browser.
- API: `renderQrSvg(text, { size, margin })` → `<svg>` element with dark `#1c1e21` modules on a pure `#ffffff` quiet zone.
- Verification requirement: the generated QR MUST decode back to the exact target string (e.g. via OpenCV `QRCodeDetector` on a screenshot of the rendered SVG).

### 5.2 Floating Install Guide (`js/pwa_install.js`)
- **Auto-hide inside an installed PWA**: if `matchMedia("(display-mode: standalone)").matches || navigator.standalone === true`, render NOTHING at all (no trigger, no modal).
- **Non-PWA trigger**: a compact, unobtrusive floating pill at the bottom-right that never overlaps the chapter footer and never causes horizontal overflow at 375px.
- **Install URL** MUST be built as `location.origin + location.pathname + "?install=1"` so GitHub Pages sub-path deployments work unchanged.
- **`?install=1` entry**: auto-open the bottom-sheet install confirmation, then remove the parameter via `history.replaceState` and remember the dismissal in `sessionStorage` so a reload does not nag again. Closing the *desktop* modal must NOT suppress the mobile sheet.
- The sheet must offer: a one-tap system install button when `beforeinstallprompt` was captured (Android), a two-step 分享 → 加入主畫面 guide on iOS Safari, a menu hint elsewhere, and a collapsible QR toggle for sharing with others.
- MUST NOT introduce any external request, CDN, or framework.