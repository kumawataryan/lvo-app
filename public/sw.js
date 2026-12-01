// Minimal service worker: it makes the site installable. It doesn't cache anything, so content is always fresh.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));
self.addEventListener("fetch", () => {});

// Search alerts: "you searched for this before" notifications.
self.addEventListener("push", (event) => {
  let message = {};
  try { message = event.data?.json() ?? {}; } catch { /* Shown with the default text below. */ }
  event.waitUntil(self.registration.showNotification(message.title || "New on Lovely.diy", {
    body: message.body || "",
    icon: "/icons/icon-192.png",
    data: { url: message.url || "/" },
  }));
});
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || "/", self.location.origin);
  event.waitUntil(self.clients.openWindow(target.origin === self.location.origin ? target.href : "/"));
});
