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
  event.waitUntil((async () => {
    const stale = (await caches.keys()).filter((k) => k !== CACHE_NAME);
    await Promise.all(stale.map((k) => caches.delete(k)));
    await self.clients.claim();
    // An older cache means an older worker served the pages open right now.
    // v1 served JS cache-first, so those pages can be running a bundle that
    // still points at the retired PartyKit host (dead game connection, blank
    // stats). Reload them once so they pick up the current bundle. A first
    // install has no older cache, so nothing reloads.
    // Don't await navigate(): the reload's own request waits for this worker
    // to finish activating, so awaiting it here deadlocks and freezes the page.
    if (stale.length) {
      const windows = await self.clients.matchAll({ type: 'window' });
      for (const w of windows) w.navigate(w.url).catch(() => {});
    }
  })());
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
