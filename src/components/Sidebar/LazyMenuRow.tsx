import { SidebarItem } from "./SidebarItem";

import {
  useDeferredMenu,
  type DeferredMenuProps,
} from "../../hooks/useDeferredMenu";

export type MenuRowProps = DeferredMenuProps & {
  iconOnly?: boolean;
  className?: string;
};

type LazyMenuRowProps<P> = {
  /** Must be a stable, module-level function. */
  loader: () => Promise<React.ComponentType<P & MenuRowProps>>;
  menuProps: P;
  icon: React.ReactNode;
  label: string;
  /** An icon button, as in the phone header, rather than a row. */
  iconOnly?: boolean;
  className?: string;
};

/** A sidebar row whose dropdown loads after the first render. */
export const LazyMenuRow = <P extends object>({
  loader,
  menuProps,
  icon,
  label,
  iconOnly,
  className,
}: LazyMenuRowProps<P>): React.ReactElement => {
  const { Menu, menuProps: replay, triggerProps } = useDeferredMenu(loader);

  return Menu ? (
    <Menu
      {...menuProps}
      {...replay}
      iconOnly={iconOnly}
      className={className}
    />
  ) : (
    <SidebarItem
      icon={icon}
      label={label}
      iconOnly={iconOnly}
      className={className}
      aria-haspopup="menu"
      aria-expanded={false}
      {...triggerProps}
    />
  );
};
