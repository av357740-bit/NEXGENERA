// Synced single build version constant (matches shared/version.ts APP_BUILD_ID)
const APP_BUILD_VERSION = '2026.12.10-v2.6.2';
const SHELL_CACHE = `nexgen-shell-${APP_BUILD_VERSION}`;
const API_CACHE = `nexgen-api-${APP_BUILD_VERSION}`;

const SHELL_ASSETS = [
  '/',
  '/manifest.json',
  '/favicon.ico',
  '/icon.svg',
  '/nx-icon.png',
  '/pwa-192x192.png',
  '/pwa-512x512.png',
  '/apple-touch-icon.png',
  '/author-pravej.jpg',
];

self.addEventListener('message', (event) => {
  if (!event.data || typeof event.data !== 'object') return;
  if (event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
    return;
  }
  if (event.data.type === 'CLEAR_API_CACHE') {
    event.waitUntil(caches.delete(API_CACHE).catch(() => undefined));
  }
});

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(SHELL_CACHE).then((cache) => cache.addAll(SHELL_ASSETS).catch(() => undefined))
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k !== SHELL_CACHE && k !== API_CACHE)
            .map((oldKey) => caches.delete(oldKey))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Never cache private Owner, MCP, OAuth, or live SSE traffic
  if (
    url.pathname.startsWith('/api/owner') ||
    url.pathname.startsWith('/api/mcp') ||
    url.pathname === '/mcp' ||
    url.pathname.startsWith('/mcp/') ||
    url.pathname === '/api/public/live-events' ||
    url.pathname === '/api/public/live-status' ||
    url.pathname === '/api/public/team' ||
    url.pathname === '/api/public/current-affairs/export.html' ||
    url.pathname.startsWith('/oauth') ||
    url.pathname.startsWith('/owner')
  ) {
    return;
  }

  // Public APIs: NETWORK-FIRST with ETag revalidation (0 Firestore reads on server RAM!)
  // Ensures newly published Current Affairs & Jobs show immediately without clearing cookies,
  // while falling back cleanly to API_CACHE when offline.
  if (url.pathname.startsWith('/api/public/')) {
    event.respondWith(
      caches.open(API_CACHE).then(async (cache) => {
        try {
          const res = await fetch(req, { cache: 'no-cache' });
          if (res && res.ok) {
            cache.put(req, res.clone()).catch(() => undefined);
          }
          return res;
        } catch {
          const cached = await cache.match(req);
          if (cached) return cached;
          return new Response(JSON.stringify({ offline: true }), {
            status: 503,
            headers: { 'Content-Type': 'application/json' },
          });
        }
      })
    );
    return;
  }

  // Navigation requests: Network-first with no-cache revalidation and offline shell fallback
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req, { cache: 'no-cache' })
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(SHELL_CACHE).then((c) => c.put('/', copy));
          }
          return res;
        })
        .catch(() => caches.match('/') || caches.match(req))
    );
    return;
  }

  // Static assets: Cache-first with background fill
  event.respondWith(
    caches.match(req).then((cached) => {
      if (cached) return cached;
      return fetch(req)
        .then((res) => {
          if (res && res.ok && /\.(js|css|png|jpg|jpeg|webp|ico|svg|woff2?)$/i.test(url.pathname)) {
            const copy = res.clone();
            caches.open(SHELL_CACHE).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(() => cached);
    })
  );
});
