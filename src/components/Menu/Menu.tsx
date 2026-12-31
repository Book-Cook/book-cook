import { Menu as BaseMenu } from "@base-ui/react/menu";
import { CaretRightIcon, CheckIcon, TrashIcon } from "@phosphor-icons/react";
import { clsx } from "clsx";

import styles from "./Menu.module.css";
import type {
  MenuContentProps,
  MenuDeleteItemProps,
  MenuItemProps,
  MenuOptionsProps,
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

/**
 * One action. Menus read in the same order everywhere: adding first, then
 * opening and editing, and `MenuDeleteItem` last.
 */
export const MenuItem = ({ startIcon, onSelect, children }: MenuItemProps) => (
  <BaseMenu.Item className={styles.item} onClick={onSelect}>
    <span className={styles.itemIcon}>{startIcon}</span>
    <span className={styles.itemLabel}>{children}</span>
  </BaseMenu.Item>
);

/** Picks one of a few values from a submenu. */
export const MenuOptions = <T extends string | number>({
  label,
  startIcon,
  options,
  value,
  onValueChange,
}: MenuOptionsProps<T>) => (
  <BaseMenu.SubmenuRoot>
    <BaseMenu.SubmenuTrigger className={styles.item}>
      <span className={styles.itemIcon}>{startIcon}</span>
      <span className={styles.itemLabel}>{label}</span>
      <span className={styles.itemIcon}>
        <CaretRightIcon />
      </span>
    </BaseMenu.SubmenuTrigger>
    <BaseMenu.Portal>
      <BaseMenu.Positioner
        className={styles.positioner}
        sideOffset={4}
        alignOffset={-4}
        collisionPadding={8}
      >
        <BaseMenu.Popup className={clsx(styles.content, styles.options)}>
          <BaseMenu.RadioGroup value={value} onValueChange={onValueChange}>
            {options.map((option) => (
              <BaseMenu.RadioItem
                key={option.value}
                value={option.value}
                className={styles.item}
                closeOnClick
              >
                <span className={styles.itemLabel}>{option.label}</span>
                <BaseMenu.RadioItemIndicator className={styles.check}>
                  <CheckIcon size={14} weight="bold" />
                </BaseMenu.RadioItemIndicator>
              </BaseMenu.RadioItem>
            ))}
          </BaseMenu.RadioGroup>
        </BaseMenu.Popup>
      </BaseMenu.Positioner>
    </BaseMenu.Portal>
  </BaseMenu.SubmenuRoot>
);

/** The last item of any menu that can delete, set apart from the rest. */
export const MenuDeleteItem = ({
  onSelect,
  children = "Delete",
}: MenuDeleteItemProps) => (
  <>
    <BaseMenu.Separator className={styles.separator} />
    <BaseMenu.Item
      className={clsx(styles.item, styles.destructive)}
      onClick={onSelect}
    >
      <span className={styles.itemIcon}>
        <TrashIcon />
      </span>
      <span className={styles.itemLabel}>{children}</span>
    </BaseMenu.Item>
  </>
);
