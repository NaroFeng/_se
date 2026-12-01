/* ============================================================
   deck-mode.js — #projects「清單時間軸 ↔ 簡報逐頁模式」外掛
   獨立 IIFE 模組（非 ES Module），自給自足，不依賴 app.js。
   ============================================================ */
(function () {
  "use strict";

  var data = window.SE_SHOWCASE_DATA;
  var PROJECTS = data && Array.isArray(data.PROJECTS) ? data.PROJECTS : null;
  if (!PROJECTS || !PROJECTS.length) { return; }
  var host = document.getElementById("projects");
  var layout = document.querySelector(".projects-layout");
  if (!host || !layout) { return; }

  var total = PROJECTS.length;
  var idx = 0;
  var deckOn = false;
  var raf = window.requestAnimationFrame || function (fn) { window.setTimeout(fn, 16); };

  /* ---------- 小工具 ---------- */
  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) { node.className = cls; }
    if (text != null) { node.textContent = text; }
    return node;
  }
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function isExternal(href) { return /^https?:\/\//i.test(href || ""); }
  function modalOpen() {
    var m = document.getElementById("projectModal");
    if (!m) { return false; }
    if (m.hidden) { return false; }
    if (m.classList && m.classList.contains("hidden")) { return false; }
    var cs = window.getComputedStyle ? window.getComputedStyle(m) : null;
    return !(cs && (cs.display === "none" || cs.visibility === "hidden"));
  }
  function inField(node) {
    if (!node) { return false; }
    var tag = (node.tagName || "").toLowerCase();
    if (tag === "input" || tag === "textarea" || tag === "select") { return true; }
    return !!node.isContentEditable;
  }

  /* ---------- .dm-bar 切換工具列 ---------- */
  var bar = el("div", "dm-bar");
  var seg = el("div", "dm-seg");
  seg.setAttribute("role", "tablist");
  seg.setAttribute("aria-label", "專案檢視模式");
  var btnTimeline = el("button", "dm-seg-btn is-active", "清單時間軸");
  var btnDeck = el("button", "dm-seg-btn", "簡報逐頁模式");
  btnTimeline.type = "button";
  btnDeck.type = "button";
  btnTimeline.setAttribute("role", "tab");
  btnDeck.setAttribute("role", "tab");
  btnTimeline.setAttribute("aria-selected", "true");
  btnDeck.setAttribute("aria-selected", "false");
  seg.appendChild(btnTimeline);
  seg.appendChild(btnDeck);
  bar.appendChild(seg);
  bar.appendChild(el("div", "dm-hint", "← / → 換頁"));

  /* ---------- .dm-stage 簡報舞台 ---------- */
  var stage = el("section", "dm-stage");
  stage.id = "dmStage";
  stage.hidden = true;
  stage.setAttribute("aria-label", "簡報逐頁模式");
  var prog = el("div", "dm-progress");
  prog.setAttribute("role", "progressbar");
  prog.setAttribute("aria-valuemin", "1");
  prog.setAttribute("aria-valuemax", String(total));
  var progFill = el("span", "dm-progress-fill");
  prog.appendChild(progFill);
  var top = el("div", "dm-top");
  var count = el("div", "dm-count");
  var countCur = el("span", "dm-count-cur", "01");
  var countTotal = el("span", "dm-count-total", " / " + pad(total));
  count.appendChild(countCur);
  count.appendChild(countTotal);
  var caps = el("div", "dm-caps");
  caps.setAttribute("role", "tablist");
  caps.setAttribute("aria-label", "專案頁碼");
  var capBtns = [];
  for (var i = 0; i < total; i++) {
    (function (n) {
      var b = el("button", "dm-cap", pad(n + 1));
      b.type = "button";
      b.setAttribute("role", "tab");
      b.addEventListener("click", function () { go(n); });
      caps.appendChild(b);
      capBtns.push(b);
    })(i);
  }
  top.appendChild(count);
  top.appendChild(caps);
  var body = el("div", "dm-body");
  var colMain = el("div", "dm-col-main");
  var badge = el("span", "dm-badge");
  var title = el("h3", "dm-title");
  var position = el("p", "dm-position");
  var ul = el("ul", "dm-highlights");
  colMain.appendChild(badge);
  colMain.appendChild(title);
  colMain.appendChild(position);
  colMain.appendChild(ul);
  var colSide = el("aside", "dm-col-side");
  var metrics = el("div", "dm-metrics");
  var tech = el("div", "dm-tech");
  colSide.appendChild(metrics);
  colSide.appendChild(tech);
  body.appendChild(colMain);
  body.appendChild(colSide);
  var foot = el("footer", "dm-foot");
  var links = el("div", "dm-links");
  var nav = el("div", "dm-nav");
  var prevBtn = el("button", "dm-nav-btn ghost", "← 上一個");
  var nextBtn = el("button", "dm-nav-btn", "下一個 →");
  prevBtn.type = "button";
  nextBtn.type = "button";
  nav.appendChild(prevBtn);
  nav.appendChild(nextBtn);
  foot.appendChild(links);
  foot.appendChild(nav);
  stage.appendChild(prog);
  stage.appendChild(top);
  stage.appendChild(body);
  stage.appendChild(foot);

  /* 插入於 .projects-layout 正前方：dm-bar → dm-stage → 原清單時間軸 */
  layout.parentNode.insertBefore(bar, layout);
  layout.parentNode.insertBefore(stage, layout);

  /* ---------- 渲染單頁內容 ---------- */
  function render() {
    var p = PROJECTS[idx] || {};
    badge.textContent = p.badge || "";
    title.textContent = p.title || "";
    position.innerHTML = p.position || "";
    ul.innerHTML = "";
    (p.highlights || []).forEach(function (h) {
      var li = document.createElement("li");
      li.innerHTML = h;
      ul.appendChild(li);
    });
    metrics.innerHTML = "";
    (p.metrics || []).forEach(function (m) {
      var card = el("div", "dm-metric");
      card.appendChild(el("div", "dm-metric-v", m.v));
      card.appendChild(el("div", "dm-metric-k", m.k));
      metrics.appendChild(card);
    });
    tech.innerHTML = "";
    (p.tech || []).forEach(function (t) {
      tech.appendChild(el("span", "dm-tech-tag", t));
    });
    links.innerHTML = "";
    (p.links || []).forEach(function (l) {
      var a = el("a", "dm-link" + (l.primary ? " is-primary" : ""), l.label || l.href);
      a.href = l.href || "#";
      if (isExternal(l.href)) { a.target = "_blank"; a.rel = "noopener"; }
      links.appendChild(a);
    });
    countCur.textContent = pad(idx + 1);
    progFill.style.width = (((idx + 1) / total) * 100).toFixed(2) + "%";
    prog.setAttribute("aria-valuenow", String(idx + 1));
    for (var n = 0; n < capBtns.length; n++) {
      var on = n === idx;
      capBtns[n].classList.toggle("is-active", on);
      capBtns[n].setAttribute("aria-selected", on ? "true" : "false");
    }
  }

  /* ---------- 模式切換 / 換頁 ---------- */
  function setMode(deck) {
    deckOn = !!deck;
    /* 只切顯示狀態：既有篩選列（若存在）狀態完全不動，切回時原樣顯示 */
    layout.classList.toggle("dm-hidden", deckOn);
    stage.hidden = !deckOn;
    stage.classList.remove("dm-on");
    if (deckOn) {
      render();
      raf(function () { stage.classList.add("dm-on"); });
    }
    btnDeck.classList.toggle("is-active", deckOn);
    btnTimeline.classList.toggle("is-active", !deckOn);
    btnDeck.setAttribute("aria-selected", deckOn ? "true" : "false");
    btnTimeline.setAttribute("aria-selected", deckOn ? "false" : "true");
  }
  function go(n) {
    idx = ((n % total) + total) % total;
    if (deckOn) { render(); }
  }
  function next() { go(idx + 1); }
  function prev() { go(idx - 1); }

  btnTimeline.addEventListener("click", function () { setMode(false); });
  btnDeck.addEventListener("click", function () { setMode(true); });
  prevBtn.addEventListener("click", prev);
  nextBtn.addEventListener("click", next);

  /* ---------- 鍵盤導覽（僅簡報模式 + Modal 關閉 + 焦點不在輸入框） ---------- */
  document.addEventListener("keydown", function (e) {
    if (!deckOn || modalOpen() || inField(document.activeElement)) { return; }
    if (e.key === "ArrowRight") { e.preventDefault(); next(); }
    else if (e.key === "ArrowLeft") { e.preventDefault(); prev(); }
    else if (e.key === "Escape") { e.preventDefault(); setMode(false); }
  });

  setMode(false);
})();
