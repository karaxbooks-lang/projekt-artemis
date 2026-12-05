const CACHE_NAME = "projekt-artemis-v5";
const FILES_TO_CACHE = ["./","./index.html","./style.css","./script.js","./manifest.webmanifest",
"./images/artemis1.webp","./images/artemis2.webp","./images/artemis3.webp","./images/artemis4.webp",
"./images/artemis5.webp","./images/artemis-icon.webp","./images/artemis-support.webp","./images/artemis.png",
"./images/jasny.jpg","./images/ciemny.jpg"];
self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(FILES_TO_CACHE)));
  self.skipWaiting();
});
self.addEventListener("activate", event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key)))));
  self.clients.claim();
});
self.addEventListener("fetch", event => {
  if (event.request.method !== "GET") return;
  event.respondWith(caches.match(event.request).then(cached => cached || fetch(event.request).then(response => {
    const copy = response.clone();
    caches.open(CACHE_NAME).then(cache => cache.put(event.request, copy));
    return response;
  }).catch(() => caches.match("./index.html"))));
});
