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

const UPDATE_WAIT_MS = 2000;

// Before page HTML was stored with each version it lived in this cache. Those
// workers don't hand over between page loads, so take over from them at once.
const OLD_PAGES_CACHE = "pages";

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      if (await caches.has(OLD_PAGES_CACHE)) {
        await self.skipWaiting();
      }
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(caches.delete(OLD_PAGES_CACHE));
});

const storedPage = async (pathname: string): Promise<Response> => {
  const shell = pathname.startsWith("/recipes/") ? "/recipes/new" : pathname;
  return (
    (await caches.match(shell, { ignoreSearch: true })) ?? Response.error()
  );
};

/**
 * Opens a page while a newer version is waiting: takes that version's HTML
 * from the server and lets it take over, unless another tab still needs this
 * one's files. With no usable connection the stored version opens as usual.
 */
const openLatest = async (
  request: Request,
  waiting: ServiceWorker,
): Promise<Response> => {
  try {
    const response = await fetch(request, {
      signal: AbortSignal.timeout(UPDATE_WAIT_MS),
    });
    if (response.status < 500) {
      const windows = await self.clients.matchAll({ type: "window" });
      // A page being reloaded still counts until its replacement arrives.
      if (windows.length <= 1) {
        waiting.postMessage({ type: "SKIP_WAITING" });
      }
      return response;
    }
  } catch {
    // Offline or too slow.
  }
  return storedPage(new URL(request.url).pathname);
};

// Registered before Workbox's own listener, so it gets the first say.
self.addEventListener("fetch", (event) => {
  const { waiting } = self.registration;
  const { origin, pathname } = new URL(event.request.url);
  if (
    waiting &&
    event.request.mode === "navigate" &&
    origin === self.location.origin &&
    !pathname.startsWith("/api/")
  ) {
    event.respondWith(openLatest(event.request, waiting));
  }
});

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
