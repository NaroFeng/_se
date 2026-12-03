/* ============================================================
   hero-bg.js — 首頁 Hero 互動式節點連線背景
   獨立自給自足 IIFE 模組：不依賴外部 CDN，也不污染全域變數。
   視覺原則：低飽和、極淡，絕不搶走文字與按鈕的閱讀焦點。
   ============================================================ */
(function () {
  'use strict';

  var hero = document.querySelector('.hero');
  if (!hero) { return; }

  /* 色彩：青綠 / 鈷藍 / 靛紫（淺色背景專用、低飽和） */
  var PALETTE = ['13,148,136', '37,99,235', '124,58,237'];
  var NODE_DESKTOP = 38, NODE_MOBILE = 18;
  /* 節點透明度 0.50~0.78、半徑 2.4~4.2px、牽引 9px、受牽引 +1px */
  var ALPHA_MIN = 0.50, ALPHA_MAX = 0.78, NODE_R_MIN = 2.4, NODE_R_MAX = 4.2;
  var PULL_MAX = 9, DRIFT = 5, HOT_GROW = 1.0, EDGE_MARGIN = 24;
  /* 單向主流漂移速度（向右微偏上），各節點保留些微流速差異 */
  var DRIFT_VX_MIN = 0.22, DRIFT_VX_MAX = 0.42, DRIFT_VY_MIN = -0.14, DRIFT_VY_MAX = 0.04;
  /* 連線 135px/0.32/1.15px、滑鼠端 180px/0.58/1.5px、光暈 28px/0.14 */
  var LINK_DISTANCE = 135, LINK_ALPHA = 0.32, LINK_WIDTH = 1.15;
  var MOUSE_RADIUS = 180, MOUSE_LINK_ALPHA = 0.58, MOUSE_LINK_WIDTH = 1.5;
  var GLOW_RADIUS = 28, GLOW_ALPHA = 0.14, GLOW_COLOR = '13,148,136';

  var mqReduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  var mqSmall = window.matchMedia('(max-width: 640px)');
  var mqCoarse = window.matchMedia('(pointer: coarse)');
  var reduced = !!mqReduce.matches, small = !!mqSmall.matches, coarse = !!mqCoarse.matches;

  /* 畫布：插入為 .hero 第一個子節點，置於最底層 */
  var canvas = document.createElement('canvas');
  canvas.className = 'hero-bg-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  hero.insertBefore(canvas, hero.firstChild);
  var ctx = canvas.getContext ? canvas.getContext('2d') : null;
  if (!ctx) { return; }

  var nodes = [], width = 1, height = 1, ratio = 1;
  var pointer = { x: 0, y: 0, on: false }, glowA = 0;
  var rafId = 0, running = false;

  function buildNodes() {
    var total = (small || coarse) ? NODE_MOBILE : NODE_DESKTOP;
    nodes.length = 0;
    for (var i = 0; i < total; i++) {
      nodes.push({
        x: Math.random() * width, y: Math.random() * height,
        r: NODE_R_MIN + Math.random() * (NODE_R_MAX - NODE_R_MIN),
        c: PALETTE[i % PALETTE.length],
        a: ALPHA_MIN + Math.random() * (ALPHA_MAX - ALPHA_MIN),
        ph: Math.random() * Math.PI * 2, dx: 0, dy: 0, mx: 0, my: 0, hot: 0,
        vx: DRIFT_VX_MIN + Math.random() * (DRIFT_VX_MAX - DRIFT_VX_MIN),
        vy: DRIFT_VY_MIN + Math.random() * (DRIFT_VY_MAX - DRIFT_VY_MIN)
      });
    }
  }

  function resize() {
    width = Math.max(1, hero.clientWidth);
    height = Math.max(1, hero.clientHeight);
    ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    buildNodes();
    if (reduced) { draw(0); } else { start(); }
  }

  function draw(time) {
    var t = reduced ? 0 : (time || 0) / 1000;
    var i, j, a, b, n, dx, dy, d, nx, ny, al, r, aa;
    ctx.clearRect(0, 0, width, height);

    /* 滑鼠處柔和光暈（離開 .hero 後淡出消散） */
    glowA += (((pointer.on && !reduced) ? GLOW_ALPHA : 0) - glowA) * (reduced ? 1 : 0.18);
    if (glowA > 0) {
      var gr = ctx.createRadialGradient(pointer.x, pointer.y, 0, pointer.x, pointer.y, GLOW_RADIUS);
      gr.addColorStop(0, 'rgba(' + GLOW_COLOR + ',' + glowA.toFixed(3) + ')'); gr.addColorStop(1, 'rgba(' + GLOW_COLOR + ',0)');
      ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(pointer.x, pointer.y, GLOW_RADIUS, 0, Math.PI * 2); ctx.fill();
    }

    /* 節點單向漂移（邊界無縫循環）+ 微幅擺動 + 滑鼠牽引位移 */
    for (i = 0; i < nodes.length; i++) {
      n = nodes[i];
      if (!reduced) { n.x += n.vx; n.y += n.vy; }
      if (n.x > width + EDGE_MARGIN) { n.x = -EDGE_MARGIN; } else if (n.x < -EDGE_MARGIN) { n.x = width + EDGE_MARGIN; }
      if (n.y > height + EDGE_MARGIN) { n.y = -EDGE_MARGIN; } else if (n.y < -EDGE_MARGIN) { n.y = height + EDGE_MARGIN; }
      n.dx = Math.cos(t * 0.26 + n.ph) * DRIFT;
      n.dy = Math.sin(t * 0.21 + n.ph * 1.4) * DRIFT;
      n.mx = 0; n.my = 0; n.hot = 0;
      if (pointer.on && !reduced) {
        dx = pointer.x - (n.x + n.dx); dy = pointer.y - (n.y + n.dy);
        d = Math.sqrt(dx * dx + dy * dy);
        if (d < MOUSE_RADIUS) {
          n.hot = 1 - d / MOUSE_RADIUS; al = n.hot * PULL_MAX;
          n.mx = (dx / (d || 1)) * al; n.my = (dy / (d || 1)) * al;
        }
      }
    }

    /* 節點彼此之間的柔和連線（透明度上限 0.32、線寬 1.15） */
    for (i = 0; i < nodes.length; i++) {
      for (j = i + 1; j < nodes.length; j++) {
        a = nodes[i]; b = nodes[j];
        dx = (a.x + a.dx + a.mx) - (b.x + b.dx + b.mx); dy = (a.y + a.dy + a.my) - (b.y + b.dy + b.my);
        d = Math.sqrt(dx * dx + dy * dy);
        if (d < LINK_DISTANCE) {
          al = (1 - d / LINK_DISTANCE) * LINK_ALPHA;
          ctx.strokeStyle = 'rgba(' + a.c + ',' + al.toFixed(3) + ')';
          ctx.lineWidth = LINK_WIDTH; ctx.beginPath();
          ctx.moveTo(a.x + a.dx + a.mx, a.y + a.dy + a.my); ctx.lineTo(b.x + b.dx + b.mx, b.y + b.dy + b.my);
          ctx.stroke();
        }
      }
    }

    /* 滑鼠附近的加強連線（透明度上限 0.58、線寬 1.5） */
    if (pointer.on && !reduced) {
      for (i = 0; i < nodes.length; i++) {
        n = nodes[i]; nx = n.x + n.dx + n.mx; ny = n.y + n.dy + n.my;
        dx = pointer.x - nx; dy = pointer.y - ny; d = Math.sqrt(dx * dx + dy * dy);
        if (d < MOUSE_RADIUS) {
          al = (1 - d / MOUSE_RADIUS) * MOUSE_LINK_ALPHA;
          ctx.strokeStyle = 'rgba(' + n.c + ',' + al.toFixed(3) + ')';
          ctx.lineWidth = MOUSE_LINK_WIDTH; ctx.beginPath();
          ctx.moveTo(nx, ny); ctx.lineTo(pointer.x, pointer.y); ctx.stroke();
        }
      }
    }

    /* 節點本體：受滑鼠牽引者半徑 +1px 且更亮 */
    for (i = 0; i < nodes.length; i++) {
      n = nodes[i]; nx = n.x + n.dx + n.mx; ny = n.y + n.dy + n.my;
      r = n.r + n.hot * HOT_GROW; aa = Math.min(1, n.a + n.hot * 0.22);
      ctx.beginPath(); ctx.arc(nx, ny, r, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(' + n.c + ',' + aa.toFixed(3) + ')';
      ctx.fill();
    }
  }

  function loop(time) {
    rafId = 0;
    if (!running) { return; }
    draw(time);
    rafId = window.requestAnimationFrame(loop);
  }
  function start() {
    if (reduced || rafId) { return; }
    running = true; rafId = window.requestAnimationFrame(loop);
  }
  function stop() {
    running = false;
    if (rafId) { window.cancelAnimationFrame(rafId); rafId = 0; }
  }
  function onMove(ev) {
    var rect = hero.getBoundingClientRect();
    pointer.x = ev.clientX - rect.left; pointer.y = ev.clientY - rect.top;
    pointer.on = true;
  }
  function onLeave() { pointer.on = false; }
  function bindMedia(mq, handler) {
    if (mq.addEventListener) { mq.addEventListener('change', handler); }
    else if (mq.addListener) { mq.addListener(handler); }
  }
  function rebuild() { buildNodes(); if (reduced) { draw(0); } }

  hero.addEventListener('pointermove', onMove, { passive: true });
  hero.addEventListener('pointerleave', onLeave, { passive: true });
  hero.addEventListener('pointercancel', onLeave, { passive: true });
  window.addEventListener('resize', resize, { passive: true });

  if (window.ResizeObserver) {
    new window.ResizeObserver(function () { resize(); }).observe(hero);
  }

  /* 離開可視區就暫停動畫迴圈，回到可視區再恢復 */
  if (window.IntersectionObserver) {
    new window.IntersectionObserver(function (entries) {
      for (var i = 0; i < entries.length; i++) {
        if (entries[i].isIntersecting) { if (reduced) { draw(0); } else { start(); } }
        else { stop(); }
      }
    }, { threshold: 0 }).observe(hero);
  }

  bindMedia(mqSmall, function (ev) { small = ev.matches; rebuild(); });
  bindMedia(mqCoarse, function (ev) { coarse = ev.matches; rebuild(); });
  bindMedia(mqReduce, function (ev) {
    reduced = ev.matches;
    if (reduced) { draw(0); } else { start(); }
  });

  resize();
})();
