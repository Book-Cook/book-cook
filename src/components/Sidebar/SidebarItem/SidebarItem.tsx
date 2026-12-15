import type { CSSProperties } from "react";
import { forwardRef } from "react";
import { clsx } from "clsx";

import styles from "./SidebarItem.module.css";
import type { SidebarItemProps } from "./SidebarItem.types";
import { useCollapsedTooltip } from "./useCollapsedTooltip";
import { useSidebarContext } from "../SidebarContext";

import { BodyText } from "../../Typography";

export const SidebarItem = forwardRef<HTMLButtonElement, SidebarItemProps>(
  (
    {
      icon,
      label,
      active,
      depth = 0,
      endAdornment,
      iconOnly = false,
      labelStacked = false,
      className,
      type,
      children,
      onPointerEnter,
      onPointerLeave,
      onPointerDown,
      onFocus,
      onBlur,
      ...rest
    },
    ref,
  ) => {
    const { collapsed } = useSidebarContext();
    const tooltip = useCollapsedTooltip(label, collapsed, {
      onPointerEnter,
      onPointerLeave,
      onPointerDown,
      onFocus,
      onBlur,
    });
    const resolvedDepth = Math.max(0, depth);
    const indentStyle =
      resolvedDepth > 0
        ? ({
            "--sidebar-item-indent": `${resolvedDepth * 14}px`,
          } as CSSProperties)
        : undefined;

    return (
      <button
        ref={ref}
        type={type ?? "button"}
        className={clsx(styles.item, className)}
        style={indentStyle}
        data-collapsed={collapsed ? "true" : "false"}
        data-icon-only={iconOnly ? "true" : "false"}
        aria-label={collapsed || iconOnly ? label : undefined}
        aria-current={active ? "page" : undefined}
        {...rest}
        {...tooltip.triggerProps}
      >
        <span className={styles.itemIcon} aria-hidden="true">
          {icon}
        </span>
        {!iconOnly && (
          <>
            {children ? (
              <span
                className={clsx(
                  styles.itemLabel,
                  labelStacked && styles.itemLabelStacked,
                )}
                aria-hidden={collapsed}
                data-sidebar-collapsible="true"
              >
                {children}
              </span>
            ) : (
              <BodyText
                as="span"
                className={clsx(
                  styles.itemLabel,
                  labelStacked && styles.itemLabelStacked,
                )}
                aria-hidden={collapsed}
                data-sidebar-collapsible="true"
              >
                {label}
              </BodyText>
            )}
            {endAdornment && (
              <span
                className={styles.itemEnd}
                aria-hidden={collapsed}
                data-sidebar-collapsible="true"
              >
                {endAdornment}
              </span>
            )}
          </>
        )}
        {tooltip.content}
      </button>
    );
  },
);

SidebarItem.displayName = "SidebarItem";
