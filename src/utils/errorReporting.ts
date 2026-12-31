import { whenIdle } from "../hooks/useIdleImport";

/** Enough to see what went wrong first; one fault can repeat endlessly. */
const MAX_WAITING = 10;

const enabled = Boolean(process.env.NEXT_PUBLIC_SENTRY_DSN);

let waiting: unknown[] = [];
let send: ((error: unknown) => void) | null = null;

/** Reports a caught error. Held until the reporter has loaded. */
export const reportError = (error: unknown): void => {
  // Harmless browser notices, such as ResizeObserver's, carry no error.
  if (!enabled || !error) {
    return;
  }
  if (send) {
    send(error);
  } else if (waiting.length < MAX_WAITING) {
    waiting.push(error);
  }
};

const onError = (event: ErrorEvent) => reportError(event.error);
const onRejection = (event: PromiseRejectionEvent) => reportError(event.reason);

const load = async () => {
  try {
    const { startSentry } = await import("./sentryBrowser");
    window.removeEventListener("error", onError);
    window.removeEventListener("unhandledrejection", onRejection);
    send = startSentry();
    waiting.forEach(send);
    waiting = [];
  } catch {
    // Offline or blocked. The app works the same without it.
  }
};

/**
 * Catches errors from the start, but downloads the reporter only once the page
 * has loaded and the browser is idle, so it never delays the recipes.
 */
export const startErrorReporting = (): void => {
  if (!enabled) {
    return;
  }
  window.addEventListener("error", onError);
  window.addEventListener("unhandledrejection", onRejection);
  const start = () => whenIdle(() => void load());
  if (document.readyState === "complete") {
    start();
  } else {
    window.addEventListener("load", start, { once: true });
  }
};
