import { type RefObject, useEffect, useState } from "react";
import { flushSync } from "react-dom";

import type { GroceryRow } from "./groceryList";

const NONE: ReadonlyMap<string, GroceryRow> = new Map();

const topOf = (element: Element): number => element.getBoundingClientRect().top;

/**
 * The rows tapped since the list was last tidied, as they were before. They
 * stay where they were, as rows moving under a thumb lead to wrong taps. The
 * list is tidied on asking, or while the phone is locked or in another app.
 */
export const useTapped = (list: RefObject<HTMLElement | null>) => {
  const [tapped, setTapped] = useState(NONE);

  const tidy = (): void => {
    const page = list.current?.closest("main");
    // The first thing still to buy on screen stays where it is.
    const row =
      page &&
      Array.from(page.querySelectorAll('section [aria-checked="false"]')).find(
        (each) => topOf(each) >= topOf(page),
      );
    const top = row ? topOf(row) : 0;
    flushSync(() => setTapped(NONE));
    if (row) {
      page.scrollBy({ top: topOf(row) - top });
    }
  };

  useEffect(() => {
    const onChange = () => {
      if (document.hidden) {
        tidy();
      }
    };
    document.addEventListener("visibilitychange", onChange);
    return () => document.removeEventListener("visibilitychange", onChange);
  });

  return {
    tapped,
    tap: (row: GroceryRow): void => {
      if (!tapped.has(row.key)) {
        setTapped(new Map(tapped).set(row.key, row));
      }
    },
    tidy,
  };
};
