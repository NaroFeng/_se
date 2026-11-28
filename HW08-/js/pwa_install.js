/**
 * js/pwa_install.js — 非 PWA 模式的浮動安裝引導（純離線、零外部相依）
 *
 * 行為：
 *   - 已是 standalone PWA → 完全不渲染任何東西
 *   - 非 PWA → 右下角低調浮動按鈕；點開顯示離線 SVG QR Code 與安裝說明
 *   - 以 ?install=1 進來（手機掃碼）→ 自動滑出底部安裝確認卡
 *   - Android 捕獲 beforeinstallprompt → 提供一鍵系統安裝
 *   - iOS Safari → 顯示「分享 → 加入主畫面」兩步引導
 *
 * QR Code 由 ./qrcode.js 在本地產生，全程不發出任何外部請求。
 */

import { renderQrSvg } from "./qrcode.js";

const INSTALL_PARAM = "install=1";
const DISMISS_KEY = "llm_pwa_install_dismissed";

function h(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text !== undefined && text !== null) el.textContent = String(text);
  return el;
}

export function isStandalone() {
  try {
    return (
      window.matchMedia("(display-mode: standalone)").matches ||
      window.matchMedia("(display-mode: fullscreen)").matches ||
      window.navigator.standalone === true
    );
  } catch (err) {
    return false;
  }
}

export function isIos() {
  const ua = navigator.userAgent || "";
  const iosDevice = /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  return iosDevice && !/Android/i.test(ua);
}

export function isMobile() {
  return isIos() || /Android|Mobile/i.test(navigator.userAgent || "");
}

/** 安裝用網址：current origin + pathname + ?install=1 */
export function buildInstallUrl() {
  return `${window.location.origin}${window.location.pathname}?${INSTALL_PARAM}`;
}

function sessionDismissed() {
  try {
    return window.sessionStorage.getItem(DISMISS_KEY) === "1";
  } catch (err) {
    return false;
  }
}

function markDismissed() {
  try {
    window.sessionStorage.setItem(DISMISS_KEY, "1");
  } catch (err) {
    /* 無痕模式：忽略 */
  }
}

/**
 * 初始化浮動安裝引導。
 * @returns {{open:Function, close:Function}|null} 已安裝為 PWA 時回傳 null
 */
