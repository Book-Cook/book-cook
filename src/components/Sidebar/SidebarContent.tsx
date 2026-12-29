import * as React from "react";
import { useRouter } from "next/router";

import { LazyMenuRow } from "./LazyMenuRow";
import { SidebarIcon } from "./SidebarIcon";
import { SidebarItem } from "./SidebarItem";

type SidebarContentProps = {
  currentPath: string;
  onNewRecipe: () => void;
  onImportRecipe: () => void;
};

type NavItem = {
  href: string;
  label: string;
  icon: React.ReactElement;
  disabled?: boolean;
};

const NAV_ITEMS: NavItem[] = [
  { href: "/recipes", label: "Recipes", icon: <SidebarIcon name="recipes" /> },
  { href: "/plan", label: "Plan", icon: <SidebarIcon name="plan" /> },
  {
    href: "/groceries",
    label: "Groceries",
    icon: <SidebarIcon name="groceries" />,
  },
  { href: "/pantry", label: "Pantry", icon: <SidebarIcon name="pantry" /> },
];

const loadNewRecipeMenu = () =>
  import("./NewRecipeMenu").then((m) => m.NewRecipeMenu);

export const SidebarContent = ({
  currentPath,
  onNewRecipe,
  onImportRecipe,
}: SidebarContentProps) => {
  const router = useRouter();

  return (
    <nav aria-label="Main navigation">
      <LazyMenuRow
        loader={loadNewRecipeMenu}
        menuProps={{ onNewRecipe, onImportRecipe }}
        icon={<SidebarIcon name="newRecipe" />}
        label="New recipe"
      />
      {NAV_ITEMS.map((item) => (
        <SidebarItem
          key={item.href}
          icon={item.icon}
          label={item.label}
          active={currentPath === item.href}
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
