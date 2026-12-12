// Minimal service worker: it makes the site installable. It doesn't cache anything, so content is always fresh.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));
// File downloads: the file is fetched here and passed on under the craft's own name, streamed straight to disk.
// (Files kept in Dropbox are otherwise saved under their Dropbox name, e.g. "printable.pdf".) Everything else is left alone.
const FILE_HOSTS = /(^|\.)dropboxusercontent\.com$|\.supabase\.co$/;
self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin || url.pathname !== "/api/downloads/file") return;
  let target;
  try { target = new URL(url.searchParams.get("u") || ""); } catch { return; }
  if (target.protocol !== "https:" || !FILE_HOSTS.test(target.hostname)) return;
  const name = (url.searchParams.get("n") || "").replace(/[\\/:*?"<>|\u0000-\u001f]/g, "").slice(0, 150);
  if (!name) return;
  event.respondWith(fetch(target.href).then((file) => {
    // If the file cannot be read here, the browser is sent to it directly and saves it under its stored name.
    if (!file.ok || !file.body) return Response.redirect(target.href, 302);
    const headers = new Headers({ "Content-Type": file.headers.get("Content-Type") || "application/octet-stream", "Content-Disposition": `attachment; filename="${name.replace(/[^\x20-\x7e]/g, "_")}"; filename*=UTF-8''${encodeURIComponent(name)}` });
    const length = file.headers.get("Content-Length");
    if (length) headers.set("Content-Length", length);
    return new Response(file.body, { headers });
  }).catch(() => Response.redirect(target.href, 302)));
});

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
