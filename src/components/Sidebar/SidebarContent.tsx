import * as React from "react";
import { useRouter } from "next/router";

import styles from "./AppSidebar.module.css";
import { LazyMenuRow } from "./LazyMenuRow";
import { useSidebarContext } from "./SidebarContext";
import { SidebarIcon } from "./SidebarIcon";
import { SidebarItem } from "./SidebarItem";
import { PantryDue } from "../Pantry/PantryDue";

type SidebarContentProps = {
  currentPath: string;
  onSearch: () => void;
  onNewRecipe: () => void;
  onImportRecipe: () => void;
};

type NavItem = {
  href: string;
  label: string;
  icon: React.ReactElement;
  disabled?: boolean;
  end?: React.ReactElement;
  /** Set apart from the one above. */
  startsGroup?: boolean;
};

const NAV_ITEMS: NavItem[] = [
  {
    href: "/home",
    label: "Home",
    icon: <SidebarIcon name="home" />,
    startsGroup: true,
  },
  {
    href: "/recipes",
    label: "Your recipes",
    icon: <SidebarIcon name="recipes" />,
  },
  {
    href: "/community",
    label: "Community",
    icon: <SidebarIcon name="community" />,
  },
  {
    href: "/plan",
    label: "Plan",
    icon: <SidebarIcon name="plan" />,
    startsGroup: true,
  },
  {
    href: "/groceries",
    label: "Groceries",
    icon: <SidebarIcon name="groceries" />,
  },
  {
    href: "/pantry",
    label: "Pantry",
    icon: <SidebarIcon name="pantry" />,
    end: <PantryDue />,
  },
];

export const loadNewRecipeMenu = () =>
  import("./NewRecipeMenu").then((m) => m.NewRecipeMenu);

export const SidebarContent = ({
  currentPath,
  onSearch,
  onNewRecipe,
  onImportRecipe,
}: SidebarContentProps) => {
  const router = useRouter();

  const { collapsed } = useSidebarContext();
  const page = /^\/(?:cooks|community)\//.test(currentPath)
    ? "/community"
    : currentPath;

  return (
    <nav aria-label="Main navigation">
      <SidebarItem
        icon={<SidebarIcon name="search" />}
        label="Search"
        onClick={onSearch}
      />
      <LazyMenuRow
        loader={loadNewRecipeMenu}
        menuProps={{ onNewRecipe, onImportRecipe }}
        icon={<SidebarIcon name="newRecipe" />}
        label="New recipe"
      />
      {NAV_ITEMS.map((item) => (
        <SidebarItem
          key={item.href}
          icon={
            item.end && collapsed ? (
              <span className={styles.marked}>
                {item.icon}
                <PantryDue asDot />
              </span>
            ) : (
              item.icon
            )
          }
          endAdornment={item.end}
          label={item.label}
          active={page === item.href}
          className={item.startsGroup ? styles.groupStart : undefined}
          disabled={item.disabled}
          onClick={item.disabled ? undefined : () => router.push(item.href)}
          // Covers a tap that lands before the idle warm-up.
          onPointerEnter={() => {
            router.prefetch?.(item.href)?.catch(() => undefined);
          }}
        />
      ))}
    </nav>
  );
};
