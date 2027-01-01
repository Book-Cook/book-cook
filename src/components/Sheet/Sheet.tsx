import { useEffect, useRef } from "react";
import { Dialog } from "@base-ui/react/dialog";
import { XIcon } from "@phosphor-icons/react";
import cx from "clsx";

import styles from "./Sheet.module.css";
import { SheetHandle } from "./SheetHandle";

export type SheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: React.ReactNode;
  children: React.ReactNode;
  /** Focus goes here on open rather than to the panel itself. */
  initialFocus?: React.RefObject<HTMLElement | null>;
  /** Leaves the title and close button to screen readers. */
  hideHeader?: boolean;
  /**
   * A search field held above the scrolling content. The sheet then keeps one
   * height on a phone, so the field stays put as results come and go.
   */
  search?: React.ReactNode;
  /**
   * The search is the whole header, and the panel never changes size. Fills a
   * phone's screen.
   */
  palette?: boolean;
  bodyRef?: React.RefObject<HTMLDivElement | null>;
};

/** Pads the sheet past an on-screen keyboard, which covers fixed elements. */
const useKeyboardInset = (
  ref: React.RefObject<HTMLElement | null>,
  open: boolean,
): void => {
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!open || !viewport) {
      return;
    }
    const update = (): void => {
      const sheet = ref.current;
      // Pinch zoom shrinks the viewport too, but covers nothing.
      if (!sheet || viewport.scale > 1.01) {
        return;
      }
      const covered =
        sheet.getBoundingClientRect().bottom -
        (viewport.offsetTop + viewport.height);
      sheet.style.setProperty(
        "--keyboard-inset",
        `${Math.max(0, Math.round(covered))}px`,
      );
    };
    viewport.addEventListener("resize", update);
    viewport.addEventListener("scroll", update);
    return () => {
      viewport.removeEventListener("resize", update);
      viewport.removeEventListener("scroll", update);
    };
  }, [ref, open]);
};

/** A panel from the bottom edge on a phone, centred on a wider screen. */
export const Sheet = ({
  open,
  onOpenChange,
  title,
  children,
  initialFocus,
  hideHeader = false,
  search,
  palette = false,
  bodyRef,
}: SheetProps) => {
  const popupRef = useRef<HTMLDivElement>(null);
  const searchAreaRef = useRef<HTMLDivElement>(null);
  useKeyboardInset(popupRef, open);

  // Dragging the results puts the keyboard away, as native lists do.
  const hideKeyboard = (): void => {
    if (searchAreaRef.current?.contains(document.activeElement)) {
      popupRef.current?.focus({ preventScroll: true });
    }
  };

  return (
    <Dialog.Root open={open} onOpenChange={(next) => onOpenChange(next)}>
      <Dialog.Portal>
        <Dialog.Backdrop className={styles.overlay} />
        <Dialog.Popup
          className={cx(
            styles.sheet,
            search && styles.searchable,
            palette && styles.palette,
          )}
          ref={popupRef}
          initialFocus={initialFocus ?? popupRef}
        >
          {!palette && <SheetHandle onClose={() => onOpenChange(false)} />}
          <div
            className={
              hideHeader || palette ? styles.hiddenHeader : styles.header
            }
          >
            <Dialog.Title className={styles.title}>{title}</Dialog.Title>
            {!palette && (
              <Dialog.Close className={styles.close} aria-label="Close">
                <XIcon size={18} />
              </Dialog.Close>
            )}
          </div>
          {search && (
            <div ref={searchAreaRef} className={styles.search}>
              {search}
              {palette && (
                <Dialog.Close className={styles.cancel}>Cancel</Dialog.Close>
              )}
            </div>
          )}
          <div
            ref={bodyRef}
            className={styles.body}
            onTouchMove={search ? hideKeyboard : undefined}
          >
            {children}
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
};
