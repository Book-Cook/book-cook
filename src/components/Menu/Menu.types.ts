import type { ReactElement, ReactNode } from "react";
import type { Menu } from "@base-ui/react/menu";

export type MenuProps = Pick<
  Menu.Root.Props,
  "open" | "defaultOpen" | "onOpenChange" | "modal"
> & { children: ReactNode };

export type MenuTriggerProps = {
  /** The button that opens the menu; it must take a ref and button props. */
  children: ReactElement;
};

export type MenuContentProps = Pick<
  Menu.Positioner.Props,
  "anchor" | "side" | "align" | "sideOffset" | "alignOffset"
> &
  Pick<Menu.Popup.Props, "className" | "finalFocus" | "aria-label"> & {
    children: ReactNode;
  };

export type MenuItemProps = {
  children: ReactNode;
  startIcon: ReactNode;
  onSelect: () => void;
};

export type MenuOptionsProps<T> = {
  label: string;
  startIcon: ReactNode;
  options: { value: T; label: string }[];
  value: T;
  onValueChange: (value: T) => void;
};

export type MenuDeleteItemProps = Pick<MenuItemProps, "onSelect"> & {
  /** What it does, when that is not deleting for good. */
  children?: string;
};
