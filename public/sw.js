/* Dukkanak service worker: lets the app open and work without internet after the first load.
   It only caches the app files (HTML/JS/CSS/fonts/icons). Shop DATA is kept by the app in IndexedDB.
   Requests to other sites (Supabase) are never touched. */
const BUILD_ID = '__BUILD_ID__';
const CACHE = 'dukkanak-' + BUILD_ID;
const CORE = ['/', '/manifest.webmanifest', '/favicon.svg', '/icon-192.png', '/icon-512.png', '/apple-touch-icon.png'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      const res = await fetch('/precache-manifest.json', { cache: 'no-store' });
      const files = await res.json();
      // addAll is all-or-nothing: if the download is incomplete the install fails and is retried later,
      // so a half-cached (broken offline) version never becomes active.
      await cache.addAll([...CORE, ...files]);
      await self.skipWaiting();
    })()
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      // keep the current and the previous cache so a tab that is still open on the old version keeps working
      const names = (await caches.keys()).filter((n) => n.startsWith('dukkanak-')).sort();
      const keep = new Set([CACHE, names.filter((n) => n !== CACHE).pop()]);
      await Promise.all(names.filter((n) => !keep.has(n)).map((n) => caches.delete(n)));
      await self.clients.claim();
    })()
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // Supabase etc.: always straight to the network

  // Page navigation: try the network (fresh version), fall back to the cached app shell when offline.
  if (req.mode === 'navigate') {
    event.respondWith(
      (async () => {
        try {
          const fresh = await fetch(req);
          if (fresh.ok) (await caches.open(CACHE)).put('/', fresh.clone());
          return fresh;
        } catch {
          return (await caches.match('/')) || (await caches.match('/index.html')) || Response.error();
        }
      })()
    );
    return;
  }

  // Built files: cache first (their names change with every build), fill the cache on first use.
  event.respondWith(
    (async () => {
      const cached = await caches.match(req);
      if (cached) return cached;
      try {
        const res = await fetch(req);
        if (res.ok) (await caches.open(CACHE)).put(req, res.clone());
        return res;
      } catch {
        return Response.error();
      }
    })()
  );
});
