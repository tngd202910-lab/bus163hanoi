const CACHE_NAME = 'bus-163-v7';

const APP_FILES = [
  './',
  './index.html',
  './manifest.json',
  './leaflet/leaflet.css',
  './leaflet/leaflet.js',
  './leaflet/images/marker-icon.png',
  './leaflet/images/marker-icon-2x.png',
  './leaflet/images/marker-shadow.png',
  './leaflet/images/layers.png',
  './leaflet/images/layers-2x.png'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async cache => {
      await Promise.allSettled(
        APP_FILES.map(url =>
          fetch(url).then(res => {
            if (res.ok) return cache.put(url, res);
          })
        )
      );
    }).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);

  // 1. Bắt và lưu các mảnh bản đồ (Tile) từ OpenStreetMap
  if (url.hostname.includes('tile.openstreetmap.org')) {
    event.respondWith(
      caches.open(CACHE_NAME).then(cache => {
        // Chuẩn hóa URL về dạng a.tile.openstreetmap.org để khớp với dữ liệu tải ngầm
        const normalizedUrl = request.url.replace(/https:\/\/[abc]\.tile\.openstreetmap\.org/, 'https://a.tile.openstreetmap.org');
        
        return cache.match(normalizedUrl).then(cachedResponse => {
          if (cachedResponse) {
            return cachedResponse;
          }
          return fetch(request).then(networkResponse => {
            if (networkResponse && networkResponse.status === 200) {
              cache.put(normalizedUrl, networkResponse.clone());
            }
            return networkResponse;
          }).catch(() => {
            return new Response('', { status: 404, statusText: 'Offline tile' });
          });
        });
      })
    );
    return;
  }

  // 2. Xử lý các file nội bộ của ứng dụng
  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate' || url.pathname.endsWith('/') || url.pathname.endsWith('index.html')) {
    event.respondWith(
      caches.match('./index.html', { ignoreSearch: true })
        .then(cached => cached || caches.match('./', { ignoreSearch: true }))
        .then(cached => cached || fetch(request))
    );
    return;
  }

  event.respondWith(
    caches.match(request, { ignoreSearch: true }).then(cached => cached || fetch(request))
  );
});