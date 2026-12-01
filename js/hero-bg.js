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
  var LINK_DISTANCE = 148, MOUSE_RADIUS = 130;
  var ALPHA_MIN = 0.22, ALPHA_MAX = 0.38, LINK_ALPHA = 0.16;
  var PULL_MAX = 3.2, DRIFT = 5;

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
  var pointer = { x: 0, y: 0, on: false };
  var rafId = 0, running = false;

  function buildNodes() {
    var total = (small || coarse) ? NODE_MOBILE : NODE_DESKTOP;
    nodes.length = 0;
    for (var i = 0; i < total; i++) {
      nodes.push({
        x: Math.random() * width, y: Math.random() * height,
        r: 1.4 + Math.random() * 2, c: PALETTE[i % PALETTE.length],
        a: ALPHA_MIN + Math.random() * (ALPHA_MAX - ALPHA_MIN),
        ph: Math.random() * Math.PI * 2, dx: 0, dy: 0, mx: 0, my: 0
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
    var i, j, a, b, n, dx, dy, d, nx, ny, al;
    ctx.clearRect(0, 0, width, height);

    /* 節點微幅漂移 + 滑鼠極輕微位移 */
    for (i = 0; i < nodes.length; i++) {
      n = nodes[i];
      n.dx = Math.cos(t * 0.26 + n.ph) * DRIFT;
      n.dy = Math.sin(t * 0.21 + n.ph * 1.4) * DRIFT;
      n.mx = 0; n.my = 0;
      if (pointer.on && !reduced) {
        dx = pointer.x - (n.x + n.dx); dy = pointer.y - (n.y + n.dy);
        d = Math.sqrt(dx * dx + dy * dy);
        if (d < MOUSE_RADIUS) {
          al = (1 - d / MOUSE_RADIUS) * PULL_MAX;
          n.mx = (dx / (d || 1)) * al; n.my = (dy / (d || 1)) * al;
        }
      }
    }

    /* 節點彼此之間的柔和連線（透明度上限 0.16） */
    for (i = 0; i < nodes.length; i++) {
      for (j = i + 1; j < nodes.length; j++) {
        a = nodes[i]; b = nodes[j];
        dx = (a.x + a.dx + a.mx) - (b.x + b.dx + b.mx);
        dy = (a.y + a.dy + a.my) - (b.y + b.dy + b.my);
        d = Math.sqrt(dx * dx + dy * dy);
        if (d < LINK_DISTANCE) {
          al = (1 - d / LINK_DISTANCE) * LINK_ALPHA;
          ctx.strokeStyle = 'rgba(' + a.c + ',' + al.toFixed(3) + ')';
          ctx.lineWidth = 1; ctx.beginPath();
          ctx.moveTo(a.x + a.dx + a.mx, a.y + a.dy + a.my);
          ctx.lineTo(b.x + b.dx + b.mx, b.y + b.dy + b.my);
          ctx.stroke();
        }
      }
    }

    /* 滑鼠附近的柔和連線 */
    if (pointer.on && !reduced) {
      for (i = 0; i < nodes.length; i++) {
        n = nodes[i]; nx = n.x + n.dx + n.mx; ny = n.y + n.dy + n.my;
        dx = pointer.x - nx; dy = pointer.y - ny; d = Math.sqrt(dx * dx + dy * dy);
        if (d < MOUSE_RADIUS) {
          al = (1 - d / MOUSE_RADIUS) * LINK_ALPHA;
          ctx.strokeStyle = 'rgba(' + n.c + ',' + al.toFixed(3) + ')';
          ctx.lineWidth = 1; ctx.beginPath();
          ctx.moveTo(nx, ny); ctx.lineTo(pointer.x, pointer.y); ctx.stroke();
        }
      }
    }

    /* 節點本體 */
    for (i = 0; i < nodes.length; i++) {
      n = nodes[i]; nx = n.x + n.dx + n.mx; ny = n.y + n.dy + n.my;
      ctx.beginPath(); ctx.arc(nx, ny, n.r, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(' + n.c + ',' + n.a.toFixed(3) + ')';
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
