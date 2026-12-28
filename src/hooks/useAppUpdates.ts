import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/router";

const pathOf = (url: string): string => url.split(/[?#]/)[0];

const isRecipe = (path: string): boolean => path.startsWith("/recipes/");

/**
 * Moves an open app onto a new version. The service worker keeps serving the
 * version it stored, so a tab left open would run old code indefinitely. Once
 * a newer one has downloaded, the next page opened is loaded afresh, and
 * src/worker switches over during that load.
 */
export const useAppUpdates = (): void => {
  const { events } = useRouter();
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!("serviceWorker" in navigator)) {
      return;
    }
    let ready = false;
    let active = true;
    let registration: ServiceWorkerRegistration | undefined;
    let path = window.location.pathname;

    const watch = (worker: ServiceWorker | null | undefined): void => {
      worker?.addEventListener("statechange", () => {
        // Without a controller this is the first install, not an update.
        if (
          worker.state === "installed" &&
          navigator.serviceWorker.controller
        ) {
          ready = true;
        }
      });
    };
    const onUpdateFound = (): void => watch(registration?.installing);
    const onVisible = (): void => {
      if (document.visibilityState === "visible") {
        // Offline is fine; it is checked again next time.
        registration?.update().catch(() => undefined);
      }
    };
    const onRouteChange = (url: string): void => {
      const from = path;
      path = pathOf(url);
      // A recipe being left may still be sending its last edits.
      if (
        ready &&
        path !== from &&
        !isRecipe(from) &&
        queryClient.isMutating() === 0
      ) {
        window.location.reload();
      }
    };

    void navigator.serviceWorker.ready.then((found) => {
      if (active) {
        registration = found;
        watch(found.installing);
        found.addEventListener("updatefound", onUpdateFound);
      }
    });
    document.addEventListener("visibilitychange", onVisible);
    events.on("routeChangeComplete", onRouteChange);
    return () => {
      active = false;
      registration?.removeEventListener("updatefound", onUpdateFound);
      document.removeEventListener("visibilitychange", onVisible);
      events.off("routeChangeComplete", onRouteChange);
    };
  }, [events, queryClient]);
};