export function initPwaInstaller() {
  // 已經是安裝好的 PWA → 完全不渲染
  if (isStandalone()) return null;

  let deferredPrompt = null;
  let sheetMode = false;

  /* ---------- DOM ---------- */

  const fab = h("button", "pwa-fab");
  fab.type = "button";
  fab.setAttribute("aria-label", "安裝到手機主畫面");
  fab.innerHTML =
    '<span class="pwa-fab-icon" aria-hidden="true">▣</span><span class="pwa-fab-text">手機安裝</span>';

  const modal = h("div", "pwa-modal");
  modal.hidden = true;
  modal.setAttribute("role", "dialog");
  modal.setAttribute("aria-modal", "true");
  modal.setAttribute("aria-label", "安裝到手機主畫面");

  const backdrop = h("div", "pwa-modal-backdrop");
  backdrop.dataset.close = "1";

  const panel = h("div", "pwa-modal-panel");

  const closeBtn = h("button", "pwa-modal-close", "✕");
  closeBtn.type = "button";
  closeBtn.setAttribute("aria-label", "關閉");
  closeBtn.dataset.close = "1";

  const body = h("div", "pwa-modal-body");
  panel.append(closeBtn, body);
  modal.append(backdrop, panel);
  document.body.append(fab, modal);

  /* ---------- 內容建構 ---------- */

  function installButton(label) {
    const btn = h("button", "pwa-install-btn", label);
    btn.type = "button";
    btn.addEventListener("click", async () => {
      if (!deferredPrompt) return;
      deferredPrompt.prompt();
      try {
        await deferredPrompt.userChoice;
      } catch (err) {
        /* 使用者取消 */
      }
      deferredPrompt = null;
      close();
    });
    return btn;
  }

  function buildDesktop() {
    body.innerHTML = "";
    body.append(h("h3", "pwa-title", "把這本書帶到手機"));
    body.append(
      h("p", "pwa-desc", "用手機掃碼開啟，即可確認加入主畫面離線閱讀。安裝後即使沒有網路也能讀完整本書。")
    );

    const qrBox = h("div", "pwa-qr");
    qrBox.append(renderQrSvg(buildInstallUrl(), { size: 208, margin: 3 }));
    body.append(qrBox);

    const urlBox = h("code", "pwa-url", buildInstallUrl());
    body.append(urlBox);

    if (deferredPrompt) {
      body.append(installButton("直接安裝到本機"));
    }
    body.append(buildGuide());
  }

  function buildGuide() {
    const details = h("details", "pwa-details");
    details.append(h("summary", null, "手機上怎麼安裝？"));
    const list = h("ol", "pwa-steps");
    if (isIos()) {
      list.append(h("li", null, "點擊瀏覽器底部的「分享」圖示"));
      list.append(h("li", null, "選擇「加入主畫面」"));
    } else {
      list.append(h("li", null, "點擊瀏覽器右上角選單 ⋮"));
      list.append(h("li", null, "選擇「安裝應用程式」或「加入主畫面」"));
    }
    details.append(list);
    return details;
  }

  function buildSheet() {
    body.innerHTML = "";
    body.append(h("h3", "pwa-title", "加入主畫面，離線也能讀"));
    body.append(h("p", "pwa-desc", "確認後這本書會以 PWA 形式裝到你的手機主畫面，離線也能開啟。"));

    if (deferredPrompt) {
      body.append(installButton("確認加入主畫面（離線閱讀）"));
    } else if (isIos()) {
      body.append(
        h(
          "p",
          "pwa-ios-note",
          "iOS 請照下面兩步操作：1. 點擊瀏覽器底部的「分享」圖示　2. 選擇「加入主畫面」"
        )
      );
    } else {
      body.append(
        h(
          "p",
          "pwa-ios-note",
          "請點擊瀏覽器右上角選單 ⋮，選擇「安裝應用程式 / 加入主畫面」。"
        )
      );
    }

    const details = h("details", "pwa-details");
    details.append(h("summary", null, "顯示給別人掃碼的 QR Code"));
    const qrBox = h("div", "pwa-qr");
    qrBox.append(renderQrSvg(buildInstallUrl(), { size: 184, margin: 3 }));
    details.append(qrBox);
    body.append(details);
  }

  /* ---------- 開關 ---------- */

  function open(mode) {
    sheetMode = mode === "sheet";
    if (sheetMode) buildSheet();
    else buildDesktop();
    modal.hidden = false;
    document.body.classList.add("pwa-modal-open");
    fab.hidden = true;
    const focusTarget = panel.querySelector(".pwa-install-btn") || closeBtn;
    if (focusTarget) focusTarget.focus();
  }

  function close() {
    modal.hidden = true;
    document.body.classList.remove("pwa-modal-open");
    fab.hidden = false;
    // 只有「自動彈出的安裝卡」被關閉時才記錄，避免之後用 ?install=1 進來又被自動打擾
    if (sheetMode) markDismissed();
    fab.focus();
  }

  fab.addEventListener("click", () => open("desktop"));
  modal.addEventListener("click", (event) => {
    if (event.target.dataset && event.target.dataset.close) close();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !modal.hidden) close();
  });

  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    deferredPrompt = event;
    if (!modal.hidden && sheetMode) buildSheet();
    else if (!modal.hidden) buildDesktop();
  });
  window.addEventListener("appinstalled", () => {
    deferredPrompt = null;
    fab.hidden = true;
    modal.hidden = true;
  });

  // 以 ?install=1 進來：自動滑出安裝確認卡，並清掉網址參數避免重新整理時反覆跳出
  const params = new URLSearchParams(window.location.search);
  if (params.get("install") === "1") {
    if (!sessionDismissed()) {
      setTimeout(() => open("sheet"), 400);
    }
    try {
      const clean = new URL(window.location.href);
      clean.searchParams.delete("install");
      window.history.replaceState({}, "", clean.pathname + clean.search + clean.hash);
    } catch (err) {
      /* ignore */
    }
  }

  return { open, close, fab, modal };
}

export default initPwaInstaller;
