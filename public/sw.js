self.addEventListener("push", (event) => {
  let payload = {};
  try { payload = event.data ? event.data.json() : {}; } catch { payload = { body: event.data?.text() || "" }; }
  const destination = payload.data?.url || "/";
  event.waitUntil((async () => {
    // L’API de badge peut fonctionner dans un service worker (notamment sur iOS).
    // Android Chromium badge déjà l’icône de la PWA à partir des notifications visibles.
    if ("setAppBadge" in self.navigator) {
      try { await self.navigator.setAppBadge(); } catch {}
    }
    await self.registration.showNotification(payload.title || "Coaching VIP", {
      body: payload.body || "Tu as une nouvelle notification.",
      icon: payload.icon || "/icons/coaching-vip-192.png",
      badge: payload.badge || "/icons/coaching-vip-192.png",
      tag: destination,
      data: { url: destination },
    });
  })());
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const destination = new URL(event.notification.data?.url || "/", self.location.origin).href;
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const existingAppWindow = windows.find((client) => {
      try { return new URL(client.url).origin === self.location.origin; } catch { return false; }
    });

    // Ouvre la destination sans détourner l’onglet déjà ouvert (qui peut contenir
    // un formulaire non enregistré) et utilise toujours le client renvoyé par openWindow.
    try {
      const openedWindow = await self.clients.openWindow(destination);
      if (openedWindow) return await openedWindow.focus();
    } catch (error) {
      console.warn("Impossible d’ouvrir la destination de la notification :", error);
    }

    // Certains navigateurs refusent une nouvelle fenêtre; on garde alors l’application accessible.
    if (existingAppWindow) return await existingAppWindow.focus();
    return undefined;
  })());
});
