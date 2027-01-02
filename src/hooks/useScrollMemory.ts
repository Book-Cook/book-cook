import { useEffect, useLayoutEffect, useRef } from "react";
import { useRouter } from "next/router";

import { entryKey } from "../utils/appHistory";

/** About a second: long enough for a list to come back to its full height. */
const MAX_FRAMES = 60;

const useIsomorphicLayoutEffect =
  typeof window === "undefined" ? useEffect : useLayoutEffect;

/**
 * Pages scroll inside `<main>`, which the browser knows nothing about. Opens
 * each page at its top, and goes back to where the last one was left.
 */
export const useScrollMemory = (
  mainRef: React.RefObject<HTMLElement | null>,
): void => {
  const router = useRouter();
  const path = router.asPath.split(/[?#]/)[0];
  const places = useRef(new Map<string, { path: string; top: number }>());
  const shown = useRef<{ key?: string; path: string; isShallow?: boolean }>({
    path,
  });

  useEffect(() => {
    const onStart = (_url: string, { shallow }: { shallow: boolean }): void => {
      const { key } = shown.current;
      shown.current.isShallow = shallow;
      if (key && mainRef.current) {
        places.current.set(key, {
          path: shown.current.path,
          top: mainRef.current.scrollTop,
        });
      }
    };
    // Changing only the query makes a new entry without a new page.
    const onComplete = (): void => {
      shown.current.key = entryKey();
      shown.current.isShallow = false;
    };
    shown.current.key ??= entryKey();
    router.events?.on("routeChangeStart", onStart);
    router.events?.on("routeChangeComplete", onComplete);
    return () => {
      router.events?.off("routeChangeStart", onStart);
      router.events?.off("routeChangeComplete", onComplete);
    };
  }, [router.events, mainRef]);

  useIsomorphicLayoutEffect(() => {
    const main = mainRef.current;
    const last = shown.current;
    const key = entryKey();
    // Replacing the query, as sorting does, is still the same page.
    if (last.path === path && (last.key ?? key) === key) {
      return;
    }
    shown.current = { key, path };
    const place = key ? places.current.get(key) : undefined;
    const isBack = place?.path === path;
    // A new recipe getting its address is still the same page.
    if (!main || (last.isShallow && !isBack)) {
      return;
    }
    const top = isBack ? place.top : 0;
    main.scrollTop = top;

    let frame = 0;
    let tries = 0;
    const stop = (): void => cancelAnimationFrame(frame);
    const retry = (): void => {
      if (main.scrollTop < top - 1 && tries++ < MAX_FRAMES) {
        main.scrollTop = top;
        frame = requestAnimationFrame(retry);
      }
    };
    retry();
    main.addEventListener("touchstart", stop, { once: true, passive: true });
    main.addEventListener("wheel", stop, { once: true, passive: true });
    return () => {
      stop();
      main.removeEventListener("touchstart", stop);
      main.removeEventListener("wheel", stop);
    };
  }, [router.asPath, path, mainRef]);
};
