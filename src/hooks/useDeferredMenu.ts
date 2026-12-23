import { useState } from "react";

import { useIdleImport } from "./useIdleImport";

/** What a lazily loaded menu needs to pick up where its stand-in left off. */
export type DeferredMenuProps = {
  /** Open as soon as it mounts: the stand-in was clicked first. */
  defaultOpen?: boolean;
  /** Take focus on mount: the stand-in had focus when it was swapped. */
  autoFocus?: boolean;
};

type DeferredMenu<T> = {
  /** Null until loaded; render a button with `triggerProps` meanwhile. */
  Menu: T | null;
  menuProps: Required<DeferredMenuProps>;
  triggerProps: Pick<
    React.ComponentProps<"button">,
    "onPointerEnter" | "onPointerDown" | "onFocus" | "onBlur" | "onClick"
  >;
};

/**
 * Loads a menu (Radix) once the browser is idle, or as soon as its button is
 * hovered or focused. Until then a plain button stands in, and a click or
 * focus on it is replayed once the real menu mounts.
 */
export const useDeferredMenu = <T>(
  /** Must be a stable, module-level function. */
  loader: () => Promise<T>,
): DeferredMenu<T> => {
  const [Menu, load] = useIdleImport(loader);
  const [defaultOpen, setDefaultOpen] = useState(false);
  const [autoFocus, setAutoFocus] = useState(false);

  const open = (): void => {
    setDefaultOpen(true);
    load();
  };

  return {
    Menu,
    menuProps: { defaultOpen, autoFocus },
    triggerProps: {
      // A finger "enters" as it taps, and swapping the button then would lose
      // the tap, so touch waits for the click.
      onPointerEnter: (event) => {
        if (event.pointerType !== "touch") {
          load();
        }
      },
      // The swap can also land between a mouse press and its click.
      onPointerDown: (event) => {
        if (event.pointerType === "mouse" && event.button === 0) {
          open();
        }
      },
      onFocus: () => {
        setAutoFocus(true);
        load();
      },
      onBlur: () => setAutoFocus(false),
      onClick: open,
    },
  };
};
