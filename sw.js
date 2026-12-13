// Bouncer service worker: houdt de app zelf beschikbaar zonder netwerk.
// Muziek voor offline gebruik staat in een aparte cache ("bouncer-audio-v1") die de pagina zelf beheert.
const SHELL = "bouncer-shell-v2";
const FILES = ["./", "./index.html", "./manifest.json", "./icon-180.png", "./icon-512.png"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(SHELL).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith("bouncer-shell-") && k !== SHELL).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// Eerst het netwerk (zodat je altijd de nieuwste versie krijgt), zonder netwerk de bewaarde versie.
self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== location.origin) return;   // Dropbox e.d. niet aanraken
  e.respondWith((async () => {
    const cache = await caches.open(SHELL);
    try {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 4000);
      const res = await fetch(req, { signal: ctrl.signal, cache: "no-cache" });   // altijd bij GitHub checken of er een nieuwe versie is
      clearTimeout(t);
      if (res.ok) cache.put(req.mode === "navigate" ? "./" : req, res.clone());
      return res;
    } catch (err) {
      const hit = await cache.match(req.mode === "navigate" ? "./" : req, { ignoreSearch: true });
      if (hit) return hit;
      throw err;
    }
  })());
});
