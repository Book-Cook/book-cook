import { Menu as BaseMenu } from "@base-ui/react/menu";
import { clsx } from "clsx";

import styles from "./Menu.module.css";
import type {
  MenuContentProps,
  MenuItemProps,
  MenuProps,
  MenuTriggerProps,
} from "./Menu.types";

export const Menu = (props: MenuProps) => <BaseMenu.Root {...props} />;

export const MenuTrigger = ({ children }: MenuTriggerProps) => (
  <BaseMenu.Trigger render={children} />
);

export const MenuContent = ({
  anchor,
  side,
  align = "start",
  sideOffset = 8,
  alignOffset,
  className,
  ...props
}: MenuContentProps) => (
  <BaseMenu.Portal>
    <BaseMenu.Positioner
      className={styles.positioner}
      anchor={anchor}
      side={side}
      align={align}
      sideOffset={sideOffset}
      alignOffset={alignOffset}
      collisionPadding={8}
    >
      <BaseMenu.Popup className={clsx(styles.content, className)} {...props} />
    </BaseMenu.Positioner>
  </BaseMenu.Portal>
);

export const MenuItem = ({
  className,
  startIcon,
  destructive = false,
  onSelect,
  children,
}: MenuItemProps) => (
  <BaseMenu.Item
    className={clsx(styles.item, destructive && styles.destructive, className)}
    onClick={onSelect}
  >
    {startIcon && <span className={styles.itemIcon}>{startIcon}</span>}
    <span className={styles.itemLabel}>{children}</span>
  </BaseMenu.Item>
);

export const MenuSeparator = () => (
  <BaseMenu.Separator className={styles.separator} />
);
