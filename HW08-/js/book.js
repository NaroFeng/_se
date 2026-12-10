/**
 * js/book.js — 閱輯型互動書外殼（引擎層）
 *
 * 職責：
 *   - 依 data/book_index.js 的目錄載入 data/chapters/ch*.js 並渲染語意化區塊
 *   - 章節目錄抽屜、範例檔案抽屜、頂部閱讀進度條、底部上一章／下一章
 *   - 持久化 last_chapter_id、inspector_mode（explain | wire）、每章閱讀進度
 *
 * 本檔不含任何章節文字或 API payload。
 */

import { BOOK, CHAPTERS, getChapter, neighbors } from "../data/book_index.js";
import { VIRTUAL_FILES } from "../data/files.js";
import { createStepDebugger } from "./debugger.js";
import { highlightCode } from "./highlight.js";
import { initPwaInstaller } from "./pwa_install.js";

const LS_CHAPTER = "last_chapter_id";
const LS_MODE = "inspector_mode";
const LS_PROGRESS = "reading_progress";

const el = {
  progress: document.getElementById("reading-progress"),
  article: document.getElementById("article"),
  nav: document.getElementById("chapter-nav"),
  btnToc: document.getElementById("btn-toc"),
  btnFiles: document.getElementById("btn-files"),
  tocDrawer: document.getElementById("toc-drawer"),
  tocList: document.getElementById("toc-list"),
  filesDrawer: document.getElementById("files-drawer"),
  fileTabs: document.getElementById("file-tabs"),
  fileView: document.getElementById("file-view"),
  scrim: document.getElementById("scrim"),
};

/* ---------------- 小工具 ---------------- */

function h(tag, className, textContent) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (textContent !== undefined && textContent !== null) node.textContent = String(textContent);
  return node;
}

function readStore(key, fallback) {
  try {
    const value = window.localStorage.getItem(key);
    return value === null ? fallback : value;
  } catch (err) {
    return fallback;
  }
}

function writeStore(key, value) {
  try {
    window.localStorage.setItem(key, value);
  } catch (err) {
    /* 隱私模式：忽略 */
  }
}

function readProgress() {
  try {
    return JSON.parse(readStore(LS_PROGRESS, "{}")) || {};
  } catch (err) {
    return {};
  }
}

function writeProgress(map) {
  writeStore(LS_PROGRESS, JSON.stringify(map));
}

