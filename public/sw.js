const CACHE_PREFIX = 'kolam-writer-';
const CACHE_NAME = '__PRECACHE_VERSION__';
const FONT_CACHE_NAME = 'kolam-writer-fonts-v1';

// Replaced at build time by Vite's precacheServiceWorkerPlugin with all hashed JS/CSS/icons/HTML.
const PRECACHE_ASSETS = /*__PRECACHE_START__*/ [
  './',
  './index.html',
  './favicon.svg',
  './manifest.webmanifest',
] /*__PRECACHE_END__*/;

const GOOGLE_FONT_STYLES_HOST = 'fonts.googleapis.com';
const GOOGLE_FONT_FILES_HOST = 'fonts.gstatic.com';

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_ASSETS))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter(
              (key) =>
                key.startsWith(CACHE_PREFIX) &&
                key !== CACHE_NAME &&
                key !== FONT_CACHE_NAME,
            )
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

function cachePutSafe(event, cacheName, request, response, allowOpaque) {
  if (!response) return;
  const okBasic = response.ok && (allowOpaque || response.type === 'basic');
  const okOpaque = allowOpaque && response.type === 'opaque';
  if (!okBasic && !okOpaque) return;
  const copy = response.clone();
  event.waitUntil(caches.open(cacheName).then((cache) => cache.put(request, copy)));
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Google Fonts CSS: stale-while-revalidate
  if (url.hostname === GOOGLE_FONT_STYLES_HOST) {
    event.respondWith(
      caches.open(FONT_CACHE_NAME).then((cache) =>
        cache.match(req).then((cached) => {
          const networkPromise = fetch(req)
            .then((res) => {
              cachePutSafe(event, FONT_CACHE_NAME, req, res, true);
              return res;
            })
            .catch(() => cached);
          return cached || networkPromise;
        }),
      ),
    );
    return;
  }

  // Google Fonts binary files (.woff2): cache-first (immutable)
  if (url.hostname === GOOGLE_FONT_FILES_HOST) {
    event.respondWith(
      caches.open(FONT_CACHE_NAME).then((cache) =>
        cache.match(req).then((cached) => {
          if (cached) return cached;
          return fetch(req).then((res) => {
            cachePutSafe(event, FONT_CACHE_NAME, req, res, true);
            return res;
          });
        }),
      ),
    );
    return;
  }

  if (url.origin !== self.location.origin) return;

  // Navigations: network-first so updates land quickly; never cache HTTP errors over index.html.
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok && res.type === 'basic') {
            cachePutSafe(event, CACHE_NAME, './index.html', res, false);
          }
          return res;
        })
        .catch(() =>
          caches
            .open(CACHE_NAME)
            .then((cache) => cache.match('./index.html', { ignoreSearch: true })),
        ),
    );
    return;
  }

  // Same-origin static assets (hashed JS/CSS/icons/manifest): cache-first within our own cache only.
  event.respondWith(
    caches.open(CACHE_NAME).then((cache) =>
      cache.match(req, { ignoreSearch: true }).then((cached) => {
        if (cached) return cached;
        return fetch(req).then((res) => {
          cachePutSafe(event, CACHE_NAME, req, res, false);
          return res;
        });
      }),
    ),
  );
});
