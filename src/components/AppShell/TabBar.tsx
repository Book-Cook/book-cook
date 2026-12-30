import Link from "next/link";
import { useRouter } from "next/router";

import styles from "./TabBar.module.css";
import { PantryDue } from "../Pantry/PantryDue";
import { SidebarIcon } from "../Sidebar/SidebarIcon";

const TABS = [
  { href: "/recipes", label: "Home", icon: "home" },
  { href: "/community", label: "Community", icon: "community" },
  { href: "/plan", label: "Plan", icon: "plan" },
  { href: "/groceries", label: "Groceries", icon: "groceries" },
  { href: "/pantry", label: "Pantry", icon: "pantry" },
] as const;

/** Every page, one tap away, along the bottom of a phone. */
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
            // Its heading leads there.
            (href === "/recipes" && pathname === "/collections")
              ? "page"
              : undefined
          }
        >
          <span className={styles.icon}>
            <SidebarIcon name={icon} size={22} />
            {markPantry && href === "/pantry" && <PantryDue asDot />}
          </span>
          {label}
        </Link>
      ))}
    </nav>
  );
};
