import { CaretDownIcon } from "@phosphor-icons/react";
import { clsx } from "clsx";

import styles from "./RecipeSortDropdown.module.css";
import { RECIPE_SORT_OPTIONS } from "./sortOptions";
import type { RecipeSortDropdownProps } from "./sortOptions";
import dropdownStyles from "../Dropdown/Dropdown.module.css";

import { useDeferredMenu } from "../../hooks/useDeferredMenu";

const loadSelect = () =>
  import("./RecipeSortSelect").then((m) => m.RecipeSortSelect);

/**
 * The sort control on the recipe lists. The menu loads after the first
 * render; until then a button with the trigger's markup stands in.
 */
export const RecipeSortDropdown = ({
  value,
  onValueChange,
  options = RECIPE_SORT_OPTIONS,
  className,
}: RecipeSortDropdownProps): React.ReactElement => {
  const { Menu, menuProps, triggerProps } = useDeferredMenu(loadSelect);

  if (Menu) {
    return (
      <Menu
        value={value}
        onValueChange={onValueChange}
        options={options}
        className={clsx(styles.sort, className)}
        {...menuProps}
      />
    );
  }

  const label =
    options.find((option) => option.value === value)?.label ?? value;

  return (
    <button
      type="button"
      role="combobox"
      aria-label="Sort by"
      aria-expanded={false}
      aria-autocomplete="none"
      className={clsx(
        dropdownStyles.trigger,
        dropdownStyles.sizeMd,
        styles.sort,
        className,
      )}
      {...triggerProps}
    >
      <span className={dropdownStyles.value} style={{ pointerEvents: "none" }}>
        {label}
      </span>
      <span className={dropdownStyles.caret} aria-hidden="true">
        <CaretDownIcon size={16} />
      </span>
    </button>
  );
};
