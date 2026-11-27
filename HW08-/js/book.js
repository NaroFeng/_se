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

/** 行內格式：`code` 與 **bold**，以 DOM 節點建構，不注入原始 HTML。 */
const INLINE_RE = /(`[^`]+`|\*\*[^*]+\*\*)/g;

function renderInline(target, raw) {
  const text = raw == null ? "" : String(raw);
  text.split(INLINE_RE).forEach((part) => {
    if (!part) return;
    if (part.length > 2 && part.startsWith("`") && part.endsWith("`")) {
      target.append(h("code", "inline-code", part.slice(1, -1)));
    } else if (part.length > 4 && part.startsWith("**") && part.endsWith("**")) {
      target.append(h("strong", null, part.slice(2, -2)));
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

/** 模式為全書共用：任一除錯器切換後，其餘除錯器也要同步。 */
function syncModeButtons() {
  debuggerInstances.forEach((instance) => instance.setMode(mode));
}

/* ---------------- 區塊渲染 ---------------- */

function renderCodeBlock(block) {
  const wrap = h("figure", "code-block");
  const source = Array.isArray(block.lines) ? block.lines.join("\n") : block.code || "";

  if (block.lang || block.caption) {
    const head = h("div", "code-head");
    if (block.lang) head.append(h("span", "code-lang", block.lang));
    if (block.caption) head.append(h("span", "code-caption", block.caption));
    wrap.append(head);
  }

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
      });      debuggerInstances.push(instance);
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
      selectChapter(target.id);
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
  head.append(h("span", "chapter-kicker", `第 ${chapter.number} 章`));
  head.append(h("h1", "chapter-title", meta.title || chapter.title));
  head.append(h("p", "chapter-subtitle", chapter.subtitle || ""));
  if (meta.summary) head.append(h("p", "chapter-summary", meta.summary));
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

async function selectChapter(id) {
  const chapter = getChapter(id);
  if (!chapter || chapter.status !== "ready") return;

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

  updateProgressBar();
  restoreScroll();
}

function restoreScroll() {
  const map = readProgress();
  const ratio = map[currentChapterId];
  if (typeof ratio === "number" && ratio > 0) {
    requestAnimationFrame(() => {
      const article = el.article;
      const start = article.offsetTop;
      const span = article.offsetHeight - window.innerHeight;
      const target = start + span * Math.min(ratio, 1);
      window.scrollTo({ top: Math.max(target, 0), behavior: "auto" });
    });
  } else {
    window.scrollTo({ top: 0, behavior: "auto" });
  }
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
        selectChapter(chapter.id);
        closeDrawers();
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
  buildToc();
  buildFileTabs();
  showFile(VIRTUAL_FILES[0]);
  document.title = `${BOOK.title}｜${BOOK.subtitle}`;

  const saved = readStore(LS_CHAPTER, null);
  const startId = CHAPTERS.some((c) => c.id === saved && c.status === "ready")
    ? saved
    : (CHAPTERS.find((c) => c.status === "ready") || {}).id;

  selectChapter(startId).catch((err) => {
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
