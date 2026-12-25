// What the platform tells this device while no page is open (E-1140 of
// eigen-platform). It keeps nothing and answers nothing for the page, which
// always comes fresh. Safari shows the same messages by itself.
addEventListener("install", () => skipWaiting());
addEventListener("activate", (e) => e.waitUntil(clients.claim()));

addEventListener("push", (e) => {
  const { title, body, lang, tag, navigate, app_badge: n } = e.data.json().notification;
  e.waitUntil(Promise.all([
    registration.showNotification(title, { body, lang, tag, renotify: !!tag, icon: "/icon-192.png", badge: "/badge.png", data: navigate }),
    n && navigator.setAppBadge?.(Number(n)),
  ]));
});

// A tap goes to the page that is open, else opens one.
addEventListener("notificationclick", (e) => {
  e.notification.close();
  const at = new URL(e.notification.data || "/", location.origin), to = at.origin === location.origin ? at.pathname : "/";
  e.waitUntil(
    clients.matchAll({ type: "window", includeUncontrolled: true }).then((open) => {
      const page = open.find((c) => c.visibilityState === "visible") ?? open[0];
      if (!page) return clients.openWindow(to);
      page.postMessage({ to });
      return page.focus();
    }),
  );
});
