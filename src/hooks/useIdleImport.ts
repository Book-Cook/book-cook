import { useCallback, useEffect, useRef, useState } from "react";

/** Runs the callback once the browser is idle; returns a cancel function. */
export const whenIdle = (callback: () => void): (() => void) => {
  if (typeof window.requestIdleCallback === "function") {
    const handle = window.requestIdleCallback(callback, { timeout: 2000 });
    return () => window.cancelIdleCallback(handle);
  }
  const handle = window.setTimeout(callback, 200);
  return () => window.clearTimeout(handle);
};

/**
 * Loads a module once the browser is idle after the first render, or sooner
 * when `load` is called (for example on hover or focus). Keeps
 * interaction-only code out of the JavaScript that runs before first paint.
 */
export const useIdleImport = <T>(
  loader: () => Promise<T>,
): [T | null, () => void] => {
  const [loaded, setLoaded] = useState<{ value: T } | null>(null);

  const startedRef = useRef(false);

  const load = useCallback(() => {
    if (startedRef.current) {
      return;
    }
    startedRef.current = true;
    void loader().then((value) => setLoaded({ value }));
    // The loader is a module import; it never changes between renders.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => whenIdle(load), [load]);

  return [loaded ? loaded.value : null, load];
};
