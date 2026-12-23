/** Where an entry can go: a day, and its place among that day's others. */
export type PlanSlot = { date: string; index: number };

export type PlanDragHandlers = {
  onMove: (id: string, from: string, to: PlanSlot) => void;
};

export type PlanDrag = {
  /** Call once a change to the plan is on screen; puts the rows at rest. */
  settle: () => void;
  destroy: () => void;
};

const HOLD_MS = 280;
/** A finger that strays this far before the hold is scrolling. */
const TOUCH_SLOP = 8;
const MOUSE_SLOP = 5;
const DROP_MS = 200;
const SCROLL_EDGE = 72;
/** Fastest scroll at the edge, in pixels per millisecond. */
const SCROLL_SPEED = 0.9;

type Row = { el: HTMLElement; top: number; height: number };
type Day = {
  el: HTMLElement;
  /** Everything in the day but its entries: the date, or its add button. */
  fixed: HTMLElement[];
  top: number;
  minHeight: number;
  rows: Row[];
};
type Placement = PlanSlot & {
  top: number;
  dayTops: number[];
  rowTops: Map<Row, number>;
};
type Drag = {
  row: Row;
  id: string;
  days: Day[];
  placements: Placement[];
  origin: Placement;
  target: Placement;
  scroller: HTMLElement;
  bounds: DOMRect;
  startY: number;
  startScroll: number;
  y: number;
  frame: number;
  time: number;
};

const shift = (el: HTMLElement, distance: number): void => {
  el.style.transform = distance ? `translate3d(0, ${distance}px, 0)` : "";
};

const scrollerOf = (el: HTMLElement): HTMLElement => {
  let parent = el.parentElement;
  while (parent && !/auto|scroll/.test(getComputedStyle(parent).overflowY)) {
    parent = parent.parentElement;
  }
  return parent ?? document.documentElement;
};

const measure = (root: HTMLElement, scrollTop: number): Day[] =>
  Array.from(root.children, (child) => {
    const el = child as HTMLElement;
    const name = el.firstElementChild as HTMLElement;
    return {
      el,
      fixed: Array.from(el.children).filter(
        (part) => part.tagName !== "UL",
      ) as HTMLElement[],
      top: el.getBoundingClientRect().top + scrollTop,
      minHeight: name.offsetHeight,
      rows: Array.from(el.querySelectorAll<HTMLElement>("li"), (item) => {
        const { top, height } = item.getBoundingClientRect();
        return { el: item, top: top + scrollTop, height };
      }),
    };
  });

/** Where every day and row would sit with the entry in each possible place. */
const placementsOf = (days: Day[], dragged: Row): Placement[] => {
  const gap =
    days[1].top -
    days[0].top -
    Math.max(
      days[0].minHeight,
      days[0].rows.reduce((sum, { height }) => sum + height, 0),
    );
  const others = days.map(({ rows }) => rows.filter((row) => row !== dragged));
  return others.flatMap((list, to) =>
    Array.from({ length: list.length + 1 }, (_, index) => {
      const rowTops = new Map<Row, number>();
      let top = days[0].top;
      const dayTops = days.map((day, at) => {
        const dayTop = top;
        const rows =
          at === to
            ? [...list.slice(0, index), dragged, ...list.slice(index)]
            : others[at];
        let rowTop = dayTop;
        for (const row of rows) {
          rowTops.set(row, rowTop);
          rowTop += row.height;
        }
        top = dayTop + Math.max(day.minHeight, rowTop - dayTop) + gap;
        return dayTop;
      });
      return {
        date: days[to].el.dataset.date ?? "",
        index,
        top: rowTops.get(dragged) ?? 0,
        dayTops,
        rowTops,
      };
    }),
  );
};

/**
 * Drags planned entries within and between the days in `root`, each a
 * `section[data-date]` holding `li[data-id]` rows. A mouse drags at once; a
 * finger holds first, so a swipe still scrolls. Positions are measured once
 * as the drag starts and only transforms change after that, so React renders
 * nothing until the drop.
 */
