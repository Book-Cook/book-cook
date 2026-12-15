import type { HTMLAttributes, ReactNode } from "react";

export interface SidebarProps extends HTMLAttributes<HTMLDivElement> {
  children?: ReactNode;
  /** Forces the state, e.g. always expanded inside the mobile drawer. */
  collapsed?: boolean;
  width?: number | string;
  collapsedWidth?: number | string;
  showToggle?: boolean;
}