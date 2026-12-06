/* Nesian FM service worker */
const CACHE = 'nfm-v7';
const SHELL = [
  '/',
  '/about/',
  '/artists/',
  '/how-to-listen/',
  '/news/',
  '/assets/nesian.css',
  '/assets/nesian.js',
  '/fonts/Shrikhand-Latin.woff2',
  '/manifest.json',
  '/wp-content/uploads/2026/04/NESIAN-FM-Transparent-300x127.png',
  '/wp-content/uploads/2026/04/NESIAN-FM-LOGO-512-x-512-px.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => Promise.all(SHELL.map((u) => cache.add(u).catch(() => null))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Never intercept cross-origin requests — the live stream, now-playing API,
  // fonts and CDNs must always go straight to the network.
  if (url.origin !== self.location.origin) return;

  // HTML pages: network-first (fresh content), fall back to cache/offline.
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
          return res;
        })
        .catch(() => caches.match(req).then((r) => r || caches.match('/')))
    );
    return;
  }

  // Static assets: serve from cache straight away, refresh the cache in the background.
  event.respondWith(
    caches.open(CACHE).then((cache) => cache.match(req).then((cached) => {
      const fresh = fetch(req).then((res) => {
        if (res && res.ok) cache.put(req, res.clone());
        return res;
      }).catch(() => cached);
      return cached || fresh;
    }))
  );
});
