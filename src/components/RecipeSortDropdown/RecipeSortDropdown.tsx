import { useRef, useState } from "react";
import { CaretDownIcon } from "@phosphor-icons/react";
import { clsx } from "clsx";

import { RECIPE_SORT_OPTIONS } from "./sortOptions";
import type { RecipeSortDropdownProps } from "./sortOptions";
import dropdownStyles from "../Dropdown/Dropdown.module.css";

import { useIdleImport } from "../../hooks/useIdleImport";

const loadSelect = () =>
  import("./RecipeSortSelect").then((m) => m.RecipeSortSelect);

/**
 * The sort control on the recipes page. Radix Select (and its popper) loads
 * when the browser is idle, or as soon as the control is hovered or focused;
 * until then a button with the trigger's markup stands in, and a click or
 * focus on it is replayed once the real select mounts.
 */
export const RecipeSortDropdown = ({
  value,
  onValueChange,
}: RecipeSortDropdownProps) => {
  const [RecipeSortSelect, load] = useIdleImport(loadSelect);
  const [openOnLoad, setOpenOnLoad] = useState(false);
  const focusedRef = useRef(false);

  if (RecipeSortSelect) {
    return (
      <RecipeSortSelect
        value={value}
        onValueChange={onValueChange}
        defaultOpen={openOnLoad}
        autoFocus={focusedRef.current}
      />
    );
  }

  const label =
    RECIPE_SORT_OPTIONS.find((option) => option.value === value)?.label ??
    value;

  return (
    <button
      type="button"
      role="combobox"
      aria-expanded={false}
      aria-autocomplete="none"
      data-state="closed"
      className={clsx(dropdownStyles.trigger, dropdownStyles.sizeMd)}
      onPointerEnter={load}
      onFocus={() => {
        focusedRef.current = true;
        load();
      }}
      onBlur={() => {
        focusedRef.current = false;
      }}
      onClick={() => {
        setOpenOnLoad(true);
        load();
      }}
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