self.addEventListener("push", (event) => {
  let payload = {};
  try { payload = event.data ? event.data.json() : {}; } catch { payload = { body: event.data?.text() || "" }; }
  const destination = payload.data?.url || "/";
  event.waitUntil(self.registration.showNotification(payload.title || "Coaching VIP", {
    body: payload.body || "Tu as une nouvelle notification.",
    icon: payload.icon || "/icons/coaching-vip-192.png",
    badge: payload.badge || "/icons/coaching-vip-192.png",
    tag: destination,
    data: { url: destination },
  }));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const destination = new URL(event.notification.data?.url || "/", self.location.origin).href;
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const client of windows) {
      if (new URL(client.url).origin === self.location.origin) {
        if ("navigate" in client) await client.navigate(destination);
        return client.focus();
      }
    }
    return self.clients.openWindow(destination);
  })());
});
