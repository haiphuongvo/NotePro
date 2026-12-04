/* Firebase Cloud Messaging Service Worker - Chỉ xử lý Push Notification */
importScripts("https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js");
importScripts("https://www.gstatic.com/firebasejs/10.14.1/firebase-messaging-compat.js");

const VAPID_PUBLIC_KEY = "BO4V9dbrvtpP71rm9aGuS38u49FL0MvxzbKZMIkDFdpvCsrytEHPmp33_jlP8OX9Cqd7IK94GuOL_KeT7WDQW8I";
const MESSAGING_SENDER_ID = "450365825272";

// Điền đầy đủ cấu hình project Firebase của bạn nếu dùng Firebase JS SDK messaging
const FIREBASE_CONFIG = {
  apiKey: "",
  authDomain: "",
  projectId: "",
  storageBucket: "",
  messagingSenderId: MESSAGING_SENDER_ID,
  appId: ""
};

const hasFirebaseConfig = Boolean(
  FIREBASE_CONFIG.apiKey && FIREBASE_CONFIG.projectId && FIREBASE_CONFIG.appId
);

let messagingInstance = null;
if (hasFirebaseConfig) {
  try {
    firebase.initializeApp(FIREBASE_CONFIG);
    messagingInstance = firebase.messaging();
    messagingInstance.onBackgroundMessage((payload) => {
      const title =
        (payload.notification && payload.notification.title) ||
        (payload.data && payload.data.title) ||
        "Thông báo mới";
      const options = {
        body:
          (payload.notification && payload.notification.body) ||
          (payload.data && payload.data.body) ||
          "",
        icon: payload.notification && payload.notification.icon ? payload.notification.icon : undefined,
        badge: payload.notification && payload.notification.badge ? payload.notification.badge : undefined,
        data: {
          ...(payload.data || {}),
          url: (payload.fcmOptions && payload.fcmOptions.link) || (payload.data && payload.data.url) || "./"
        }
      };
      self.registration.showNotification(title, options);
    });
  } catch (err) {
    console.error("FCM init error:", err);
  }
}

// Dự phòng khi nhận Web Push thuần (JSON hoặc plain text) không qua SDK
self.addEventListener("push", (event) => {
  if (!event.data || hasFirebaseConfig) return;

  let title = "Thông báo mới";
  let body = "";
  let url = "./";

  try {
    const raw = event.data.json();
    const notif = raw.notification || raw;
    title = notif.title || raw.title || title;
    body = notif.body || raw.body || "";
    url = (raw.data && raw.data.url) || raw.url || url;
  } catch {
    body = event.data.text();
  }

  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      data: { url }
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || "./";

  event.waitUntil(
    clients.matchAll({ type: "window", includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ("focus" in client) {
          return client.focus();
        }
      }
      if (clients.openWindow) {
        return clients.openWindow(targetUrl);
      }
      return undefined;
    })
  );
});
