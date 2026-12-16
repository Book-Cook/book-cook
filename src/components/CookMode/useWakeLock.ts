import { useEffect, useState } from "react";

/**
 * Keeps the screen on while mounted. The browser drops the lock whenever the
 * page is hidden, so it is asked for again each time the page comes back.
 * Returns whether the screen is being kept on.
 */
export const useWakeLock = (): boolean => {
  const [held, setHeld] = useState(false);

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
        setHeld(true);
        lock.addEventListener("release", () => {
          sentinel = null;
          setHeld(false);
        });
      } catch {
        // Refused, for example in low-power mode; cooking still works.
        setHeld(false);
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

  return held;
};
