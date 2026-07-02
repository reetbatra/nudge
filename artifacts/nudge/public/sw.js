// Nudge service worker — exists solely to receive Web Push notifications
// and route taps back into the app. No offline caching (the app needs a
// live network connection to be useful anyway, so a cache layer would just
// add staleness risk for no real benefit).

self.addEventListener("install", (event) => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("push", (event) => {
  if (!event.data) return;

  let payload;
  try {
    payload = event.data.json();
  } catch {
    payload = { title: "Nudge", body: event.data.text() };
  }

  const title = payload.title || "Nudge";
  const options = {
    body: payload.body || "",
    icon: "/favicon-512.png",
    badge: "/favicon-512.png",
    data: { url: payload.url || "/" },
    tag: "nudge-daily",
    renotify: true,
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetUrl = event.notification.data?.url || "/";

  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        const clientUrl = new URL(client.url);
        if (clientUrl.origin === self.location.origin && "focus" in client) {
          client.navigate(targetUrl);
          return client.focus();
        }
      }
      return self.clients.openWindow(targetUrl);
    }),
  );
});
