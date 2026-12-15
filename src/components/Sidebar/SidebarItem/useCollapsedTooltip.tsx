import type { FocusEvent, PointerEvent, ReactNode } from "react";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import tooltipStyles from "../../Tooltip/Tooltip.module.css";

const OPEN_DELAY_MS = 200;
const SIDE_OFFSET_PX = 8;

type TriggerHandlers = {
  onPointerEnter?: (event: PointerEvent<HTMLButtonElement>) => void;
  onPointerLeave?: (event: PointerEvent<HTMLButtonElement>) => void;
  onPointerDown?: (event: PointerEvent<HTMLButtonElement>) => void;
  onFocus?: (event: FocusEvent<HTMLButtonElement>) => void;
  onBlur?: (event: FocusEvent<HTMLButtonElement>) => void;
};

/**
 * The label tooltip shown beside a collapsed sidebar row. It is a few lines
 * rather than the Radix Tooltip so every row stays a plain button: the Radix
 * version put a provider, popper and trigger around each row before first
 * paint, for a hint that only shows on hover.
 */
export const useCollapsedTooltip = (
  label: string,
  enabled: boolean,
  handlers: TriggerHandlers,
): { triggerProps: Required<TriggerHandlers>; content: ReactNode } => {
  const [anchor, setAnchor] = useState<DOMRect | null>(null);
  const timerRef = useRef<number | undefined>(undefined);

  const hide = (): void => {
    window.clearTimeout(timerRef.current);
    setAnchor(null);
  };

  const show = (target: HTMLElement, delay: number): void => {
    window.clearTimeout(timerRef.current);
    if (!enabled) {
      return;
    }
    timerRef.current = window.setTimeout(
      () => setAnchor(target.getBoundingClientRect()),
      delay,
    );
  };

  useEffect(() => {
    if (!enabled) {
      hide();
    }
  }, [enabled]);

  useEffect(() => {
    if (!anchor) {
      return undefined;
    }
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === "Escape") {
        hide();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("scroll", hide, true);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("scroll", hide, true);
    };
  }, [anchor]);

  useEffect(() => () => window.clearTimeout(timerRef.current), []);

  const triggerProps: Required<TriggerHandlers> = {
    onPointerEnter: (event) => {
      handlers.onPointerEnter?.(event);
      if (event.pointerType === "mouse") {
        show(event.currentTarget, OPEN_DELAY_MS);
      }
    },
    onPointerLeave: (event) => {
      handlers.onPointerLeave?.(event);
      hide();
    },
    onPointerDown: (event) => {
      handlers.onPointerDown?.(event);
      hide();
    },
    onFocus: (event) => {
      handlers.onFocus?.(event);
      if (event.currentTarget.matches(":focus-visible")) {
        show(event.currentTarget, 0);
      }
    },
    onBlur: (event) => {
      handlers.onBlur?.(event);
      hide();
    },
  };

  const content =
    anchor && enabled
      ? createPortal(
          <div
            role="tooltip"
            style={{
              position: "fixed",
              left: anchor.right + SIDE_OFFSET_PX,
              top: anchor.top + anchor.height / 2,
              transform: "translateY(-50%)",
              zIndex: 20,
              pointerEvents: "none",
            }}
          >
            <div
              className={tooltipStyles.content}
              data-state="delayed-open"
              style={{ position: "relative" }}
            >
              {label}
              <svg
                className={tooltipStyles.arrow}
                width={10}
                height={5}
                viewBox="0 0 30 10"
                preserveAspectRatio="none"
                aria-hidden="true"
                style={{
                  position: "absolute",
                  left: -7.5,
                  top: "50%",
                  transform: "translateY(-50%) rotate(90deg)",
                }}
              >
                <polygon points="0,0 30,0 15,10" />
              </svg>
            </div>
          </div>,
          document.body,
        )
      : null;

  return { triggerProps, content };
};