export const attachPlanDrag = (
  root: HTMLElement,
  { onMove }: PlanDragHandlers,
): PlanDrag => {
  let drag: Drag | null = null;
  let holdTimer = 0;
  let dropTimer = 0;
  let press: { row: HTMLElement; event: PointerEvent } | null = null;
  let suppressClick = false;
  /** Saves the drop that is animating into place. */
  let commit: (() => void) | null = null;

  const release = (): void => {
    window.clearTimeout(holdTimer);
    press = null;
    window.removeEventListener("pointermove", onPointerMove);
    window.removeEventListener("pointerup", onPointerUp);
    window.removeEventListener("pointercancel", onPointerCancel);
    window.removeEventListener("keydown", onKeyDown, true);
  };

  const rest = (): void => {
    window.clearTimeout(dropTimer);
    if (!drag) {
      return;
    }
    cancelAnimationFrame(drag.frame);
    root.removeAttribute("data-dragging");
    drag.row.el.removeAttribute("data-lifted");
    for (const { el, fixed, rows } of drag.days) {
      el.removeAttribute("data-over");
      fixed.forEach((part) => shift(part, 0));
      rows.forEach((row) => shift(row.el, 0));
    }
    drag = null;
  };

  const place = (current: Drag, target: Placement): void => {
    current.target = target;
    current.days.forEach((day, at) => {
      day.el.toggleAttribute("data-over", day.el.dataset.date === target.date);
      day.fixed.forEach((part) => shift(part, target.dayTops[at] - day.top));
      for (const row of day.rows) {
        if (row !== current.row) {
          shift(row.el, (target.rowTops.get(row) ?? row.top) - row.top);
        }
      }
    });
  };

  const step = (time: number): void => {
    if (!drag) {
      return;
    }
    const { row, placements, scroller, bounds, startY, startScroll, y } = drag;
    const elapsed = Math.min(time - drag.time, 32);
    drag.time = time;
    drag.frame = requestAnimationFrame(step);

    // Only once pulled towards an edge: a row lifted beside one stays put.
    const above = bounds.top + SCROLL_EDGE - y;
    const below = y - (bounds.bottom - SCROLL_EDGE);
    const pull = y < startY ? -Math.max(above, 0) : Math.max(below, 0);
    if (pull) {
      scroller.scrollTop +=
        Math.max(-1, Math.min(1, pull / SCROLL_EDGE)) * SCROLL_SPEED * elapsed;
    }

    const first = placements[0].top;
    const last = placements[placements.length - 1].top;
    const wanted = row.top + y - startY + scroller.scrollTop - startScroll;
    const top = Math.max(first - 12, Math.min(last + 12, wanted));
    shift(row.el, top - row.top);

    const nearest = placements.reduce((best, each) =>
      Math.abs(each.top - top) < Math.abs(best.top - top) ? each : best,
    );
    if (nearest !== drag.target) {
      place(drag, nearest);
    }
  };

  const lift = (): void => {
    if (!press || root.children.length < 2) {
      return;
    }
    const { row: el, event } = press;
    const scroller = scrollerOf(root);
    const days = measure(root, scroller.scrollTop);
    const row = days.flatMap(({ rows }) => rows).find((each) => each.el === el);
    const from = days.find(({ rows }) => row && rows.includes(row));
    if (!row || !from) {
      release();
      return;
    }
    const placements = placementsOf(days, row);
    const origin = placements.find(
      ({ date, index }) =>
        date === from.el.dataset.date && index === from.rows.indexOf(row),
    );
    if (!origin) {
      release();
      return;
    }
    drag = {
      row,
      id: el.dataset.id ?? "",
      days,
      placements,
      origin,
      target: origin,
      scroller,
      bounds: scroller.getBoundingClientRect(),
      startY: event.clientY,
      startScroll: scroller.scrollTop,
      y: event.clientY,
      frame: requestAnimationFrame(step),
      time: performance.now(),
    };
    suppressClick = true;
    root.setAttribute("data-dragging", "");
    el.setAttribute("data-lifted", "");
    from.el.setAttribute("data-over", "");
    if (event.pointerType === "mouse") {
      root.setPointerCapture(event.pointerId);
    } else {
      navigator.vibrate?.(10);
    }
  };

  const drop = (target: Placement): void => {
    release();
    if (!drag) {
      return;
    }
    const { row, id, origin, frame } = drag;
    cancelAnimationFrame(frame);
    if (target !== drag.target) {
      place(drag, target);
    }
    row.el.setAttribute("data-lifted", "dropping");
    shift(row.el, target.top - row.top);
    commit = () => {
      commit = null;
      window.clearTimeout(dropTimer);
      if (target === origin) {
        rest();
        return;
      }
      onMove(id, origin.date, target);
      // `settle` normally comes first, with the row rendered in its new place.
      dropTimer = window.setTimeout(rest, 1000);
    };
    dropTimer = window.setTimeout(commit, DROP_MS);
  };

  const onPointerMove = (event: PointerEvent): void => {
    if (drag) {
      drag.y = event.clientY;
      return;
    }
    if (!press) {
      return;
    }
    const moved = Math.hypot(
      event.clientX - press.event.clientX,
      event.clientY - press.event.clientY,
    );
    if (event.pointerType === "mouse") {
      if (moved > MOUSE_SLOP) {
        lift();
      }
    } else if (moved > TOUCH_SLOP) {
      release();
    }
  };

  const onPointerUp = (): void => {
    if (drag) {
      drop(drag.target);
    } else {
      release();
    }
  };

  const onPointerCancel = (): void => {
    if (drag) {
      drop(drag.origin);
    } else {
      release();
    }
  };

  const onKeyDown = (event: KeyboardEvent): void => {
    if (event.key === "Escape" && drag) {
      event.preventDefault();
      event.stopPropagation();
      drop(drag.origin);
    }
  };

  const onPointerDown = (event: PointerEvent): void => {
    if (drag || press) {
      return;
    }
    suppressClick = false;
    const target = event.target as Element;
    const row = target.closest<HTMLElement>("li[data-id]");
    if (
      !row ||
      !event.isPrimary ||
      event.button !== 0 ||
      target.closest("[data-no-drag]")
    ) {
      return;
    }
    press = { row, event };
    if (event.pointerType !== "mouse") {
      holdTimer = window.setTimeout(lift, HOLD_MS);
    }
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerCancel);
    window.addEventListener("keydown", onKeyDown, true);
  };

  // Registered up front: Safari ignores one added once a touch has begun.
  const onTouchMove = (event: TouchEvent): void => {
    if (drag && event.cancelable) {
      event.preventDefault();
    }
  };

  // A long press would otherwise open the browser's link menu.
  const onContextMenu = (event: MouseEvent): void => {
    if (drag || (press && press.event.pointerType !== "mouse")) {
      event.preventDefault();
    }
  };

  const onClick = (event: MouseEvent): void => {
    // Keyboard clicks have no detail.
    if (suppressClick && event.detail > 0) {
      event.preventDefault();
      event.stopPropagation();
    }
    suppressClick = false;
  };

  root.addEventListener("pointerdown", onPointerDown);
  root.addEventListener("touchmove", onTouchMove, { passive: false });
  root.addEventListener("contextmenu", onContextMenu);
  root.addEventListener("click", onClick, true);

  return {
    settle: () => {
      release();
      commit?.();
      rest();
    },
    destroy: () => {
      release();
      commit?.();
      rest();
      root.removeEventListener("pointerdown", onPointerDown);
      root.removeEventListener("touchmove", onTouchMove);
      root.removeEventListener("contextmenu", onContextMenu);
      root.removeEventListener("click", onClick, true);
    },
  };
};
