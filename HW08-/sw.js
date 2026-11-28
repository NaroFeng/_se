/* Service Worker — 純靜態離線快取
 *
 * v6：新增 ch7.js / appendix.js / qrcode.js / pwa_install.js 進預快取清單。
 *      沿用 v4 起的 Network-First 策略（修正 F5 刷新時舊版 CSS/JS 混用造成的抽屜異常）。
 *
 * 檔案異動時，務必同步更新 PRECACHE_ASSETS 並提升 CACHE_NAME 版本號，
 * activate 階段會清除所有舊版本快取（含 v1 / v2 / v3）。
 *
 * 所有路徑皆使用 ./ 相對路徑，確保 GitHub Pages 子路徑部署可用。
 */

const CACHE_NAME = "llm-agent-book-v6";

const PRECACHE_ASSETS = [
  "./",
  "./index.html",
  "./manifest.json",
  "./css/style.css",
  "./js/book.js",
  "./js/debugger.js",
  "./js/highlight.js",
  "./js/qrcode.js",
  "./js/pwa_install.js",
  "./js/json_view.js",
  "./data/book_index.js",
  "./data/files.js",
  "./data/chapters/ch1.js",
  "./data/chapters/ch2.js",
  "./data/chapters/ch3.js",
  "./data/chapters/ch4.js",
  "./data/chapters/ch5.js",
  "./data/chapters/ch6.js",
  "./data/chapters/ch7.js",
  "./data/chapters/appendix.js",
  "./assets/icon-192.png",
  "./assets/icon-512.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

/**
 * Network-First：優先走網路，失敗（離線）時才回退到快取。
 *
 * 為什麼不是 Cache-First：Cache-First 會讓 F5 拿到「舊版 index.html + 舊版 CSS/JS」
 * 的混合組合（例如新 DOM 對到舊樣式），造成抽屜等元件狀態異常。
 * Network-First 保證線上一次就拿到一致的版本；離線時仍有快取可用。
 */
self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    fetch(request, { cache: "no-cache" })
      .then((response) => {
        if (response && response.status === 200 && response.type === "basic") {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
        }
        return response;
      })
      .catch(() =>
        caches.match(request, { ignoreSearch: true }).then((cached) => {
          if (cached) return cached;
          // 離線且未命中快取：導覽請求一律回退到應用程式外殼
          if (request.mode === "navigate") {
            return caches.match("./index.html");
          }
          return new Response("", { status: 504, statusText: "Offline" });
        })
      )
  );
});
