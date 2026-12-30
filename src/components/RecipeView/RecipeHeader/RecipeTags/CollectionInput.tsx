import { useRef, useState } from "react";
import { Autocomplete } from "@base-ui/react/autocomplete";
import { FolderPlusIcon } from "@phosphor-icons/react";

import { collectionName, collectionTitle } from "src/utils/collections";
import styles from "./RecipeTags.module.css";

import type { DeferredMenuProps } from "../../../../hooks/useDeferredMenu";
import popup from "../../../Menu/popup.module.css";

const MAX_SHOWN = 50;

type CollectionInputProps = Partial<DeferredMenuProps> & {
  text: string;
  onTextChange: (text: string) => void;
  /** The collections the recipe could still join. */
  suggestions: string[];
  onAdd: (name: string) => void;
  inputProps: Omit<
    React.ComponentProps<"input">,
    "value" | "defaultValue" | "onChange"
  >;
};

/** The field for joining a collection, with those there are to pick from. */
export const CollectionInput = ({
  text,
  onTextChange,
  suggestions,
  onAdd,
  inputProps,
  defaultOpen,
  autoFocus,
}: CollectionInputProps) => {
  const [isOpen, setIsOpen] = useState(Boolean(defaultOpen));
  const highlighted = useRef<string | undefined>(undefined);
  const typed = collectionName(text);
  const matches = suggestions
    .filter((name) => name.includes(typed))
    .sort((a, b) => Number(b.startsWith(typed)) - Number(a.startsWith(typed)))
    .slice(0, MAX_SHOWN);
  const items =
    typed && !suggestions.includes(typed) ? [...matches, typed] : matches;

  return (
    <Autocomplete.Root
      items={items}
      filter={null}
      open={isOpen && items.length > 0}
      onOpenChange={setIsOpen}
      openOnInputClick
      value={text}
      onValueChange={(value, { reason }) => {
        if (reason === "item-press") {
          onAdd(value);
        } else {
          onTextChange(value);
        }
      }}
      onItemHighlighted={(item) => {
        highlighted.current = item;
      }}
    >
      <Autocomplete.Input
        {...inputProps}
        // Only when the plain field it replaces had focus.
        autoFocus={[autoFocus, defaultOpen].includes(true)}
        onKeyDown={(event) => {
          // Enter picks what is highlighted.
          if (event.key !== "Enter" || highlighted.current === undefined) {
            inputProps.onKeyDown?.(event);
          }
        }}
      />
      <Autocomplete.Portal>
        <Autocomplete.Positioner
          className={popup.positioner}
          sideOffset={6}
          align="start"
        >
          <Autocomplete.Popup
            className={`${popup.popup} ${styles.suggestions}`}
            // Leaving the field would add what is half typed.
            onMouseDown={(event) => event.preventDefault()}
          >
            <Autocomplete.List>
              {(name: string) => (
                <Autocomplete.Item
                  key={name}
                  value={name}
                  className={popup.item}
                >
                  {suggestions.includes(name) ? (
                    <span className={styles.suggestion}>
                      {collectionTitle(name)}
                    </span>
                  ) : (
                    <>
                      <span className={popup.icon}>
                        <FolderPlusIcon />
                      </span>
                      <span className={styles.suggestion}>
                        New collection “{collectionTitle(name)}”
                      </span>
                    </>
                  )}
                </Autocomplete.Item>
              )}
            </Autocomplete.List>
          </Autocomplete.Popup>
        </Autocomplete.Positioner>
      </Autocomplete.Portal>
    </Autocomplete.Root>
  );
};
