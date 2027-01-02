import Link from "next/link";
import { useRouter } from "next/router";

import styles from "./TabBar.module.css";
import { PantryDue } from "../Pantry/PantryDue";
import { SidebarIcon } from "../Sidebar/SidebarIcon";

const TABS = [
  { href: "/home", label: "Home", icon: "home" },
  { href: "/recipes", label: "Recipes", icon: "recipes" },
  { href: "/community", label: "Community", icon: "community" },
  { href: "/plan", label: "Plan", icon: "plan" },
  { href: "/groceries", label: "Groceries", icon: "groceries" },
] as const;

/** Along the bottom of a phone. The pantry is a tap from the groceries. */
export const TabBar = ({ markPantry }: { markPantry: boolean }) => {
  const { pathname } = useRouter();
  return (
    <nav className={styles.bar} aria-label="Pages">
      {TABS.map(({ href, label, icon }) => (
        <Link
          key={href}
          href={href}
          className={styles.tab}
          aria-current={
            pathname === href ||
            pathname.startsWith(`${href}/`) ||
            (href === "/community" && /^\/(?:cooks|r)\//.test(pathname)) ||
            (href === "/groceries" && pathname === "/pantry")
              ? "page"
              : undefined
          }
        >
          <span className={styles.icon}>
            <SidebarIcon name={icon} size={22} />
            {markPantry && href === "/groceries" && <PantryDue asDot />}
          </span>
          {label}
        </Link>
      ))}
    </nav>
  );
};
