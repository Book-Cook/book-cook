import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

import type { PlanDay } from "./planApi";
import { formatDay } from "./planDates";
import type { PlanDrag, PlanSlot } from "./planDrag";
import { usePlanChange } from "./usePlan";

// The page is also rendered at build time, where layout effects only warn.
const useIsomorphicLayoutEffect =
  typeof window === "undefined" ? useEffect : useLayoutEffect;

type PlanReorder = {
  /** Goes on the list of days. */
  ref: (root: HTMLDivElement | null) => (() => void) | undefined;
  onKeyDown: (event: React.KeyboardEvent) => void;
  /** Moves an entry and keeps focus on it; to the day's end without an index. */
  move: (id: string, from: string, to: string, index?: number) => void;
  /** What just moved, for a live region. */
  announcement: string;
};

/**
 * Moves planned entries by dragging, or with Alt and the arrow keys.
 */
export const usePlanReorder = (
  days: string[],
  data: PlanDay[] | undefined,
): PlanReorder => {
  const change = usePlanChange();
  const rootRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<PlanDrag | null>(null);
  const focusRef = useRef<string | null>(null);
  const [announcement, setAnnouncement] = useState("");

  const ref = useCallback(
    (root: HTMLDivElement | null) => {
      if (!root) {
        return undefined;
      }
      rootRef.current = root;
      let removed = false;
      let drag: PlanDrag | undefined;
      // Loaded after the first paint, which it would otherwise hold up.
      void import("./planDrag").then(({ attachPlanDrag }) => {
        if (removed) {
          return;
        }
        drag = attachPlanDrag(root, {
          onMove: (id, from, { date, index }) =>
            change({ type: "move", id, from, to: date, index }),
        });
        dragRef.current = drag;
      });
      return () => {
        removed = true;
        drag?.destroy();
        dragRef.current = null;
      };
    },
    [change],
  );

  useIsomorphicLayoutEffect(() => {
    dragRef.current?.settle();
    if (focusRef.current) {
      rootRef.current
        ?.querySelector<HTMLElement>(
          `[data-id="${CSS.escape(focusRef.current)}"] [data-no-drag]`,
        )
        ?.focus();
      focusRef.current = null;
    }
  }, [data]);

  const move: PlanReorder["move"] = (id, from, to, index) => {
    if (from === to && index === undefined) {
      return;
    }
    focusRef.current = id;
    change({ type: "move", id, from, to, index });
    setAnnouncement(
      `Moved to ${formatDay(to, { weekday: "long" })}${
        index === undefined ? "" : `, position ${index + 1}`
      }`,
    );
  };

  const onKeyDown = (event: React.KeyboardEvent): void => {
    const step = { ArrowUp: -1, ArrowDown: 1 }[event.key];
    const id = (event.target as Element).closest<HTMLElement>("li[data-id]")
      ?.dataset.id;
    if (!event.altKey || !step || !id) {
      return;
    }
    event.preventDefault();
    const lists = days.map((date) => ({
      date,
      ids: data?.find((day) => day.date === date)?.items.map((i) => i.id) ?? [],
    }));
    const from = lists.find(({ ids }) => ids.includes(id));
    if (!from) {
      return;
    }
    const slots = lists.flatMap(({ date, ids }): PlanSlot[] =>
      Array.from(
        { length: ids.filter((each) => each !== id).length + 1 },
        (_, index) => ({ date, index }),
      ),
    );
    const at = slots.findIndex(
      ({ date, index }) => date === from.date && index === from.ids.indexOf(id),
    );
    const to = slots.at(at + step);
    if (to && at + step >= 0) {
      move(id, from.date, to.date, to.index);
    }
  };

  return { ref, onKeyDown, move, announcement };
};
