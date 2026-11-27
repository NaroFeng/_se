/* Service Worker — 純靜態離線快取
 *
 * v3：新增「terms 專有名詞地圖」區塊與章節切換捲動修正後的檔案清單。
 * 檔案異動時，務必同步更新 PRECACHE_ASSETS 並提升 CACHE_NAME 版本號，
 * activate 階段會清除所有舊版本快取（含 v1 / v2）。
 *
 * 所有路徑皆使用 ./ 相對路徑，確保 GitHub Pages 子路徑部署可用。
 */

const CACHE_NAME = "llm-agent-book-v3";

const PRECACHE_ASSETS = [
  "./",
  "./index.html",
  "./manifest.json",
  "./css/style.css",
  "./js/book.js",
  "./js/debugger.js",
  "./js/highlight.js",
  "./js/json_view.js",
  "./data/book_index.js",
  "./data/files.js",
  "./data/chapters/ch1.js",
  "./data/chapters/ch2.js",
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

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    caches.match(request, { ignoreSearch: true }).then((cached) => {
      if (cached) return cached;

      return fetch(request)
        .then((response) => {
          if (response && response.status === 200 && response.type === "basic") {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => {
          // 離線且未命中快取：導覽請求一律回退到應用程式外殼
          if (request.mode === "navigate") {
            return caches.match("./index.html");
          }
          return new Response("", { status: 504, statusText: "Offline" });
        });
    })
  );
});