/** 行內格式：`code`、`**bold**` 與中文 `#標籤`，皆以 DOM 節點建構，不注入原始 HTML。 */
const INLINE_RE = /(`[^`]+`|\*\*[^*]+\*\*|#[一-鿿][一-鿿A-Za-z0-9_]*)/g;

function renderInline(target, raw) {
  const text = raw == null ? "" : String(raw);
  text.split(INLINE_RE).forEach((part) => {
    if (!part) return;
    if (part.length > 2 && part.startsWith("`") && part.endsWith("`")) {
      const inner = part.slice(1, -1);
      const code = h("code", "inline-code", inner);
      // 太長的行內程式碼改為可換行，避免撐破手機版版面
      if (inner.length > 32) code.classList.add("inline-code--wrap");
      target.append(code);
    } else if (part.length > 4 && part.startsWith("**") && part.endsWith("**")) {
      target.append(h("strong", null, part.slice(2, -2)));
    } else if (part.length > 1 && part.startsWith("#")) {
      // 中文 #標籤：以膠囊樣式就地標示，方便掃描
      target.append(h("span", "inline-tag", part));
    } else {
      target.append(document.createTextNode(part));
    }
  });
}

function inlineNode(tag, className, raw) {
  const node = h(tag, className);
  renderInline(node, raw);
  return node;
}

/* ---------------- 全域狀態 ---------------- */

let currentChapterId = null;
let mode = readStore(LS_MODE) === "wire" ? "wire" : "explain";
const debuggerInstances = [];

/** 還原閱讀位置的期間內，暫停寫入 localStorage 的進度。 */
let suppressProgressWrite = false;

/** 模式為全書共用：任一除錯器切換後，其餘除錯器也要同步。 */
function syncModeButtons() {
  debuggerInstances.forEach((instance) => instance.setMode(mode));
}

/* ---------------- 區塊渲染 ---------------- */

function renderCodeBlock(block) {
  const wrap = h("figure", "code-block");
  const source = Array.isArray(block.lines) ? block.lines.join("\n") : block.code || "";

  const head = h("div", "code-head");
  if (block.lang) head.append(h("span", "code-lang", block.lang));
  if (block.caption) head.append(h("span", "code-caption", block.caption));

  const copyBtn = h("button", "code-copy", "複製程式碼");
  copyBtn.type = "button";
  copyBtn.setAttribute("aria-label", "複製這段程式碼到剪貼簿");
  copyBtn.addEventListener("click", () => copyCodeSource(source, copyBtn));
  head.append(copyBtn);

  wrap.append(head);

  const pre = h("pre", "code-pre");
  const code = h("code", null);
  code.append(highlightCode(source, block.lang));
  pre.append(code);
  wrap.append(pre);
  return wrap;
}

function renderTable(block) {
  const wrap = h("div", "table-wrap");
  if (block.caption) wrap.append(h("figcaption", "table-caption", block.caption));

  const scroll = h("div", "table-scroll");
  const table = h("table", "data-table");

  const thead = h("thead");
  const headRow = h("tr");
  (block.headers || []).forEach((label) => {
    const th = h("th");
    renderInline(th, label);
    headRow.append(th);
  });
  thead.append(headRow);
  table.append(thead);

  const tbody = h("tbody");
  (block.rows || []).forEach((row) => {
    const tr = h("tr");
    (row || []).forEach((cell) => {
      const td = h("td");
      renderInline(td, cell);
      tr.append(td);
    });
    tbody.append(tr);
  });
  table.append(tbody);

  scroll.append(table);
  wrap.append(scroll);
  return wrap;
}

function renderCallout(block) {
  const variant = block.variant || "concept";
  const box = h("aside", `callout callout--${variant}`);
  if (block.title) {
    const title = h("h4", "callout-title");
    renderInline(title, block.title);
    box.append(title);
  }
  const body = h("div", "callout-body");
  if (block.text) {
    const p = h("p");
    renderInline(p, block.text);
    body.append(p);
  }
  if (block.items && block.items.length) {
    const list = h("ul", "callout-list");
    block.items.forEach((item) => {
      const li = h("li");
      renderInline(li, item);
      list.append(li);
    });
    body.append(list);
  }
  box.append(body);
  return box;
}

/**
 * 複製文字到剪貼簿。
 * 優先使用 Clipboard API（非安全來源時不可用），失敗則退回 execCommand。
 * @param {string} text
 * @returns {Promise<boolean>}
 */
function copyToClipboard(text) {
  const value = String(text == null ? "" : text);

  if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
    return navigator.clipboard.writeText(value).then(
      () => true,
      () => fallbackCopy(value)
    );
  }
  return Promise.resolve(fallbackCopy(value));
}

function fallbackCopy(value) {
  try {
    const area = document.createElement("textarea");
    area.value = value;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.top = "-1000px";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    area.setSelectionRange(0, value.length);
    const ok = document.execCommand("copy");
    document.body.removeChild(area);
    return ok;
  } catch (err) {
    return false;
  }
}

/** 點擊搜尋關鍵字按鈕：複製並短暫顯示「已複製」回饋。 */
function copySearchQuery(query, button) {
  copyToClipboard(query).then((ok) => {
    if (button.dataset.originalLabel === undefined) {
      button.dataset.originalLabel = button.textContent;
    }
    button.textContent = ok ? "已複製" : "複製失敗，請手動選取";
    button.classList.add(ok ? "is-copied" : "is-failed");
    if (button._copyTimer) clearTimeout(button._copyTimer);
    button._copyTimer = setTimeout(() => {
      button.textContent = button.dataset.originalLabel;
      button.classList.remove("is-copied", "is-failed");
    }, 1600);
  });
}

/** 程式碼區塊的「複製程式碼」按鈕。 */
function copyCodeSource(source, button) {
  copyToClipboard(source).then((ok) => {
    button.textContent = ok ? "已複製 ✓" : "複製失敗";
    button.classList.add(ok ? "is-copied" : "is-failed");
    if (button._copyTimer) clearTimeout(button._copyTimer);
    button._copyTimer = setTimeout(() => {
      button.textContent = "複製程式碼";
      button.classList.remove("is-copied", "is-failed");
    }, 1600);
  });
}

/**
 * 中文 `#標籤` 膠囊群（章節 meta.tags 或獨立的 tags 區塊）。
 * @param {string[]} items
 */
