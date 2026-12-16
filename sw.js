const CACHE_NAME = "fight-a-tronki-v3";
const ASSETS = [
  "./",
  "./index.html",
  "./style.css",
  "./game.js",
  "./manifest.json",
  "./assets/icon-512.png",
  "./assets/foto1.png",
  "./assets/foto2.png",
  "./assets/foto3.png",
  "./assets/foto4.png",
  "./assets/foto5.png",
  "./assets/foto6.png",
  "./assets/foto7.png",
  "./assets/foto8.png",
  "./assets/foto9.png",
  "./assets/foto10.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

// Network-first para ver cambios al instante en pruebas; caché como respaldo offline
self.addEventListener("fetch", (event) => {
  event.respondWith(
    fetch(event.request)
      .then((res) => {
        const clone = res.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
        return res;
      })
      .catch(() => caches.match(event.request))
  );
});
