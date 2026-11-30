const SW_CACHE_NAME = 'notepro-sw-state-v3';
const STATE_REQUEST_KEY = '/__notepro_scheduled_state__';

let cachedState = {
  enabled: false,
  userEmail: '',
  tasks: [],
  notifiedKeys: {}
};

function getEarlyOffsetMinutes(earlyReminder) {
  switch (earlyReminder) {
    case '5m': return 5;
    case '15m': return 15;
    case '1h': return 60;
    case '1d': return 24 * 60;
    default: return 0;
  }
}

function parseDueTimestamp(task) {
  if (!task || !task.dueDate || !/^\d{4}-\d{2}-\d{2}$/.test(task.dueDate)) {
    return null;
  }
  const [y, m, d] = task.dueDate.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  if (task.hasTime && task.dueTime) {
    const [hh, mm] = task.dueTime.split(':').map(Number);
    dt.setHours(hh || 0, mm || 0, 0, 0);
  } else {
    dt.setHours(9, 0, 0, 0);
  }
  return dt.getTime() - getEarlyOffsetMinutes(task.earlyReminder) * 60 * 1000;
}

async function loadStateFromCache() {
  try {
    const cache = await caches.open(SW_CACHE_NAME);
    const res = await cache.match(STATE_REQUEST_KEY);
    if (res) {
      const data = await res.json();
      cachedState = {
        enabled: Boolean(data.enabled),
        userEmail: data.userEmail || '',
        tasks: Array.isArray(data.tasks) ? data.tasks : [],
        notifiedKeys: data.notifiedKeys && typeof data.notifiedKeys === 'object' ? data.notifiedKeys : {}
      };
    }
  } catch (_) {}
  return cachedState;
}

async function saveStateToCache() {
  try {
    const cache = await caches.open(SW_CACHE_NAME);
    await cache.put(
      STATE_REQUEST_KEY,
      new Response(JSON.stringify(cachedState), {
        headers: { 'Content-Type': 'application/json' }
      })
    );
  } catch (_) {}
}

async function checkAndNotifyDueTasks() {
  await loadStateFromCache();
  if (!cachedState.enabled || !Array.isArray(cachedState.tasks) || cachedState.tasks.length === 0) {
    return;
  }

  const nowMs = Date.now();
  let changed = false;

  for (const task of cachedState.tasks) {
    const triggerMs = parseDueTimestamp(task);
    if (!triggerMs || nowMs < triggerMs) continue;

    const alertKey = `${cachedState.userEmail}_${task.id}_${task.dueDate}_${task.dueTime || 'allday'}_${task.earlyReminder || 'none'}`;
    if (cachedState.notifiedKeys[alertKey]) continue;

    cachedState.notifiedKeys[alertKey] = nowMs;
    changed = true;

    await self.registration.showNotification(
      task.urgent ? `Urgent: ${task.title}` : `Reminder: ${task.title}`,
      {
        body: task.notes || `Due ${task.dueDate}${task.dueTime ? ' at ' + task.dueTime : ''}`,
        tag: alertKey,
        renotify: true,
        data: { url: './' }
      }
    );
  }

  if (changed) {
    await saveStateToCache();
  }
}

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      await self.clients.claim();
      await checkAndNotifyDueTasks();
    })()
  );
});

self.addEventListener('message', (event) => {
  const data = event.data || {};
  if (data.type === 'SHOW_NOTIFICATION') {
    event.waitUntil(
      self.registration.showNotification(data.title || 'NotePro Reminder', {
        body: data.body || '',
        tag: data.tag || 'notepro-alert',
        renotify: true,
        data: { url: data.url || './' }
      })
    );
  } else if (data.type === 'SYNC_SCHEDULED_TASKS') {
    event.waitUntil(
      (async () => {
        await loadStateFromCache();
        cachedState.enabled = Boolean(data.enabled);
        cachedState.userEmail = data.userEmail || cachedState.userEmail;
        cachedState.tasks = Array.isArray(data.tasks) ? data.tasks : [];
        await saveStateToCache();
        await checkAndNotifyDueTasks();
      })()
    );
  }
});

self.addEventListener('periodicsync', (event) => {
  if (event.tag === 'notepro-reminder-check') {
    event.waitUntil(checkAndNotifyDueTasks());
  }
});

self.addEventListener('sync', (event) => {
  if (event.tag === 'notepro-reminder-check') {
    event.waitUntil(checkAndNotifyDueTasks());
  }
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = event.notification.data?.url || './';
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ('focus' in client) {
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
    })
  );
});
