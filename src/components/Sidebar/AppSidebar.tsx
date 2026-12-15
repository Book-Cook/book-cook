import { useRef, useState } from "react";
import { useRouter } from "next/router";
import { useSession } from "next-auth/react";

import styles from "./AppSidebar.module.css";
import { Sidebar } from "./Sidebar";
import { SidebarContent } from "./SidebarContent";
import { SidebarItem } from "./SidebarItem";
import { Avatar } from "../Avatar";

import { useIdleImport } from "../../hooks/useIdleImport";

type AppSidebarProps = {
  forceExpanded?: boolean;
  onNewRecipe: () => void;
  onMenuOpenChange?: (open: boolean) => void;
};

const loadProfileMenu = () =>
  import("./ProfileMenu").then((m) => m.ProfileMenu);

export const AppSidebar = ({
  forceExpanded,
  onNewRecipe,
  onMenuOpenChange,
}: AppSidebarProps): React.ReactElement => {
  const { data: session } = useSession();
  const router = useRouter();

  const profileName = session?.user?.name ?? "Account";
  const profileImage = session?.user?.image ?? undefined;

  // The profile menu (Radix dropdown) loads when the browser is idle, or as
  // soon as the row is hovered or focused. Until then a plain row with the
  // same markup stands in, and a click or focus on it is replayed once the
  // real menu mounts.
  const [ProfileMenu, loadMenu] = useIdleImport(loadProfileMenu);
  const [openOnLoad, setOpenOnLoad] = useState(false);
  const placeholderFocusedRef = useRef(false);

  return (
    <Sidebar
      {...(forceExpanded ? { collapsed: false, showToggle: false } : {})}
    >
      <SidebarContent onNewRecipe={onNewRecipe} currentPath={router.pathname} />
      <div className={styles.profileFooter}>
        {ProfileMenu ? (
          <ProfileMenu
            profileName={profileName}
            profileImage={profileImage}
            onMenuOpenChange={onMenuOpenChange}
            defaultOpen={openOnLoad}
            autoFocus={placeholderFocusedRef.current}
          />
        ) : (
          <SidebarItem
            icon={
              <Avatar name={profileName} imageURL={profileImage} size="sm" />
            }
            label={profileName}
            aria-haspopup="menu"
            aria-expanded={false}
            onPointerEnter={loadMenu}
            onFocus={() => {
              placeholderFocusedRef.current = true;
              loadMenu();
            }}
            onBlur={() => {
              placeholderFocusedRef.current = false;
            }}
            onClick={() => {
              setOpenOnLoad(true);
              loadMenu();
            }}
          />
        )}
      </div>
    </Sidebar>
  );
};