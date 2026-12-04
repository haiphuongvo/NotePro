/* Helper lấy token/subscription Web Push với VAPID key mới - không đụng vào giao diện/webapp */
export const WEB_PUSH_VAPID_KEY =
  "BO4V9dbrvtpP71rm9aGuS38u49FL0MvxzbKZMIkDFdpvCsrytEHPmp33_jlP8OX9Cqd7IK94GuOL_KeT7WDQW8I";

export function urlBase64ToUint8Array(base64String) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export async function requestNotificationPermission() {
  if (!("Notification" in window)) {
    throw new Error("Trình duyệt không hỗ trợ Notification");
  }
  const permission = await Notification.requestPermission();
  if (permission !== "granted") {
    throw new Error(`Quyền thông báo không được cấp: ${permission}`);
  }
  return permission;
}

/**
 * Lấy FCM Token (khi truyền messaging từ firebase/messaging + swRegistration)
 */
export async function getFcmTokenWithNewVapid(messaging, swRegistration, vapidKey = WEB_PUSH_VAPID_KEY) {
  await requestNotificationPermission();
  const { getToken } = await import("https://www.gstatic.com/firebasejs/10.14.1/firebase-messaging.js");
  return await getToken(messaging, {
    vapidKey,
    ...(swRegistration ? { serviceWorkerRegistration: swRegistration } : {})
  });
}

/**
 * Đăng ký PushSubscription trực tiếp qua PushManager nếu không dùng FCM SDK
 */
export async function subscribeWebPush(swRegistration, vapidKey = WEB_PUSH_VAPID_KEY) {
  await requestNotificationPermission();
  const existing = await swRegistration.pushManager.getSubscription();
  if (existing) {
    return existing;
  }
  return await swRegistration.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: urlBase64ToUint8Array(vapidKey)
  });
}
