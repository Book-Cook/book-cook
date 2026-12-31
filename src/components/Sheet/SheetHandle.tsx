import { useEffect, useRef } from "react";

import styles from "./Sheet.module.css";

const CLOSE_DISTANCE = 96;
/** Pixels per millisecond; a quick flick closes from any distance. */
const CLOSE_SPEED = 0.5;
const PHONE = "(max-width: 640px)";

/** Whether something between the finger and the sheet still scrolls up. */
const isScrolled = (from: Element, sheet: Element): boolean => {
  for (
    let node: Element | null = from;
    node && node !== sheet;
    node = node.parentElement
  ) {
    if (node.scrollTop > 0) {
      return true;
    }
  }
  return false;
};

/**
 * The grab bar at the top of a phone's sheet. Dragging the sheet it sits in
 * down closes it, from anywhere that is not already scrolling.
 */
export const SheetHandle = ({ onClose }: { onClose: () => void }) => {
  const ref = useRef<HTMLSpanElement>(null);
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const sheet = ref.current?.parentElement;
    if (!sheet) {
      return;
    }
    let start: { x: number; y: number; time: number } | null = null;
    let dragged: number | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const settle = (offset: string): void => {
      sheet.style.transition = "translate 200ms var(--ease-out)";
      sheet.style.translate = offset;
    };
    const onStart = (event: TouchEvent): void => {
      const target = event.target as Element;
      const typing = document.activeElement;
      start = null;
      dragged = null;
      if (
        event.touches.length !== 1 ||
        !window.matchMedia(PHONE).matches ||
        target.closest("textarea, [contenteditable], input[type=range]") ||
        // The first drag only puts the keyboard away.
        (typing instanceof HTMLInputElement && sheet.contains(typing)) ||
        isScrolled(target, sheet)
      ) {
        return;
      }
      const { clientX, clientY } = event.touches[0];
      start = { x: clientX, y: clientY, time: event.timeStamp };
    };
    const onMove = (event: TouchEvent): void => {
      if (!start) {
        return;
      }
      const { clientX, clientY } = event.touches[0];
      const dy = clientY - start.y;
      if (dragged === null) {
        const dx = Math.abs(clientX - start.x);
        // Safari only lets go of its own scrolling on the first move.
        if (dy > dx && event.cancelable) {
          event.preventDefault();
        }
        if (Math.max(dx, Math.abs(dy)) < 6) {
          return;
        }
        // Up or sideways belongs to whatever scrolls that way.
        if (dy < dx || event.touches.length > 1) {
          start = null;
          return;
        }
        sheet.style.transition = "none";
      }
      if (event.cancelable) {
        event.preventDefault();
      }
      dragged = Math.max(0, dy);
      sheet.style.translate = `0 ${dragged}px`;
    };
    const onEnd = (event: TouchEvent): void => {
      if (start && dragged !== null) {
        const speed = dragged / Math.max(1, event.timeStamp - start.time);
        const isClosing =
          event.type === "touchend" &&
          (dragged > CLOSE_DISTANCE || (dragged > 24 && speed > CLOSE_SPEED));
        settle(isClosing ? "0 100%" : "0 0");
        if (isClosing) {
          timer = setTimeout(() => {
            closeRef.current();
            // Comes back if whoever opened it chose to keep it open.
            timer = setTimeout(() => settle("0 0"), 200);
          }, 160);
        }
      }
      start = null;
      dragged = null;
    };

    sheet.addEventListener("touchstart", onStart, { passive: true });
    sheet.addEventListener("touchmove", onMove, { passive: false });
    sheet.addEventListener("touchend", onEnd);
    sheet.addEventListener("touchcancel", onEnd);
    return () => {
      clearTimeout(timer);
      sheet.removeEventListener("touchstart", onStart);
      sheet.removeEventListener("touchmove", onMove);
      sheet.removeEventListener("touchend", onEnd);
      sheet.removeEventListener("touchcancel", onEnd);
    };
  }, []);

  return <span ref={ref} className={styles.handle} aria-hidden="true" />;
};
