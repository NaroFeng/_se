/* ============================================================
   主頁互動邏輯（Modal、鍵盤導覽、Track 切換、Category 篩選）
   資料一律自 window.SE_SHOWCASE_DATA 讀取，不在此處重複定義。
   ============================================================ */
(function () {
  "use strict";

  var DATA = window.SE_SHOWCASE_DATA || {};
  var PROJECTS = DATA.PROJECTS || [];
  var TRACKS = DATA.TRACKS || {};

  var TOTAL = PROJECTS.length;

  /* ==========================================================
     Modal 控制（含 URL Hash 同步）
     ========================================================== */
  var modal = document.getElementById("projectModal");
  var modalDialog = document.getElementById("modalDialog");
  var elBadge = document.getElementById("modalBadge");
  var elTitle = document.getElementById("modalTitle");
  var elPosition = document.getElementById("modalPosition");
  var elCounter = document.getElementById("modalCounter");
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

  /** 目前的 URL hash 是否對應到某個專案 */
  function hashId() {
    var h = (window.location.hash || "").replace(/^#/, "");
    return byId(h) >= 0 ? h : null;
  }

  function render(index) {
    var p = PROJECTS[index];
    current = index;

    elBadge.textContent = p.badge;
    elTitle.textContent = p.title;
    elPosition.innerHTML = p.position;
    elCounter.textContent = (index + 1) + " / " + TOTAL;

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
      a.target = "_blank";
      a.rel = "noopener noreferrer";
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
    modal.hidden = true;
    document.body.classList.remove("modal-open");
    if (lastFocused && typeof lastFocused.focus === "function") lastFocused.focus();
  }

  /**
   * 開啟 Modal。
   * opts.pushHistory !== false → push 一筆 history，
   *   讓瀏覽器「上一頁」是「關閉 Modal」而不是「離開網站」。
   */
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

  /** 關閉 Modal：若這筆 history 是本頁 push 的，就 back 回去讓網址同步復原 */
  function closeModal() {
    var state = null;
    try { state = window.history.state; } catch (e) { state = null; }
    hideModal();
    if (state && state.seModal) {
      try { window.history.back(); } catch (e) { /* ignore */ }
    }
  }

  /**
   * 鍵盤切換：嚴格 1 → 2 → 3 → … → N → 1 的循序循環，
   * 絕不跳號（delta 只允許 ±1）。
   */
  function step(delta) {
    var n = PROJECTS.length;
    var next = (current + delta + n) % n;   // delta = +1 / -1 時保證逐一前進
    render(next);
    try {
      history.replaceState({ seModal: PROJECTS[next].id }, "", "#" + PROJECTS[next].id);
    } catch (e) { /* ignore */ }
  }

  /* 點擊卡片或「快速摘要」按鈕 → 開啟 Modal
     卡片內的錨點連結優先，不應被卡片本身攔截開啟 Modal */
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
    /* 點背景遮罩 → 關閉（點到對話框本體時不關） */
    if (!modal.hidden && e.target === modal) closeModal();
  });

  btnClose.addEventListener("click", closeModal);
  btnPrev.addEventListener("click", function () { step(-1); });
  btnNext.addEventListener("click", function () { step(1); });

  /* 瀏覽器 Back / Forward → 依 history.state 決定顯示或關閉 */
  window.addEventListener("popstate", function (e) {
    var st = e.state;
    if (st && st.seModal && byId(st.seModal) >= 0) {
      render(byId(st.seModal));
      showModal();
    } else {
      hideModal();
    }
  });

  /* 手動改網址 hash（例如貼上 #hw3）→ 開啟對應 Modal */
  window.addEventListener("hashchange", function () {
    var id = hashId();
    if (id && modal.hidden) openModal(id, { pushHistory: false });
  });

  /* 全域鍵盤：Esc 關閉、← / → 切換 */
  document.addEventListener("keydown", function (e) {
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
      /* 焦點圈在 Modal 內 */
      var focusables = modalDialog.querySelectorAll(
        'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'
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

  /* 起始網址若帶 #pos / #hw2 之類的 hash → 直接開啟對應 Modal */
  (function initFromHash() {
    var id = hashId();
    if (id) openModal(id);
  })();

  /* ==========================================================
     焦點專案：雙軌架構切換器
     ========================================================== */
  var btnLocal = document.getElementById("trackLocal");
  var btnCloud = document.getElementById("trackCloud");

  function setTrack(key) {
    var t = TRACKS[key];
    btnLocal.setAttribute("aria-pressed", key === "local" ? "true" : "false");
    btnCloud.setAttribute("aria-pressed", key === "cloud" ? "true" : "false");
    document.getElementById("trackEnvLabel").innerHTML = t.label;
    document.getElementById("trackDb").innerHTML = t.db;
    document.getElementById("trackImages").innerHTML = t.images;
    document.getElementById("trackAuth").innerHTML = t.auth;
  }
  btnLocal.addEventListener("click", function () { setTrack("local"); });
  btnCloud.addEventListener("click", function () { setTrack("cloud"); });
  setTrack("local");

  /* ==========================================================
     分類篩選
     ========================================================== */
  var chips = Array.prototype.slice.call(document.querySelectorAll(".chip"));
  var cards = Array.prototype.slice.call(document.querySelectorAll("#projectGrid .card"));
  var countEl = document.getElementById("filterCount");

  function applyFilter(filter) {
    var shown = 0;
    cards.forEach(function (card) {
      var match = (filter === "all") || (card.getAttribute("data-category") === filter);
      card.classList.toggle("is-hidden", !match);
      if (match) shown++;
    });
    chips.forEach(function (c) {
      c.setAttribute("aria-pressed", c.getAttribute("data-filter") === filter ? "true" : "false");
    });
    countEl.textContent = "顯示 " + shown + " / " + cards.length + " 個專案";
  }

  chips.forEach(function (chip) {
    chip.addEventListener("click", function () {
      applyFilter(chip.getAttribute("data-filter"));
    });
  });
})();