function renderTagPills(items) {
  const row = h("div", "tag-row");
  (items || []).forEach((tag) => {
    const label = String(tag).trim();
    if (!label) return;
    row.append(h("span", "tag-pill", label.startsWith("#") ? label : `#${label}`));
  });
  return row;
}

/**
 * 「本章專有名詞與延伸搜尋地圖」區塊。
 * 資料格式：{ type:"terms", title, items:[{term_zh, term_en, summary, angle, search_query}] }
 */
function renderTerms(block, context) {
  const section = h("section", "terms-block");

  const title = h("h2", "terms-title", block.title || "本章專有名詞與延伸搜尋");
  title.id = context.slugify(block.title || "terms");
  section.append(title);

  const grid = h("div", "terms-grid");

  (block.items || []).forEach((item) => {
    const card = h("article", "term-card");

    const head = h("div", "term-head");
    head.append(h("h3", "term-zh", item.term_zh || ""));
    if (item.term_en) head.append(h("span", "term-en", item.term_en));
    card.append(head);

    if (item.summary) {
      const summary = h("p", "term-summary");
      renderInline(summary, item.summary);
      card.append(summary);
    }

    if (item.angle) {
      const angle = h("p", "term-angle");
      angle.append(h("span", "term-angle-label", "延伸切入"));
      const body = h("span", "term-angle-text");
      renderInline(body, item.angle);
      angle.append(body);
      card.append(angle);
    }

    if (item.search_query) {
      const btn = h("button", "term-copy", item.search_query);
      btn.type = "button";
      btn.setAttribute("aria-label", `複製搜尋關鍵字：${item.search_query}`);
      btn.addEventListener("click", () => copySearchQuery(item.search_query, btn));
      card.append(btn);
    }

    grid.append(card);
  });

  section.append(grid);
  return section;
}

function renderBlock(block, context) {
  switch (block.type) {
    case "h2": {
      const node = h("h2", "sec-h2");
      renderInline(node, block.text);
      node.id = context.slugify(block.text);
      context.outline.push({ level: 2, text: block.text, id: node.id });
      return node;
    }
    case "h3": {
      const node = h("h3", "sec-h3");
      renderInline(node, block.text);
      node.id = context.slugify(block.text);
      context.outline.push({ level: 3, text: block.text, id: node.id });
      return node;
    }
    case "p":
      return inlineNode("p", "sec-p", block.text);
    case "ul": {
      const list = h("ul", "sec-list");
      (block.items || []).forEach((item) => {
        const li = h("li");
        renderInline(li, item);
        list.append(li);
      });
      return list;
    }
    case "ol": {
      const list = h("ol", "sec-list sec-list--num");
      (block.items || []).forEach((item) => {
        const li = h("li");
        renderInline(li, item);
        list.append(li);
      });
      return list;
    }
    case "code":
      return renderCodeBlock(block);
    case "table":
      return renderTable(block);
    case "callout":
      return renderCallout(block);
    case "terms":
      return renderTerms(block, context);
    case "tags":
      return renderTagPills(block.items || block.tags || []);
    case "debugger": {
      const holder = h("div", "debugger-holder");
      const script = context.debuggers[block.id];
      if (!script) {
        holder.append(h("p", "sec-p", `找不到除錯器腳本：${block.id}`));
        return holder;
      }
      const instance = createStepDebugger(holder, script, {
        mode,
        onModeChange: (next) => {
          mode = next;
          writeStore(LS_MODE, next);
          syncModeButtons();
        },
      });
      debuggerInstances.push(instance);
      return holder;
    }
    default:
      return h("p", "sec-p", "");
  }
}

function slugify(text) {
  return `sec-${String(text)
    .replace(/[^\w\u4e00-\u9fff]+/g, "-")
    .replace(/^-+|-+$/g, "")}`;
}

/* ---------------- 章節渲染 ---------------- */

