/* ============================================================
   主頁互動邏輯（Modal、實機媒體預覽、Lightbox、課程主軸篩選）
   資料一律自 window.SE_SHOWCASE_DATA 讀取，不在此處重複定義。
   ============================================================ */
(function () {
  "use strict";

  var DATA = window.SE_SHOWCASE_DATA || {};
  var PROJECTS = DATA.PROJECTS || [];
  var TOTAL = PROJECTS.length;

  /* ==========================================================
     共用 Lightbox（Modal 與 deck-mode.js 共用）
     ========================================================== */
  var lightbox = document.getElementById("imgLightbox");
  var lightboxImg = document.getElementById("lightboxImg");
  var lightboxCap = document.getElementById("lightboxCap");
  var lightboxClose = document.getElementById("lightboxClose");

  function openLightbox(src, caption) {
    if (!lightbox || !lightboxImg) return;
    lightboxImg.src = src;
    lightboxImg.alt = caption || "";
    if (lightboxCap) lightboxCap.textContent = caption || "";
    lightbox.hidden = false;
  }

  function closeLightbox() {
    if (!lightbox || lightbox.hidden) return;
    lightbox.hidden = true;
    lightboxImg.src = "";
  }

  if (lightboxClose) lightboxClose.addEventListener("click", closeLightbox);
  if (lightbox) {
    lightbox.addEventListener("click", function (e) {
      if (e.target === lightbox) closeLightbox();
    });
  }
  window.SE_OPEN_LIGHTBOX = openLightbox;
  window.SE_LIGHTBOX_OPEN = function () { return !!(lightbox && !lightbox.hidden); };

  /* ==========================================================
     Modal 控制（含 URL Hash 同步、媒體預覽與講解提詞）
     ========================================================== */
  var modal = document.getElementById("projectModal");
  var modalDialog = document.getElementById("modalDialog");
  var elBadge = document.getElementById("modalBadge");
  var elTitle = document.getElementById("modalTitle");
  var elPosition = document.getElementById("modalPosition");
  var elCounter = document.getElementById("modalCounter");
  var elMediaSec = document.getElementById("modalMediaSec");
  var elMedia = document.getElementById("modalMedia");
  var elNotes = document.getElementById("modalNotes");
  var elNotesSummary = document.getElementById("modalNotesSummary");
  var elNotesBody = document.getElementById("modalNotesBody");
  var elHighlights = document.getElementById("modalHighlights");
  var elTech = document.getElementById("modalTech");
  var elMetrics = document.getElementById("modalMetrics");
  var elLinks = document.getElementById("modalLinks");
  var btnClose = document.getElementById("modalClose");
  var btnPrev = document.getElementById("modalPrev");
  var btnNext = document.getElementById("modalNext");

  var current = 0;
  var lastFocused = null;

  function byId(id) {
    for (var i = 0; i < PROJECTS.length; i++) {
      if (PROJECTS[i].id === id) return i;
    }
    return -1;
  }

  function hashId() {
    var h = (window.location.hash || "").replace(/^#/, "");
    return byId(h) >= 0 ? h : null;
  }

  function renderModalMedia(p) {
    if (!elMediaSec || !elMedia) return;
    elMedia.innerHTML = "";

    var shots = Array.isArray(p.screenshots) ? p.screenshots : [];
    var video = p.video || null;

    if (!shots.length && !video) {
      elMediaSec.hidden = true;
      return;
    }
    elMediaSec.hidden = false;

    if (video && video.src) {
      var vFrame = document.createElement("div");
      vFrame.className = "media-frame";
      var v = document.createElement("video");
      v.controls = true;
      v.preload = "metadata";
      v.src = video.src;
      var vCap = document.createElement("div");
      vCap.className = "media-caption";
      vCap.textContent = video.caption || "實作演示影片";
      vFrame.appendChild(v);
      vFrame.appendChild(vCap);
      elMedia.appendChild(vFrame);
      return;
    }

    var activeShot = 0;
    var frame = document.createElement("div");
    frame.className = "media-frame";
    var img = document.createElement("img");
    img.loading = "lazy";
    var cap = document.createElement("div");
    cap.className = "media-caption";
    var capText = document.createElement("span");
    var capZoom = document.createElement("span");
    capZoom.textContent = "點擊放大 🔍";
    cap.appendChild(capText);
    cap.appendChild(capZoom);
    frame.appendChild(img);
    frame.appendChild(cap);
    elMedia.appendChild(frame);

    var thumbs = null;
    var thumbBtns = [];
    if (shots.length > 1) {
      thumbs = document.createElement("div");
      thumbs.className = "media-thumbs";
      shots.forEach(function (s, idx) {
        var b = document.createElement("button");
        b.type = "button";
        b.className = "media-thumb";
        b.textContent = "畫面 " + (idx + 1);
        b.addEventListener("click", function () { showShot(idx); });
        thumbs.appendChild(b);
        thumbBtns.push(b);
      });
      elMedia.appendChild(thumbs);
    }

    function showShot(idx) {
      activeShot = idx;
      var s = shots[idx];
      img.src = s.src;
      img.alt = s.caption || p.title;
      capText.textContent = s.caption || "";
      thumbBtns.forEach(function (btn, j) {
        btn.classList.toggle("is-active", j === idx);
      });
    }

    img.addEventListener("click", function () {
      var s = shots[activeShot];
      if (s) openLightbox(s.src, s.caption || p.title);
    });

    showShot(0);
  }

  function renderModalNotes(p) {
    if (!elNotes || !elNotesBody) return;
    if (!p.notes) {
      elNotes.hidden = true;
      return;
    }
    elNotes.hidden = false;
    elNotes.open = false;
    if (elNotesSummary) {
      elNotesSummary.textContent = "📝 講解口白與複習關鍵字（建議 " + (p.notes.duration || "~45 秒") + "）";
    }
    elNotesBody.innerHTML = "";
    var pitchP = document.createElement("p");
    pitchP.textContent = p.notes.pitch || "";
    elNotesBody.appendChild(pitchP);

    if (Array.isArray(p.notes.keywords) && p.notes.keywords.length) {
      var kwWrap = document.createElement("div");
      kwWrap.className = "note-kws";
      p.notes.keywords.forEach(function (kw) {
        var span = document.createElement("span");
        span.className = "note-kw";
        span.textContent = kw;
        kwWrap.appendChild(span);
      });
      elNotesBody.appendChild(kwWrap);
    }
  }

  function render(index) {
    var p = PROJECTS[index];
    current = index;

    elBadge.textContent = p.badge + (p.pillarLabel ? " · " + p.pillarLabel : "");
    elTitle.textContent = p.title;
    elPosition.innerHTML = p.position;
    elCounter.textContent = (index + 1) + " / " + TOTAL;

    renderModalMedia(p);
    renderModalNotes(p);

    elHighlights.innerHTML = "";
    p.highlights.forEach(function (h) {
      var li = document.createElement("li");
      li.innerHTML = h;
      elHighlights.appendChild(li);
    });

    elTech.innerHTML = "";
    p.tech.forEach(function (t) {
      var span = document.createElement("span");
      span.className = "tag";
      span.textContent = t;
      elTech.appendChild(span);
    });

    elMetrics.innerHTML = "";
    p.metrics.forEach(function (m) {
      var box = document.createElement("div");
      box.className = "m-metric";
      var v = document.createElement("div");
      v.className = "v";
      v.textContent = m.v;
      var k = document.createElement("div");
      k.className = "k";
      k.textContent = m.k;
      box.appendChild(v);
      box.appendChild(k);
      elMetrics.appendChild(box);
    });

    elLinks.innerHTML = "";
    p.links.forEach(function (l) {
      var a = document.createElement("a");
      a.className = l.primary ? "btn primary sm" : "btn ghost sm";
      a.href = l.href;
      if (/^https?:\/\//i.test(l.href) || l.href.indexOf("./HW") === 0) {
        a.target = "_blank";
        a.rel = "noopener noreferrer";
      } else {
        a.addEventListener("click", function () {
          try {
            sessionStorage.setItem("se_deck_state", JSON.stringify({
              mode: (window.SE_DECK && window.SE_DECK.isOpen()) ? "deck" : "timeline",
              idx: index,
              cardId: "proj-" + p.id,
              returnHere: true
            }));
          } catch (err) { /* ignore */ }
        });
      }
      a.textContent = l.label;
      elLinks.appendChild(a);
    });
  }

  function showModal() {
    modal.hidden = false;
    document.body.classList.add("modal-open");
  }

  function hideModal() {
    if (modal.hidden) return;
    /* 關閉時停止任何播放中的影片 */
    var vid = modal.querySelector("video");
    if (vid && typeof vid.pause === "function") vid.pause();
    modal.hidden = true;
    document.body.classList.remove("modal-open");
    if (lastFocused && typeof lastFocused.focus === "function") lastFocused.focus();
    lastFocused = null;
  }

  function openModal(id, opts) {
    opts = opts || {};
    var idx = byId(id);
    if (idx < 0) return;
    if (!lastFocused) lastFocused = document.activeElement;
    render(idx);
    showModal();
    btnClose.focus();
    try {
      if (opts.pushHistory === false) {
        history.replaceState({ seModal: id }, "", "#" + id);
      } else {
        history.pushState({ seModal: id }, "", "#" + id);
      }
    } catch (e) {
      window.location.hash = id;
    }
  }

  function closeModal() {
    var state = null;
    try { state = window.history.state; } catch (e) { state = null; }
    hideModal();
    if (state && state.seModal) {
      try { window.history.back(); } catch (e) { /* ignore */ }
    }
  }

  function step(delta) {
    var n = PROJECTS.length;
    var next = (current + delta + n) % n;
    render(next);
    try {
      history.replaceState({ seModal: PROJECTS[next].id }, "", "#" + PROJECTS[next].id);
    } catch (e) { /* ignore */ }
  }

  document.addEventListener("click", function (e) {
    var t = e.target;
    var anchor = t.closest ? t.closest("a[href]") : null;
    if (!anchor) {
      var opener = t.closest ? t.closest("[data-open-modal]") : null;
      if (opener) {
        e.preventDefault();
        openModal(opener.getAttribute("data-open-modal"));
        return;
      }
    }
    if (!modal.hidden && e.target === modal) closeModal();
  });

  btnClose.addEventListener("click", closeModal);
  btnPrev.addEventListener("click", function () { step(-1); });
  btnNext.addEventListener("click", function () { step(1); });

  window.addEventListener("popstate", function (e) {
    var st = e.state;
    if (st && st.seModal && byId(st.seModal) >= 0) {
      render(byId(st.seModal));
      showModal();
    } else {
      hideModal();
    }
  });

  window.addEventListener("hashchange", function () {
    var id = hashId();
    if (id && modal.hidden) openModal(id, { pushHistory: false });
  });

  document.addEventListener("keydown", function (e) {
    /* Lightbox 最高優先 */
    if (lightbox && !lightbox.hidden) {
      if (e.key === "Escape") {
        e.preventDefault();
        closeLightbox();
      }
      return;
    }

    if (modal.hidden) return;

    if (e.key === "Escape") {
      e.preventDefault();
      closeModal();
      return;
    }
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      step(-1);
      return;
    }
    if (e.key === "ArrowRight") {
      e.preventDefault();
      step(1);
      return;
    }
    if (e.key === "Tab") {
      var focusables = modalDialog.querySelectorAll(
        'a[href], button:not([disabled]), summary, [tabindex]:not([tabindex="-1"])'
      );
      if (!focusables.length) return;
      var first = focusables[0];
      var last = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  });

  (function initFromHash() {
    var id = hashId();
    if (id) openModal(id);
  })();

  /* ==========================================================
     清單模式點擊同頁連結（如互動演示）時記錄返回錨點
     ========================================================== */
  document.addEventListener("click", function (e) {
    var a = e.target && e.target.closest ? e.target.closest("#projectGrid .card a[href]") : null;
    if (!a || a.target === "_blank") return;
    var card = a.closest(".card");
    if (!card || !card.id) return;
    try {
      sessionStorage.setItem("se_deck_state", JSON.stringify({
        mode: "timeline",
        cardId: card.id,
        returnHere: true
      }));
    } catch (err) { /* ignore */ }
  });
})();
