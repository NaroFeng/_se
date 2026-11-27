/**
 * js/app.js — 應用程式外殼
 *
 *  responsibilities:
 *   - 章節切換（章節清單來自 data/chapters.js）
 *   - 載入 data/traces/*.json 並交給播放器
 *   - 雙視圖切換與 localStorage 持久化
 *   - 虛擬專案檔案視窗
 *   - Service Worker 註冊
 *
 * 所有路徑皆使用 ./ 相對路徑，確保 GitHub Pages 子路徑部署可用。
 */

import { CHAPTERS } from "../data/chapters.js";
import { VIRTUAL_FILES } from "../data/files.js";
import { TracePlayer } from "./player.js";
import { createInspector } from "./inspector.js";

const LS_CHAPTER = "last_chapter_id";
const LS_MODE = "inspector_mode";

const el = {
  pills: document.getElementById("chapter-pills"),
  tag: document.getElementById("chapter-tag"),
  title: document.getElementById("chapter-title"),
  sub: document.getElementById("chapter-sub"),
  prose: document.getElementById("prose"),
  stage: document.getElementById("stage"),
  inspector: document.getElementById("inspector"),
  indicator: document.getElementById("step-indicator"),
  toggle: document.getElementById("mode-toggle"),
  modal: document.getElementById("files-modal"),
  fileTabs: document.getElementById("file-tabs"),
  fileView: document.getElementById("file-view"),
  btnFiles: document.getElementById("btn-files"),
};

/* ---------------- localStorage ---------------- */

function readStore(key) {
  try {
    return window.localStorage.getItem(key);
  } catch (err) {
    return null;
  }
}

function writeStore(key, value) {
  try {
    window.localStorage.setItem(key, value);
  } catch (err) {
    /* 隱私模式或磁碟配額限制：忽略即可 */
  }
}

/* ---------------- 狀態 ---------------- */

let currentChapterId = CHAPTERS.length ? CHAPTERS[0].id : null;
let currentStep = null;

const player = new TracePlayer(el.stage, {
  indicator: el.indicator,
  onStep: (step) => {
    currentStep = step;
    inspector.render(step);
  },
});

const inspector = createInspector(el.inspector, {
  mode: readStore(LS_MODE) === "api" ? "api" : "beginner",
  onModeChange: (mode) => {
    writeStore(LS_MODE, mode);
    syncToggle(mode);
    inspector.render(currentStep);
  },
});

/* ---------------- 章節清單 ---------------- */

function buildPills() {
  el.pills.innerHTML = "";
  CHAPTERS.forEach((chapter) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "pill";
    btn.setAttribute("role", "tab");
    btn.dataset.chapterId = chapter.id;

    const title = document.createElement("b");
    title.textContent = `Ch ${chapter.number} ${chapter.title}`;
    const sub = document.createElement("span");
    sub.textContent = chapter.subtitle;

    btn.append(title, sub);
    btn.addEventListener("click", () => selectChapter(chapter.id));
    el.pills.append(btn);
  });
}

function syncPills() {
  el.pills.querySelectorAll(".pill").forEach((pill) => {
    const active = pill.dataset.chapterId === currentChapterId;
    pill.setAttribute("aria-selected", String(active));
  });
}

/* ---------------- 內文 ---------------- */

function appendInline(elNode, text) {
  const parts = String(text).split("`");
  parts.forEach((part, i) => {
    if (i % 2 === 1) {
      const code = document.createElement("code");
      code.textContent = part;
      elNode.appendChild(code);
    } else {
      elNode.appendChild(document.createTextNode(part));
    }
  });
}

function renderProse(chapter) {
  el.tag.textContent = `CH ${chapter.number}`;
  el.title.textContent = chapter.title;
  el.sub.textContent = `${chapter.subtitle}｜${chapter.lead}`;

  el.prose.innerHTML = "";
  (chapter.prose || []).forEach((block) => {
    const wrap = document.createElement("div");
    wrap.className = "prose-block";

    const heading = document.createElement("h4");
    heading.textContent = block.heading;
    wrap.append(heading);

    (block.body || []).forEach((para) => {
      const p = document.createElement("p");
      appendInline(p, para);
      wrap.append(p);
    });

    el.prose.append(wrap);
  });
}

/* ---------------- 章節載入 ---------------- */

function showStageNotice(html) {
  el.stage.innerHTML = "";
  const box = document.createElement("div");
  box.className = "notice";
  box.innerHTML = html;
  el.stage.append(box);
}

async function selectChapter(id) {
  const chapter = CHAPTERS.find((item) => item.id === id);
  if (!chapter) return;

  currentChapterId = chapter.id;
  writeStore(LS_CHAPTER, chapter.id);
  syncPills();
  renderProse(chapter);
  el.indicator.textContent = "載入中…";

  try {
    const url = new URL(chapter.trace, document.baseURI);
    const response = await fetch(url, { cache: "no-cache" });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const trace = await response.json();
    player.load(trace);
  } catch (err) {
    showStageNotice(
      `<b>讀不到 trace 檔案。</b><br>` +
        `原因：${String(err && err.message ? err.message : err)}<br>` +
        `本專案使用 ES Module 與 fetch 載入 JSON，必須透過 HTTP 伺服器開啟，` +
        `不能直接雙擊 index.html。請在專案根目錄執行：<br>` +
        `<code>python -m http.server 8000</code>，再打開 ` +
        `<code>http://localhost:8000/</code>`
    );
  }
}

/* ---------------- 模式切換 ---------------- */

function syncToggle(mode) {
  el.toggle.querySelectorAll(".seg-btn").forEach((btn) => {
    btn.setAttribute("aria-selected", String(btn.dataset.mode === mode));
  });
}

el.toggle.addEventListener("click", (event) => {
  const btn = event.target.closest(".seg-btn");
  if (!btn) return;
  inspector.setMode(btn.dataset.mode);
});

/* ---------------- 虛擬專案檔案 ---------------- */

function buildFileTabs() {
  el.fileTabs.innerHTML = "";
  VIRTUAL_FILES.forEach((file, i) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "file-tab";
    btn.setAttribute("role", "tab");
    btn.setAttribute("aria-selected", String(i === 0));
    btn.textContent = file.name;
    btn.addEventListener("click", () => {
      el.fileTabs.querySelectorAll(".file-tab").forEach((tab) => {
        tab.setAttribute("aria-selected", String(tab === btn));
      });
      showFile(file);
    });
    el.fileTabs.append(btn);
  });
}

function showFile(file) {
  const lines = file.content.replace(/\n$/, "").split("\n");
  el.fileView.textContent = lines
    .map((line, i) => `${String(i + 1).padStart(2, " ")} | ${line}`)
    .join("\n");
}

function openFiles() {
  buildFileTabs();
  showFile(VIRTUAL_FILES[0]);
  el.modal.hidden = false;
  document.body.style.overflow = "hidden";
}

function closeFiles() {
  el.modal.hidden = true;
  document.body.style.overflow = "";
}

el.btnFiles.addEventListener("click", openFiles);
el.modal.addEventListener("click", (event) => {
  if (event.target.hasAttribute("data-close")) closeFiles();
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !el.modal.hidden) closeFiles();
});

/* ---------------- 啟動 ---------------- */

function boot() {
  buildPills();
  syncToggle(inspector.getMode());

  const saved = readStore(LS_CHAPTER);
  const startId = CHAPTERS.some((c) => c.id === saved) ? saved : currentChapterId;
  selectChapter(startId);
}

boot();

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {
      /* 離線或 file:// 環境下註冊失敗不影響主要功能 */
    });
  });
}