function renderOutline(outline) {
  if (!outline.length) return null;
  const box = h("nav", "outline-box");
  box.append(h("h5", "outline-title", "本章大綱"));
  const list = h("ol", "outline-list");
  outline.forEach((item) => {
    const li = h("li", `outline-item outline-item--l${item.level}`);
    const link = h("a", null, item.text);
    link.href = `#${item.id}`;
    link.addEventListener("click", (event) => {
      event.preventDefault();
      const target = document.getElementById(item.id);
      if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
    });
    li.append(link);
    list.append(li);
  });
  box.append(list);
  return box;
}

function renderChapterNav(chapter) {
  el.nav.innerHTML = "";
  const { prev, next } = neighbors(chapter.id);

  const makeCard = (target, direction) => {
    if (!target) return null;
    const card = h("a", `nav-card nav-card--${direction}`);
    card.href = "#";
    if (target.status !== "ready") {
      card.classList.add("is-planned");
      card.setAttribute("aria-disabled", "true");
    }
    card.addEventListener("click", (event) => {
      event.preventDefault();
      if (target.status !== "ready") return;
      selectChapter(target.id, { restoreScroll: false });
    });
    card.append(h("span", "nav-card-label", direction === "prev" ? "上一章" : "下一章"));
    const body = h("span", "nav-card-body");
    body.append(h("span", "nav-card-title", `${target.number ? `Ch ${target.number} ` : ""}${target.title}`));
    body.append(h("span", "nav-card-sub", target.subtitle || target.roadmap || ""));
    card.append(body);
    return card;
  };

  const prevCard = makeCard(prev, "prev");
  const nextCard = makeCard(next, "next");
  if (prevCard) el.nav.append(prevCard);
  if (nextCard) el.nav.append(nextCard);
}

function renderChapterHeader(chapter, meta, readingMinutes) {
  const head = h("header", "chapter-head");
  head.append(h("span", "chapter-kicker", chapter.number ? `第 ${chapter.number} 章` : "附錄篇"));
  head.append(h("h1", "chapter-title", meta.title || chapter.title));
  head.append(h("p", "chapter-subtitle", chapter.subtitle || ""));
  if (meta.summary) head.append(h("p", "chapter-summary", meta.summary));

  const tags = meta.tags || chapter.tags;
  if (tags && tags.length) {
    head.append(renderTagPills(tags));
  }

  const readyCount = CHAPTERS.filter((c) => c.status === "ready").length;
  head.append(
    h(
      "p",
      "chapter-meta",
      `閱讀時間約 ${readingMinutes} 分鐘　·　全書規劃 ${CHAPTERS.length} 章，目前完稿 ${readyCount} 章`
    )
  );
  return head;
}

function estimateReadingMinutes(chapterModule) {
  const parts = [];
  (chapterModule.blocks || []).forEach((block) => {
    if (block.text) parts.push(block.text);
    if (block.items) parts.push(block.items.join(""));
    if (block.rows) parts.push(block.rows.flat().join(""));
  });
  const chars = parts.join("").length;
  return Math.max(3, Math.round(chars / 400));
}

/**
 * 強制回到頁面頂端：視窗捲動歸零、內部捲動容器歸零、閱讀進度條歸零。
 * @param {boolean} zeroProgress 是否同步把儲存的閱讀進度清為 0
 */
function resetScrollToTop(zeroProgress) {
  el.progress.style.width = "0%";

  window.scrollTo({ top: 0, left: 0, behavior: "instant" });

  el.article
    .querySelectorAll(".dbg-code, .json-dump, .table-scroll, .code-pre")
    .forEach((node) => {
      node.scrollTop = 0;
      node.scrollLeft = 0;
    });
  if (el.fileView) {
    el.fileView.scrollTop = 0;
    el.fileView.scrollLeft = 0;
  }

  if (zeroProgress) {
    const map = readProgress();
    if (currentChapterId) {
      map[currentChapterId] = 0;
      writeProgress(map);
    }
  }
}

/**
 * 載入並渲染章節。
 * @param {string} id 章節 id
 * @param {{restoreScroll?: boolean}} options
 *   restoreScroll = true  → 頁面初次重載時，依 localStorage 還原上次的閱讀位置
 *   restoreScroll = false → 使用者主動切換章節，一律回到頂端
 */
