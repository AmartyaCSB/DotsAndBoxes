// Minimal service worker: cache the static shell so the app boots offline.
// The WebSocket itself obviously still needs the network — but the landing
// page and bundle will render instantly and show a connection-error state
// instead of a blank "no internet" page.
// Bump this whenever the caching strategy changes: activating a new name
// deletes every older cache. v1 served JS cache-first forever, which pinned
// returning visitors to the old PartyKit host after the Workers migration.
const CACHE_NAME = 'dab-shell-v2';
const SHELL = [
  '/',
  '/index.html',
  '/styles.css',
  '/theme-init.js',
  '/dist/landing.js',
  '/dist/client.js',
  '/manifest.webmanifest',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  // Only handle same-origin GETs. The game server (a different origin) and its
  // WebSocket are never touched.
  if (event.request.method !== 'GET' || url.origin !== location.origin) return;

  // Network-first for everything, so a deploy lands on the next load. The
  // cache only answers when the network is unavailable.
  event.respondWith(
    fetch(event.request)
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(event.request, copy));
        }
        return res;
      })
      .catch(() =>
        caches.match(event.request).then((cached) =>
          cached || (event.request.mode === 'navigate' ? caches.match('/') : Response.error())
        )
      )
  );
});
