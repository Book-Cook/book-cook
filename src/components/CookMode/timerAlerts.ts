import { useEffect, useRef } from "react";

import type { CookTimer } from "./useCookSession";

/**
 * Lock-screen alerts for cook timers. A web page can't set the phone's own
 * alarm and stops running once the phone locks, so each running timer also
 * gets a push notification scheduled on the server for the moment it ends.
 * The in-app alarm still rings whenever the page is open.
 */

const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;

const supported = () =>
  !unavailable &&
  Boolean(publicKey) &&
  typeof window !== "undefined" &&
  "serviceWorker" in navigator &&
  "PushManager" in window &&
  "Notification" in window;

/**
 * iPhones only allow web push from an app added to the Home Screen, so a cook
 * in a Safari tab should be told how to get locked-phone alerts.
 */
export const needsHomeScreenForAlerts = () =>
  typeof window !== "undefined" &&
  Boolean(publicKey) &&
  !("PushManager" in window) &&
  /iPhone|iPad|iPod/.test(navigator.userAgent);

const keyBytes = (base64Url: string) => {
  const base64 = base64Url.replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, "="));
  return Uint8Array.from(raw, (char) => char.charCodeAt(0));
};

const withTimeout = <T>(promise: Promise<T>, ms: number) =>
  Promise.race([
    promise,
    new Promise<never>((_, reject) =>
      window.setTimeout(() => reject(new Error("timed out")), ms),
    ),
  ]);

let subscribing: Promise<PushSubscriptionJSON | null> | null = null;
/** Set when the server has no alert service, so it isn't asked again. */
let unavailable = false;

const subscribe = async (): Promise<PushSubscriptionJSON | null> => {
  try {
    const permission =
      Notification.permission === "default"
        ? await Notification.requestPermission()
        : Notification.permission;
    if (permission !== "granted" || !publicKey) {
      return null;
    }
    const registration = await withTimeout(navigator.serviceWorker.ready, 5000);
    const existing = await registration.pushManager.getSubscription();
    const subscription =
      existing ??
      (await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: keyBytes(publicKey),
      }));
    return subscription.toJSON();
  } catch {
    return null;
  }
};

/**
 * Asks for notification permission. Browsers only show the prompt from a tap,
 * so this is called from the tap that starts a timer.
 */
export const primeAlerts = () => {
  if (!supported() || Notification.permission === "denied") {
    return;
  }
  subscribing ??= subscribe().then((subscription) => {
    if (!subscription) {
      // Let a later tap try again.
      subscribing = null;
    }
    return subscription;
  });
};

const schedule = async (body: object): Promise<string | undefined> => {
  const subscription = await subscribing;
  if (!subscription) {
    return undefined;
  }
  try {
    const res = await fetch("/api/cook/alerts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...body, subscription }),
    });
    // Not set up, or signed out: neither changes mid-cook.
    if (res.status === 503 || res.status === 401) {
      unavailable = true;
    }
    return res.ok ? ((await res.json()) as { id: string }).id : undefined;
  } catch {
    return undefined;
  }
};

const cancel = (id: string) => {
  void fetch(`/api/cook/alerts?id=${encodeURIComponent(id)}`, {
    method: "DELETE",
    keepalive: true,
  }).catch(() => {});
};

const storageKey = (recipeId: string) => `bookcook.cook-alerts.${recipeId}`;

const loadIds = (recipeId: string): Record<string, string> => {
  try {
    return JSON.parse(
      window.localStorage.getItem(storageKey(recipeId)) ?? "{}",
    ) as Record<string, string>;
  } catch {
    return {};
  }
};

const saveIds = (recipeId: string, ids: Record<string, string>) => {
  try {
    if (Object.keys(ids).length === 0) {
      window.localStorage.removeItem(storageKey(recipeId));
    } else {
      window.localStorage.setItem(storageKey(recipeId), JSON.stringify(ids));
    }
  } catch {
    // Storage blocked: alerts still ring, they just can't be cancelled later.
  }
};

/** Ignore timers about to end; the open page rings for those. */
const MIN_LEAD_MS = 3000;

/**
 * Keeps exactly one scheduled alert per running timer, keyed by when it ends,
 * so pausing, resuming, cancelling and finishing all stay in step without
 * tracking each change. Alerts outlive leaving cook mode on purpose: the timer
 * is still running in the kitchen.
 */
export const useTimerAlerts = ({
  recipeId,
  title,
  timers,
}: {
  recipeId: string;
  title: string;
  timers: CookTimer[];
}) => {
  const pending = useRef(new Map<string, Promise<string | undefined>>());
  const ids = useRef<Record<string, string> | null>(null);

  useEffect(() => {
    if (!supported()) {
      return;
    }
    ids.current ??= loadIds(recipeId);
    const known = ids.current;
    const now = Date.now();
    const wanted = new Map(
      timers
        .filter(({ endsAt }) => endsAt !== null && endsAt - now > MIN_LEAD_MS)
        .map((timer) => [`${timer.id}@${timer.endsAt}`, timer]),
    );

    for (const key of Object.keys(known)) {
      if (!wanted.has(key)) {
        cancel(known[key]);
        delete known[key];
      }
    }
    for (const [key, request] of pending.current) {
      if (!wanted.has(key)) {
        pending.current.delete(key);
        void request.then((id) => id && cancel(id));
      }
    }

    for (const [key, timer] of wanted) {
      if (known[key] || pending.current.has(key)) {
        continue;
      }
      // A resumed session already has permission, so no tap is needed.
      if (Notification.permission === "granted") {
        primeAlerts();
      }
      if (!subscribing) {
        continue;
      }
      const request = schedule({
        delaySeconds: Math.round(((timer.endsAt ?? now) - now) / 1000),
        title: "Timer done",
        body: `${title || "Untitled"} · Step ${timer.step} · ${timer.label}`,
        tag: `${recipeId}:${timer.id}`,
        path: `/recipes/${recipeId}?cook`,
      });
      pending.current.set(key, request);
      void request.then((id) => {
        if (pending.current.get(key) !== request) {
          return;
        }
        pending.current.delete(key);
        if (id) {
          known[key] = id;
          saveIds(recipeId, known);
        }
      });
    }
    saveIds(recipeId, known);
  }, [recipeId, title, timers]);
};