async function selectChapter(id, options = {}) {
  const chapter = getChapter(id);
  if (!chapter || chapter.status !== "ready") return;

  const restore = options.restoreScroll === true;

  // 主動切換：先關閉抽屜並解除捲動鎖定，再進行渲染
  if (!restore) closeDrawers();

  currentChapterId = chapter.id;
  writeStore(LS_CHAPTER, chapter.id);
  syncToc();

  const module = await import(chapter.module);
  const meta = module.meta || {};
  const blocks = module.blocks || [];
  const debuggers = module.debuggers || {};

  debuggerInstances.length = 0;
  el.article.innerHTML = "";

  const context = { outline: [], debuggers, slugify };
  const header = renderChapterHeader(chapter, meta, estimateReadingMinutes(module));

  // 先渲染所有區塊（讓 outline 收集到 h2/h3），再把目錄插到章節標頭之後
  const body = document.createDocumentFragment();
  blocks.forEach((block) => {
    const node = renderBlock(block, context);
    if (node) body.append(node);
  });

  const outline = renderOutline(context.outline);
  el.article.append(header);
  if (outline) el.article.append(outline);
  el.article.append(body);

  renderChapterNav(chapter);
  el.article.dataset.chapter = chapter.id;

  if (restore) {
    // 先取出已儲存的閱讀比例，再捲動；不可在此之前呼叫 updateProgressBar，
    // 否則會用當下的 scrollY（0）覆蓋掉存的進度。
    const savedRatio = readProgress()[currentChapterId];
    restoreScroll(savedRatio);
  } else {
    // 渲染完成後強制回到頂端，並立即把進度條與儲存的進度歸零
    resetScrollToTop(true);
    updateProgressBar();
  }
}

/**
 * 還原上一次的閱讀位置（僅用於頁面初次重載）。
 * @param {number} ratio 由 localStorage 讀出的閱讀比例（0～1）
 */
function restoreScroll(ratio) {
  if (typeof ratio !== "number" || ratio <= 0) {
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    updateProgressBar();
    return;
  }
  suppressProgressWrite = true;
  requestAnimationFrame(() => {
    const article = el.article;
    const start = article.offsetTop;
    const span = Math.max(article.offsetHeight - window.innerHeight, 1);
    const target = start + span * Math.min(ratio, 1);
    window.scrollTo({ top: Math.max(target, 0), left: 0, behavior: "instant" });
    suppressProgressWrite = false;
    updateProgressBar();
  });
}

/* ---------------- 目錄抽屜 ---------------- */

function buildToc() {
  el.tocList.innerHTML = "";
  CHAPTERS.forEach((chapter) => {
    const item = h("li", `toc-item toc-item--${chapter.status}`);
    item.dataset.chapterId = chapter.id;

    if (chapter.status === "ready") {
      const link = h("a", "toc-link");
      link.href = "#";
      link.append(h("span", "toc-num", chapter.number ? String(chapter.number) : "A"));
      const body = h("span", "toc-body");
      body.append(h("span", "toc-title", chapter.title));
      body.append(h("span", "toc-sub", chapter.subtitle || ""));
      link.append(body);
      link.addEventListener("click", (event) => {
        event.preventDefault();
        // 使用者主動切換：回到頂端（含點擊目前章節的情形）
        selectChapter(chapter.id, { restoreScroll: false });
      });
      item.append(link);
    } else {
      const body = h("span", "toc-body toc-body--planned");
      body.append(h("span", "toc-num", chapter.number ? String(chapter.number) : "A"));
      body.append(h("span", "toc-title", chapter.title));
      body.append(h("span", "toc-sub", chapter.subtitle || ""));
      body.append(h("span", "toc-roadmap", chapter.roadmap || "尚未撰寫"));
      item.append(body);
    }
    el.tocList.append(item);
  });
}

function syncToc() {
  el.tocList.querySelectorAll(".toc-item").forEach((item) => {
    item.classList.toggle("is-active", item.dataset.chapterId === currentChapterId);
  });
}

/* ---------------- 範例檔案抽屜 ---------------- */

function buildFileTabs() {
  el.fileTabs.innerHTML = "";
  VIRTUAL_FILES.forEach((file, i) => {
    const btn = h("button", "file-tab", file.name);
    btn.type = "button";
    btn.addEventListener("click", () => {
      el.fileTabs.querySelectorAll(".file-tab").forEach((tab) => {
        tab.classList.toggle("is-active", tab === btn);
      });
      showFile(file);
    });
    if (i === 0) btn.classList.add("is-active");
    el.fileTabs.append(btn);
  });
}

