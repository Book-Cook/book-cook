import { useSyncExternalStore } from "react";

import { today } from "./planDates";

const CHECK_MS = 30 * 1000;

const subscribe = (onChange: () => void): (() => void) => {
  // A timer set for midnight would be late after the device sleeps.
  const timer = setInterval(onChange, CHECK_MS);
  document.addEventListener("visibilitychange", onChange);
  window.addEventListener("pageshow", onChange);
  return () => {
    clearInterval(timer);
    document.removeEventListener("visibilitychange", onChange);
    window.removeEventListener("pageshow", onChange);
  };
};

/** Today's date, kept right while the app is left open overnight. */
export const useToday = (): string =>
  useSyncExternalStore(subscribe, today, today);
