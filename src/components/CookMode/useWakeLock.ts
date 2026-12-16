import { useEffect } from "react";

/**
 * Keeps the screen on while mounted. The browser drops the lock whenever the
 * page is hidden, so it is asked for again each time the page comes back.
 */
export const useWakeLock = () => {
  useEffect(() => {
    if (typeof navigator === "undefined" || !("wakeLock" in navigator)) {
      return;
    }
    let sentinel: WakeLockSentinel | null = null;
    let active = true;

    const request = async () => {
      if (document.visibilityState !== "visible" || sentinel) {
        return;
      }
      try {
        const lock = await navigator.wakeLock.request("screen");
        if (!active) {
          void lock.release();
          return;
        }
        sentinel = lock;
        lock.addEventListener("release", () => {
          sentinel = null;
        });
      } catch {
        // Refused, for example in low-power mode; cooking still works.
      }
    };

    void request();
    document.addEventListener("visibilitychange", request);
    return () => {
      active = false;
      document.removeEventListener("visibilitychange", request);
      void sentinel?.release();
    };
  }, []);
};
