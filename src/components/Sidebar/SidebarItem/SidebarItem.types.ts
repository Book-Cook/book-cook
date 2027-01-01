import type { ButtonHTMLAttributes, ReactNode } from "react";

export interface SidebarItemProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  icon: ReactNode;
  label: string;
  /** Makes the row a link to this page. */
  href?: string;
  active?: boolean;
  depth?: number;
  endAdornment?: ReactNode;
  iconOnly?: boolean;
  labelStacked?: boolean;
}
