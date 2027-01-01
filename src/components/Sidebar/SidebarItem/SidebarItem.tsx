import type { CSSProperties } from "react";
import { forwardRef } from "react";
import { clsx } from "clsx";
import Link from "next/link";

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
      href,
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

    // A link takes every prop passed here, so it is typed as the button.
    const Row = (href ? Link : "button") as "button";
    return (
      <Row
        ref={ref}
        {...(href ? { href, prefetch: false } : { type: type ?? "button" })}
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
      </Row>
    );
  },
);

SidebarItem.displayName = "SidebarItem";
