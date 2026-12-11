/* ============================================================
   deck-mode.js — #projects「簡報逐頁模式（預設）↔ 清單時間軸」
   支援：10 個專案逐頁切換、實機截圖輪播與放大、HW9 影片內嵌、
   可開關講解／複習提詞（快捷鍵 N）、全域 D 鍵捲至簡報、
   以及點擊進入互動演示後返回原頁碼與位置（不跳回頁首）。
   ============================================================ */
(function () {
  "use strict";

  var STORAGE_KEY = "se_deck_state";
  var data = window.SE_SHOWCASE_DATA;
  var PROJECTS = data && Array.isArray(data.PROJECTS) ? data.PROJECTS : null;
  if (!PROJECTS || !PROJECTS.length) { return; }
  var host = document.getElementById("projects");
  var layout = document.querySelector(".projects-layout");
  if (!host || !layout) { return; }

  var SLIDES = PROJECTS.slice();
  var total = SLIDES.length;
  var idx = 0;
  var deckOn = true;
  var notesOn = false;
  var raf = window.requestAnimationFrame || function (fn) { window.setTimeout(fn, 16); };

  function loadState() {
    try {
      var raw = sessionStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) { return null; }
  }

  function saveState(extra) {
    try {
      var payload = {
        mode: deckOn ? "deck" : "timeline",
        idx: idx,
        notes: notesOn,
        returnHere: false
      };
      if (extra) {
        for (var k in extra) if (extra.hasOwnProperty(k)) payload[k] = extra[k];
      }
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch (e) { /* ignore */ }
  }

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
    if (!m || m.hidden) { return false; }
    var cs = window.getComputedStyle ? window.getComputedStyle(m) : null;
    return !(cs && (cs.display === "none" || cs.visibility === "hidden"));
  }
  function lightboxOpen() {
    return !!(window.SE_LIGHTBOX_OPEN && window.SE_LIGHTBOX_OPEN());
  }
  function inField(node) {
    if (!node) { return false; }
    var tag = (node.tagName || "").toLowerCase();
    if (tag === "input" || tag === "textarea" || tag === "select") { return true; }
    return !!node.isContentEditable;
  }

  /* ---------- .dm-bar 切換工具列（簡報模式為首要） ---------- */
  var bar = el("div", "dm-bar");
  bar.id = "deckBar";
  var seg = el("div", "dm-seg");
  seg.setAttribute("role", "tablist");
  seg.setAttribute("aria-label", "專案檢視模式");
  var btnDeck = el("button", "dm-seg-btn is-active", "🎬 簡報逐頁模式");
  var btnTimeline = el("button", "dm-seg-btn", "清單時間軸");
  btnDeck.type = "button";
  btnTimeline.type = "button";
  btnDeck.setAttribute("role", "tab");
  btnTimeline.setAttribute("role", "tab");
  btnDeck.setAttribute("aria-selected", "true");
  btnTimeline.setAttribute("aria-selected", "false");
  seg.appendChild(btnDeck);
  seg.appendChild(btnTimeline);
  bar.appendChild(seg);

  var barRight = el("div", "dm-bar-right");
  var btnNotes = el("button", "dm-notes-btn", "📝 講解／複習提示 (N)");
  btnNotes.type = "button";
  btnNotes.setAttribute("aria-pressed", "false");
  var hintEl = el("div", "dm-hint", "← / → 換頁 · N 提詞 · Esc 切清單");
  barRight.appendChild(btnNotes);
  barRight.appendChild(hintEl);
  bar.appendChild(barRight);

  /* ---------- .dm-stage 簡報舞台 ---------- */
  var stage = el("section", "dm-stage");
  stage.id = "dmStage";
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
  caps.setAttribute("aria-label", "簡報頁碼");
  var capBtns = [];
  for (var i = 0; i < total; i++) {
    (function (n) {
      var label = pad(n + 1);
      var b = el("button", "dm-cap", label);
      b.type = "button";
      b.setAttribute("role", "tab");
      b.title = SLIDES[n].title || label;
      b.addEventListener("click", function () { go(n); });
      caps.appendChild(b);
      capBtns.push(b);
    })(i);
  }
  top.appendChild(count);
  top.appendChild(caps);

  var body = el("div", "dm-body");
  var colMain = el("div", "dm-col-main");
  var metaRow = el("div", "dm-meta-row");
  var badge = el("span", "dm-badge");
  var pillarPill = el("span", "dm-pillar-pill");
  var modePill = el("span", "dm-mode-pill");
  metaRow.appendChild(badge);
  metaRow.appendChild(pillarPill);
  metaRow.appendChild(modePill);

  var title = el("h3", "dm-title");
  var conceptEl = el("p", "dm-concept");
  var position = el("p", "dm-position");
  var ul = el("ul", "dm-highlights");

  var notesBox = el("div", "dm-notes");
  notesBox.hidden = true;

  colMain.appendChild(metaRow);
  colMain.appendChild(title);
  colMain.appendChild(conceptEl);
  colMain.appendChild(position);
  colMain.appendChild(ul);
  colMain.appendChild(notesBox);

  var colSide = el("aside", "dm-col-side");
  var mediaWrap = el("div", "dm-media");
  var metrics = el("div", "dm-metrics");
  var tech = el("div", "dm-tech");
  colSide.appendChild(mediaWrap);
  colSide.appendChild(metrics);
  colSide.appendChild(tech);

  body.appendChild(colMain);
  body.appendChild(colSide);

  var foot = el("footer", "dm-foot");
  var links = el("div", "dm-links");
  var nav = el("div", "dm-nav");
  var prevBtn = el("button", "dm-nav-btn ghost", "← 上一頁");
  var nextBtn = el("button", "dm-nav-btn", "下一頁 →");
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

  layout.parentNode.insertBefore(bar, layout);
  layout.parentNode.insertBefore(stage, layout);

  /* ---------- 媒體區渲染（截圖輪播或 HW9 影片） ---------- */
  function renderMedia(p) {
    mediaWrap.innerHTML = "";
    var shots = Array.isArray(p.screenshots) ? p.screenshots : [];
    var video = p.video || null;

    if (!shots.length && !video) {
      mediaWrap.hidden = true;
      return;
    }
    mediaWrap.hidden = false;

    if (video && video.src) {
      var vFrame = el("div", "dm-media-frame");
      var v = document.createElement("video");
      v.controls = true;
      v.preload = "metadata";
      v.src = video.src;
      var vCap = el("div", "dm-media-cap");
      vCap.textContent = video.caption || "實作演示影片";
      vFrame.appendChild(v);
      vFrame.appendChild(vCap);
      mediaWrap.appendChild(vFrame);
      return;
    }

    var activeShot = 0;
    var frame = el("div", "dm-media-frame");
    var img = document.createElement("img");
    img.loading = "lazy";
    var cap = el("div", "dm-media-cap");
    var capText = document.createElement("span");
    var capHint = document.createElement("span");
    capHint.textContent = "點圖放大 🔍";
    cap.appendChild(capText);
    cap.appendChild(capHint);
    frame.appendChild(img);
    frame.appendChild(cap);
    mediaWrap.appendChild(frame);

    var thumbBtns = [];
    if (shots.length > 1) {
      var thumbs = el("div", "dm-media-thumbs");
      shots.forEach(function (s, j) {
        var b = el("button", "dm-media-thumb", "畫面 " + (j + 1));
        b.type = "button";
        b.addEventListener("click", function () { setShot(j); });
        thumbs.appendChild(b);
        thumbBtns.push(b);
      });
      mediaWrap.appendChild(thumbs);
    }

    function setShot(j) {
      activeShot = j;
      var s = shots[j];
      img.src = s.src;
      img.alt = s.caption || p.title || "";
      capText.textContent = s.caption || "";
      thumbBtns.forEach(function (btn, k) {
        btn.classList.toggle("is-active", k === j);
      });
    }

    img.addEventListener("click", function () {
      var s = shots[activeShot];
      if (s && window.SE_OPEN_LIGHTBOX) {
        window.SE_OPEN_LIGHTBOX(s.src, s.caption || p.title || "");
      }
    });

    setShot(0);
  }

  /* ---------- 講解／複習提示渲染 ---------- */
  function renderNotes(p) {
    notesBox.innerHTML = "";
    if (!notesOn || !p.notes) {
      notesBox.hidden = true;
      return;
    }
    notesBox.hidden = false;
    var head = el("div", "dm-notes-head");
    head.appendChild(el("span", "", "📝 講解提詞與複習重點"));
    head.appendChild(el("span", "", "建議節奏：" + (p.notes.duration || "~45 秒")));
    notesBox.appendChild(head);
    notesBox.appendChild(el("p", "dm-notes-pitch", p.notes.pitch || ""));

    if (Array.isArray(p.notes.keywords) && p.notes.keywords.length) {
      var kws = el("div", "dm-notes-kws");
      p.notes.keywords.forEach(function (kw) {
        kws.appendChild(el("span", "dm-notes-kw", kw));
      });
      notesBox.appendChild(kws);
    }
  }

  /* ---------- 渲染單頁 ---------- */
  function render() {
    var oldVid = stage.querySelector("video");
    if (oldVid && typeof oldVid.pause === "function") oldVid.pause();

    var p = SLIDES[idx] || {};
    badge.textContent = p.badge || "";
    pillarPill.textContent = p.pillarLabel || "";
    pillarPill.hidden = !p.pillarLabel;
    modePill.textContent = p.modeTag || "";
    modePill.hidden = !p.modeTag;

    title.textContent = p.title || "";
    conceptEl.textContent = p.concept ? "◎ " + p.concept : "";
    conceptEl.hidden = !p.concept;
    position.innerHTML = p.position || "";

    ul.innerHTML = "";
    (p.highlights || []).forEach(function (h) {
      var li = document.createElement("li");
      li.innerHTML = h;
      ul.appendChild(li);
    });

    renderMedia(p);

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
      var openNewTab = isExternal(l.href) || (l.href && l.href.indexOf("./HW") === 0);
      if (openNewTab) {
        a.target = "_blank";
        a.rel = "noopener noreferrer";
      } else {
        /* 同分頁點進互動演示頁前，先記住目前頁碼與簡報位置，返回時無縫回到原畫面 */
        a.addEventListener("click", function () {
          saveState({ returnHere: true });
        });
      }
      links.appendChild(a);
    });

    renderNotes(p);

    countCur.textContent = pad(idx + 1);
    progFill.style.width = (((idx + 1) / total) * 100).toFixed(2) + "%";
    prog.setAttribute("aria-valuenow", String(idx + 1));
    for (var n = 0; n < capBtns.length; n++) {
      var on = n === idx;
      capBtns[n].classList.toggle("is-active", on);
      capBtns[n].setAttribute("aria-selected", on ? "true" : "false");
    }
  }

  /* ---------- 捲動定位（避開上方固定導覽列 66px） ---------- */
  function scrollToDeck(instant) {
    var topY = bar.getBoundingClientRect().top + window.pageYOffset - 78;
    if (topY < 0) topY = 0;
    try {
      window.scrollTo({ top: topY, behavior: instant ? "auto" : "smooth" });
    } catch (e) {
      window.scrollTo(0, topY);
    }
  }

  /* ---------- 模式切換 / 換頁 / 提詞開關 ---------- */
  function setMode(deck, skipSave) {
    deckOn = !!deck;
    if (!deckOn) {
      var vid = stage.querySelector("video");
      if (vid && typeof vid.pause === "function") vid.pause();
    }
    layout.classList.toggle("dm-hidden", deckOn);
    stage.hidden = !deckOn;
    btnNotes.hidden = !deckOn;
    hintEl.textContent = deckOn ? "← / → 換頁 · N 提詞 · Esc 切清單" : "按 D 回到簡報模式";
    stage.classList.remove("dm-on");
    if (deckOn) {
      render();
      raf(function () { stage.classList.add("dm-on"); });
    }
    btnDeck.classList.toggle("is-active", deckOn);
    btnTimeline.classList.toggle("is-active", !deckOn);
    btnDeck.setAttribute("aria-selected", deckOn ? "true" : "false");
    btnTimeline.setAttribute("aria-selected", !deckOn ? "true" : "false");
    if (!skipSave) saveState();
  }

  function toggleNotes() {
    notesOn = !notesOn;
    btnNotes.setAttribute("aria-pressed", notesOn ? "true" : "false");
    if (deckOn) renderNotes(SLIDES[idx] || {});
    saveState();
  }

  function go(n) {
    idx = ((n % total) + total) % total;
    if (deckOn) { render(); }
    saveState();
  }
  function next() { go(idx + 1); }
  function prev() { go(idx - 1); }

  function openAndScroll(startIndex) {
    if (typeof startIndex === "number" && startIndex >= 0 && startIndex < total) {
      idx = startIndex;
    }
    setMode(true);
    scrollToDeck(false);
  }

  btnDeck.addEventListener("click", function () { setMode(true); });
  btnTimeline.addEventListener("click", function () { setMode(false); });
  btnNotes.addEventListener("click", toggleNotes);
  prevBtn.addEventListener("click", prev);
  nextBtn.addEventListener("click", next);

  var heroDeckBtn = document.getElementById("heroDeckBtn");
  if (heroDeckBtn) heroDeckBtn.addEventListener("click", function () { openAndScroll(idx); });

  /* ---------- 鍵盤導覽 ---------- */
  document.addEventListener("keydown", function (e) {
    if (lightboxOpen() || modalOpen() || inField(document.activeElement)) { return; }
    if (e.metaKey || e.ctrlKey || e.altKey) { return; }

    var k = (e.key || "").toLowerCase();
    if (!deckOn) {
      if (k === "d") {
        e.preventDefault();
        openAndScroll(idx);
      }
      return;
    }

    if (e.key === "ArrowRight") { e.preventDefault(); next(); }
    else if (e.key === "ArrowLeft") { e.preventDefault(); prev(); }
    else if (k === "n") { e.preventDefault(); toggleNotes(); }
    else if (k === "d") { e.preventDefault(); scrollToDeck(false); }
    else if (e.key === "Escape") { e.preventDefault(); setMode(false); }
  });

  window.SE_DECK = {
    open: openAndScroll,
    close: function () { setMode(false); },
    isOpen: function () { return deckOn; }
  };

  /* ---------- 初始化：預設簡報模式；若從演示頁返回則精準定位原頁碼不跳頁首 ---------- */
  var saved = loadState();
  if (saved && typeof saved.idx === "number" && saved.idx >= 0 && saved.idx < total) {
    idx = saved.idx;
  }
  if (saved && typeof saved.notes === "boolean") {
    notesOn = saved.notes;
    btnNotes.setAttribute("aria-pressed", notesOn ? "true" : "false");
  }
  var initialDeck = (saved && saved.mode === "timeline") ? false : true;
  setMode(initialDeck, true);

  var wantsReturn = !!(saved && saved.returnHere) || (window.location.hash === "#deckBar");
  if (wantsReturn) {
    saveState({ returnHere: false });
    if (window.location.hash === "#deckBar") {
      try { history.replaceState(null, "", window.location.pathname + window.location.search); } catch (e) { /* ignore */ }
    }
    raf(function () {
      raf(function () {
        if (!initialDeck && saved && saved.cardId) {
          var card = document.getElementById(saved.cardId);
          if (card) {
            var y = card.getBoundingClientRect().top + window.pageYOffset - 88;
            window.scrollTo(0, Math.max(0, y));
            return;
          }
        }
        scrollToDeck(true);
      });
    });
  }

  /* 瀏覽器 Back 鍵若命中 BFCache，亦確保停留在簡報舞台而非頁首 */
  window.addEventListener("pageshow", function (e) {
    if (!e.persisted) return;
    var st = loadState();
    if (st && st.returnHere) {
      saveState({ returnHere: false });
      if (deckOn) scrollToDeck(true);
    }
  });
})();
