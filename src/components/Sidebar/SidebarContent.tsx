import * as React from "react";
import {
  CalendarBlankIcon,
  CookingPotIcon,
  PlusIcon,
} from "@phosphor-icons/react";
import { useRouter } from "next/router";

import { LazyMenuRow } from "./LazyMenuRow";
import { SidebarItem } from "./SidebarItem";

type SidebarContentProps = {
  currentPath: string;
  onNewRecipe: () => void;
  onImportRecipe: () => void;
  onMenuOpenChange?: (open: boolean) => void;
};

type NavItem = {
  href: string;
  label: string;
  icon: React.ReactElement;
  disabled?: boolean;
};

const NAV_ITEMS: NavItem[] = [
  { href: "/recipes", label: "Recipes", icon: <CookingPotIcon size={18} /> },
  { href: "/plan", label: "Plan", icon: <CalendarBlankIcon size={18} /> },
];

const loadNewRecipeMenu = () =>
  import("./NewRecipeMenu").then((m) => m.NewRecipeMenu);

export const SidebarContent = ({
  currentPath,
  onNewRecipe,
  onImportRecipe,
  onMenuOpenChange,
}: SidebarContentProps) => {
  const router = useRouter();

  return (
    <nav aria-label="Main navigation">
      <LazyMenuRow
        loader={loadNewRecipeMenu}
        menuProps={{ onNewRecipe, onImportRecipe, onMenuOpenChange }}
        icon={<PlusIcon size={18} />}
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
