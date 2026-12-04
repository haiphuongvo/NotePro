// NotePro Service Worker v6 - chỉ nhận push và hiện thông báo.
// Việc canh giờ do Cloudflare Worker làm, không làm ở đây (iOS tắt SW khi app đóng).

self.addEventListener('install', (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      await caches.delete('notepro-sw-state-v5');
      await self.clients.claim();
    })()
  );
});

self.addEventListener('push', (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch (_) {}
  const data = payload.data || {};
  const notif = payload.notification || {};

  event.waitUntil(
    self.registration.showNotification(data.title || notif.title || 'NotePro Reminder', {
      body: data.body || notif.body || '',
      tag: data.tag || 'notepro-alert',
      data: { url: data.url || './' }
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = event.notification.data?.url || './';
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ('focus' in client) return client.focus();
      }
      if (self.clients.openWindow) return self.clients.openWindow(targetUrl);
    })
  );
});
