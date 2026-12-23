import { SidebarItem } from "./SidebarItem";

import {
  useDeferredMenu,
  type DeferredMenuProps,
} from "../../hooks/useDeferredMenu";

type LazyMenuRowProps<P> = {
  /** Must be a stable, module-level function. */
  loader: () => Promise<React.ComponentType<P & DeferredMenuProps>>;
  menuProps: P;
  icon: React.ReactNode;
  label: string;
};

/** A sidebar row whose dropdown loads after the first render. */
export const LazyMenuRow = <P extends object>({
  loader,
  menuProps,
  icon,
  label,
}: LazyMenuRowProps<P>): React.ReactElement => {
  const { Menu, menuProps: replay, triggerProps } = useDeferredMenu(loader);

  return Menu ? (
    <Menu {...menuProps} {...replay} />
  ) : (
    <SidebarItem
      icon={icon}
      label={label}
      aria-haspopup="menu"
      aria-expanded={false}
      {...triggerProps}
    />
  );
};
