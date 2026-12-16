/// <reference lib="webworker" />
// Bundled into the generated service worker by next-pwa.

export type {};
declare const self: ServiceWorkerGlobalScope;

type CookAlertMessage = {
  title?: string;
  body?: string;
  tag?: string;
  path?: string;
};

// A cook timer finished while the phone was locked or the app was closed.
self.addEventListener("push", (event) => {
  let message: CookAlertMessage = {};
  try {
    message = (event.data?.json() ?? {}) as CookAlertMessage;
  } catch {
    // Still ring with the defaults below.
  }
  event.waitUntil(
    self.registration.showNotification(message.title ?? "Timer done", {
      body: message.body,
      tag: message.tag,
      data: { path: message.path ?? "/recipes" },
      icon: "/icons/web-app-manifest-192x192.png",
      badge: "/icons/web-app-manifest-192x192.png",
      // Stays up until the cook deals with it.
      requireInteraction: true,
      // Not in TypeScript's lib yet; ignored where unsupported.
      ...{ renotify: Boolean(message.tag), vibrate: [400, 200, 400, 200, 400] },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const path = (event.notification.data as { path?: string } | null)?.path;
  const target = new URL(path ?? "/recipes", self.location.origin).href;
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({
        type: "window",
        includeUncontrolled: true,
      });
      const open =
        windows.find((client) => client.url === target) ?? windows[0];
      if (open) {
        await open.focus();
        if (open.url !== target) {
          await open.navigate(target);
        }
        return;
      }
      await self.clients.openWindow(target);
    })(),
  );
});
