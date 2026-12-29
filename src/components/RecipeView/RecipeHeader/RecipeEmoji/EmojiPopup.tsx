import { useEffect, useRef } from "react";
import { Popover } from "@base-ui/react/popover";

import { EmojiPicker, type EmojiPickerProps } from "./EmojiPicker";
import styles from "./EmojiPicker.module.css";

import { useMediaQuery } from "../../../../hooks/useMediaQuery";
import { Sheet } from "../../../Sheet/Sheet";

type EmojiPopupProps = Pick<
  EmojiPickerProps,
  "selected" | "title" | "onPick"
> & {
  anchorRef: React.RefObject<HTMLButtonElement | null>;
  onClose: () => void;
};

/** The emoji picker beside its button, or as a bottom sheet on a phone. */
export const EmojiPopup = ({
  anchorRef,
  onClose,
  ...picker
}: EmojiPopupProps): React.ReactElement => {
  const isPhone = useMediaQuery("(max-width: 640px)");
  // On touch the keyboard would cover the emojis, so it waits for a tap.
  const canHover = useMediaQuery("(pointer: fine)");
  const searchRef = useRef<HTMLInputElement>(null);
  const popupRef = useRef<HTMLDivElement>(null);

  // Hands focus back on close, unless a click has already put it elsewhere.
  useEffect(() => {
    const anchor = anchorRef.current;
    return () => {
      window.setTimeout(() => {
        if (document.activeElement === document.body) {
          anchor?.focus({ preventScroll: true });
        }
      });
    };
  }, [anchorRef]);

  const onOpenChange = (open: boolean): void => {
    if (!open) {
      onClose();
    }
  };

  if (isPhone) {
    return (
      <Sheet
        open
        onOpenChange={onOpenChange}
        title="Choose an emoji"
        hideHeader
        initialFocus={canHover ? searchRef : undefined}
      >
        <div className={styles.sheet}>
          <EmojiPicker
            {...picker}
            columns={7}
            rowHeight={48}
            searchRef={searchRef}
          />
        </div>
      </Sheet>
    );
  }

  return (
    <Popover.Root
      open
      onOpenChange={(open, details) => {
        // The button closes the picker itself.
        const onButton =
          details.reason === "outside-press" &&
          anchorRef.current?.contains(details.event.target as Node);
        if (!onButton) {
          onOpenChange(open);
        }
      }}
    >
      <Popover.Portal>
        <Popover.Positioner
          className={styles.positioner}
          anchor={anchorRef}
          align="start"
          sideOffset={8}
          collisionPadding={12}
        >
          <Popover.Popup
            ref={popupRef}
            className={styles.popover}
            aria-label="Choose an emoji"
            initialFocus={canHover ? searchRef : popupRef}
            finalFocus={false}
          >
            <EmojiPicker
              {...picker}
              columns={8}
              rowHeight={36}
              searchRef={searchRef}
            />
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
};
