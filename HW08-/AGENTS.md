# AGENTS.md - Project Engineering Rules

## 1. Core Architecture (Zero-Build Static PWA)
- Use ONLY Vanilla HTML5, CSS3 (CSS custom properties), and native ES Modules (`<script type="module">`).
- DO NOT introduce bundlers (Vite, Webpack), frameworks (React, Vue), or external CDN dependencies (no Tailwind CDN, no Google Fonts CDN). Everything must run 100% offline.
- **GitHub Pages Subpath Safety**: NEVER use root-relative paths starting with `/` (e.g., `/css/style.css`, `/data/...`). ALWAYS use `./` relative paths across HTML, JS `fetch()`, `manifest.json`, and `sw.js`.

## 2. Strict Separation: Engine vs. Data
- `js/player.js` and `js/inspector.js` must be 100% data-driven. NEVER hardcode chapter text, step counts, or API payloads inside JS engine logic.
- Adding a new chapter later must only require adding an entry in `data/chapters.js` and a new JSON file in `data/traces/`.

## 3. Visual & UX Standards (Mobile-First)
- Target viewport priority: 375px-430px mobile screens first, scaling cleanly to desktop (max-width 960px centered).
- **Animation Engine**: Use clean SVG nodes + SVG paths + CSS transitions/animations for moving packet dots. DO NOT use `<canvas>`.
- **Dual-View Inspector**: Every animation step must support instant toggling between:
  1. `科普白話` (Beginner View: plain Traditional Chinese explanation + takeaway).
  2. `真實 API JSON` (Real OpenAI Chat Completions wire format, syntax-highlighted, with clickable/expandable inline annotations on key fields).
- Tone of copy: Traditional Chinese (zh-TW), concise, concrete, zero fluff.

## 4. State & Tracking
- Persist `last_chapter_id` and `inspector_mode` (`beginner` | `api`) in `localStorage`.
- Update `_DEV_PROGRESS.md` after completing each milestone with tested items and remaining tasks.