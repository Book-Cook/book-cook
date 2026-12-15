import type { CSSProperties } from "react";
import { useEffect, useState } from "react";
import { BookOpenIcon, SidebarSimpleIcon } from "@phosphor-icons/react";
import { clsx } from "clsx";
import Link from "next/link";

import styles from "./Sidebar.module.css";
import type { SidebarProps } from "./Sidebar.types";
import { SidebarContext } from "./SidebarContext";
import { SidebarItem } from "./SidebarItem";

import { useMediaQuery } from "../../hooks/useMediaQuery";
import {
  readSidebarPreference,
  SIDEBAR_COMPACT_QUERY,
  writeSidebarPreference,
} from "../../utils/sidebarPreference";
import { toCssSize } from "../../utils/toCssSize";

export const Sidebar = ({
  className,
  children,
  collapsed: collapsedProp,
  width = 248,
  collapsedWidth = 52,
  showToggle = true,
  style,
  ...rest
}: SidebarProps) => {
  const [isHydrated, setIsHydrated] = useState(false);
  const isCompact = useMediaQuery(SIDEBAR_COMPACT_QUERY);
  // The user's last explicit choice wins; until they make one, the sidebar
  // follows the window width.
  const [preference, setPreference] = useState<boolean | null>(null);
  const [sectionOpenState, setSectionOpenState] = useState<
    Record<string, boolean>
  >({});

  useEffect(() => {
    setPreference(readSidebarPreference());
    setIsHydrated(true);
  }, []);

  // Before hydration this matches the server render; the pre-paint script's
  // <html data-sidebar> styles the real width until then.
  const collapsed =
    typeof collapsedProp === "boolean"
      ? collapsedProp
      : isHydrated && (preference ?? isCompact);
  const resolvedStyle = {
    ...style,
    "--sidebar-width": toCssSize(width),
    "--sidebar-collapsed-width": toCssSize(collapsedWidth),
  } as CSSProperties;

  const getSectionOpen = (id: string) => sectionOpenState[id];

  const setSectionOpen = (id: string, open: boolean) => {
    setSectionOpenState((prev) =>
      prev[id] === open ? prev : { ...prev, [id]: open },
    );
  };

  const contextValue = {
    collapsed,
    getSectionOpen,
    setSectionOpen,
  };

  const handleToggle = () => {
    const next = !collapsed;
    setPreference(next);
    writeSidebarPreference(next);
  };
  return (
    <SidebarContext.Provider value={contextValue}>
      <div
        className={clsx(styles.sidebar, className)}
        data-sidebar-collapsed={collapsed ? "true" : "false"}
        data-sidebar-hydrated={isHydrated ? "true" : "false"}
        data-sidebar="true"
        style={resolvedStyle}
        {...rest}
      >
        <div className={styles.header}>
          {collapsed ? (
            <button
              className={styles.logoIconBtn}
              onClick={handleToggle}
              aria-label="Expand sidebar"
            >
              <span className={styles.logoIcon}>
                <BookOpenIcon size={16} weight="fill" />
              </span>
            </button>
          ) : (
            // The sidebar only renders for signed-in users, and `/` redirects
            // them straight back to `/recipes`, so prefetching the landing page
            // downloads a route this user can never land on.
            <Link href="/" prefetch={false} className={styles.logoLink}>
              <span className={styles.logoIcon}>
                <BookOpenIcon size={16} weight="fill" />
              </span>
              <span className={styles.logoText} data-sidebar-collapsible="true">
                Book Cook
              </span>
            </Link>
          )}
          {showToggle && !collapsed && (
            <SidebarItem
              icon={<SidebarSimpleIcon size={18} />}
              label="Collapse sidebar"
              iconOnly
              onClick={handleToggle}
              className={styles.toggleButton}
            />
          )}
        </div>
        <div className={styles.content}>{children}</div>
      </div>
    </SidebarContext.Provider>
  );
};
