const CACHE_NAME = 'phoenixsrd-v2';
const STATIC_ASSETS = ['./', './index.html'];

// Install: pré-cacheia a casca; skipWaiting para a versão nova assumir logo.
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(STATIC_ASSETS))
      .then(() => self.skipWaiting())
  );
});

// Activate: remove caches antigos (inclui o phoenixsrd-v1 cache-first).
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const requestUrl = new URL(event.request.url);
  if (event.request.method !== 'GET') return;

  // APIs/CDNs externos: network-only (sempre frescos).
  const externalNetworkOnlyHosts = [
    'api.github.com',
    'ghchart.rshah.org',
    'fonts.googleapis.com',
    'fonts.gstatic.com'
  ];
  if (externalNetworkOnlyHosts.includes(requestUrl.hostname)) return;
  if (requestUrl.origin !== self.location.origin) return;

  const isHtml = event.request.mode === 'navigate' ||
    (event.request.headers.get('accept') || '').includes('text/html');

  if (isHtml) {
    // Network-first para HTML: deploy novo chega ao visitante recorrente;
    // o cache só entra como fallback offline.
    event.respondWith(
      fetch(event.request).then(res => {
        if (res && res.status === 200 && res.type === 'basic') {
          const clone = res.clone();
          caches.open(CACHE_NAME).then(c => c.put(event.request, clone));
        }
        return res;
      }).catch(() => caches.match(event.request).then(cached => cached || caches.match('./index.html')))
    );
    return;
  }

  // Demais assets da mesma origem: stale-while-revalidate.
  event.respondWith(
    caches.match(event.request).then(cached => {
      const network = fetch(event.request).then(res => {
        if (res && res.status === 200 && res.type === 'basic') {
          const clone = res.clone();
          caches.open(CACHE_NAME).then(c => c.put(event.request, clone));
        }
        return res;
      }).catch(() => cached);
      return cached || network;
    })
  );
});