function showFile(file) {
  const lines = String(file.content || "").replace(/\n$/, "").split("\n");
  el.fileView.textContent = lines
    .map((line, i) => `${String(i + 1).padStart(2, " ")} | ${line}`)
    .join("\n");
}

/* ---------------- 抽屜開關 ---------------- */

function openDrawer(drawer, button) {
  closeDrawers();
  drawer.hidden = false;
  el.scrim.hidden = false;
  document.body.classList.add("is-locked");
  button.setAttribute("aria-expanded", "true");
  drawer.querySelector(".drawer-close").focus();
}

function closeDrawers() {
  [el.tocDrawer, el.filesDrawer].forEach((drawer) => {
    drawer.hidden = true;
  });
  el.scrim.hidden = true;
  document.body.classList.remove("is-locked");
  el.btnToc.setAttribute("aria-expanded", "false");
  el.btnFiles.setAttribute("aria-expanded", "false");
}

/* ---------------- 閱讀進度 ---------------- */

function updateProgressBar() {
  const article = el.article;
  if (!article || !article.offsetHeight) {
    el.progress.style.width = "0%";
    return;
  }
  const start = article.offsetTop;
  const span = Math.max(article.offsetHeight - window.innerHeight, 1);
  const ratio = Math.min(Math.max((window.scrollY - start) / span, 0), 1);
  el.progress.style.width = `${(ratio * 100).toFixed(2)}%`;

  // 還原閱讀位置期間不寫入，避免用當下的 scrollY 覆蓋掉存的進度
  if (suppressProgressWrite) return;

  if (currentChapterId) {
    const map = readProgress();
    map[currentChapterId] = Number(ratio.toFixed(3));
    writeProgress(map);
  }
}

let scrollTicking = false;
window.addEventListener(
  "scroll",
  () => {
    if (scrollTicking) return;
    scrollTicking = true;
    requestAnimationFrame(() => {
      updateProgressBar();
      scrollTicking = false;
    });
  },
  { passive: true }
);

/* ---------------- 事件 ---------------- */

el.btnToc.addEventListener("click", () => {
  if (el.tocDrawer.hidden) openDrawer(el.tocDrawer, el.btnToc);
  else closeDrawers();
});

el.btnFiles.addEventListener("click", () => {
  if (el.filesDrawer.hidden) openDrawer(el.filesDrawer, el.btnFiles);
  else closeDrawers();
});

el.scrim.addEventListener("click", closeDrawers);

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") closeDrawers();
});

document.addEventListener("click", (event) => {
  const closer = event.target.closest(".drawer-close");
  if (closer) closeDrawers();
});

/* ---------------- 啟動 ---------------- */

function boot() {
  // 無論快取中的 DOM 狀態如何，初始化時一律先關閉所有抽屜，
  // 避免 F5 刷新後抽屜殘留在畫面上而無法收起。
  closeDrawers();

  // 非 PWA 模式才顯示浮動安裝引導（已安裝為 standalone PWA 時完全不渲染）
  try {
    initPwaInstaller();
  } catch (err) {
    /* 安裝引導失敗不影響主要功能 */
  }

  buildToc();
  buildFileTabs();
  showFile(VIRTUAL_FILES[0]);
  document.title = `${BOOK.title}｜${BOOK.subtitle}`;

  const saved = readStore(LS_CHAPTER, null);
  const startId = CHAPTERS.some((c) => c.id === saved && c.status === "ready")
    ? saved
    : (CHAPTERS.find((c) => c.status === "ready") || {}).id;

  // 頁面初次重載：依 localStorage 還原上次的閱讀位置
  selectChapter(startId, { restoreScroll: true }).catch((err) => {
    el.article.innerHTML = "";
    const box = h("div", "load-error");
    box.append(h("p", null, "章節載入失敗。"));
    box.append(h("pre", null, String((err && err.message) || err)));
    el.article.append(box);
  });
}

boot();

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {
      /* file:// 或離線環境下註冊失敗不影響主要功能 */
    });
  });
}
