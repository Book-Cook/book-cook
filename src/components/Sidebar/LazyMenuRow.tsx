import { useRef, useState } from "react";

import { SidebarItem } from "./SidebarItem";

import { useIdleImport } from "../../hooks/useIdleImport";

/** What a lazily loaded menu needs to pick up where its placeholder left off. */
export type LazyMenuProps = {
  /** Open as soon as it mounts: the placeholder row was clicked first. */
  defaultOpen?: boolean;
  /** Take focus on mount: the placeholder row had focus when it was swapped. */
  autoFocus?: boolean;
};

type LazyMenuRowProps<P> = {
  /** Must be a stable, module-level function. */
  loader: () => Promise<React.ComponentType<P & LazyMenuProps>>;
  menuProps: P;
  icon: React.ReactNode;
  label: string;
};

/**
 * A sidebar row whose dropdown (Radix) loads when the browser is idle, or as
 * soon as the row is hovered or focused. Until then a plain row with the same
 * markup stands in, and a click or focus on it is replayed once the real menu
 * mounts. Keeps the menu code out of the JavaScript that runs before first
 * paint.
 */
export const LazyMenuRow = <P extends object>({
  loader,
  menuProps,
  icon,
  label,
}: LazyMenuRowProps<P>): React.ReactElement => {
  const [LoadedMenu, load] = useIdleImport(loader);
  const [openOnLoad, setOpenOnLoad] = useState(false);
  const focusedRef = useRef(false);

  if (LoadedMenu) {
    return (
      <LoadedMenu
        {...menuProps}
        defaultOpen={openOnLoad}
        autoFocus={focusedRef.current}
      />
    );
  }

  return (
    <SidebarItem
      icon={icon}
      label={label}
      aria-haspopup="menu"
      aria-expanded={false}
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
    />
  );
};
