const CACHE_NAME = 'iphone-pwa-notify-v1';
const ASSETS = [
  './',
  './02_index.html',
  './manifest.webmanifest',
  './icon-192.png',
  './icon-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS)).then(() => self.skipWaiting())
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
  if (event.request.method !== 'GET') return;
  event.respondWith(
    caches.match(event.request).then((cached) => {
      const networkFetch = fetch(event.request)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
          }
          return res;
        })
        .catch(() => cached);
      return cached || networkFetch;
    })
  );
});

// Nhận Web Push thật từ server / Cloudflare Worker (khi app đang chạy/nền trên iOS 16.4+ PWA)
self.addEventListener('push', (event) => {
  let payload = {
    title: 'Thông báo mới',
    body: 'Có cập nhật mới từ WebApp.',
    url: './02_index.html',
    tag: 'pwa-push-' + Date.now()
  };

  if (event.data) {
    try {
      const parsed = event.data.json();
      payload = { ...payload, ...parsed };
    } catch (_) {
      payload.body = event.data.text() || payload.body;
    }
  }

  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      icon: './icon-192.png',
      badge: './icon-192.png',
      tag: payload.tag,
      renotify: true,
      data: { url: payload.url || './02_index.html' }
    })
  );
});

// Nhận lệnh hiển thị thông báo cục bộ từ trang web
self.addEventListener('message', (event) => {
  if (!event.data || event.data.type !== 'SHOW_NOTIFICATION') return;
  const { title, body, url, tag } = event.data.payload || {};
  event.waitUntil(
    self.registration.showNotification(title || 'Nhắc nhở', {
      body: body || 'Thông báo từ WebApp.',
      icon: './icon-192.png',
      badge: './icon-192.png',
      tag: tag || 'local-notify-' + Date.now(),
      renotify: true,
      data: { url: url || './02_index.html' }
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || './02_index.html';
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ('focus' in client) {
          client.navigate(targetUrl);
          return client.focus();
        }
      }
      if (clients.openWindow) {
        return clients.openWindow(targetUrl);
      }
    })
  );
});
