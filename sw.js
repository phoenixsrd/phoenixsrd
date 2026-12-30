const CACHE_NAME = 'phoenixsrd-v3';
const STATIC_ASSETS = ['/', '/index.html', '/manifest.json', '/icon.svg'];

// ── Install: cache static assets ──────────────────────────────
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(STATIC_ASSETS))
      .then(() => self.skipWaiting())
  );
});

// ── Activate: remove old caches ───────────────────────────────
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

// ── Fetch: cache-first for same-origin, network-only for APIs ─
self.addEventListener('fetch', event => {
  const requestUrl = new URL(event.request.url);

  // Skip non-GET requests
  if (event.request.method !== 'GET') return;

  // Network-only for external APIs and CDNs (always fresh)
  const externalNetworkOnlyHosts = [
    'api.github.com',
    'ghchart.rshah.org',
    'fonts.googleapis.com',
    'fonts.gstatic.com'
  ];
  if (externalNetworkOnlyHosts.includes(requestUrl.hostname)) return;

  // Network-first for navigation so deployed HTML updates promptly
  if (requestUrl.origin === self.location.origin) {
    if (event.request.mode === 'navigate') {
      event.respondWith(
        fetch(event.request).then(res => {
          if (res && res.status === 200) {
            const clone = res.clone();
            caches.open(CACHE_NAME).then(c => c.put('/index.html', clone));
          }
          return res;
        }).catch(() => caches.match('/index.html'))
      );
      return;
    }

    // Cache-first for same-origin static assets
    event.respondWith(
      caches.match(event.request).then(cached => {
        if (cached) return cached;
        return fetch(event.request).then(res => {
          if (!res || res.status !== 200 || res.type !== 'basic') return res;
          const clone = res.clone();
          caches.open(CACHE_NAME).then(c => c.put(event.request, clone));
          return res;
        }).catch(() => caches.match('/index.html'));
      })
    );
  }
});
