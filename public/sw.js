/* Felexia Shop service worker.
   Personalized HTML is not cached: a shared phone must not keep another company's tickets.
   Offline sales stay in local storage and sync after the network returns. */
self.addEventListener("install", (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", () => {});
