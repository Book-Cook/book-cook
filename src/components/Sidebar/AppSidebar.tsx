import { useRouter } from "next/router";
import { useSession } from "next-auth/react";

import styles from "./AppSidebar.module.css";
import { LazyMenuRow } from "./LazyMenuRow";
import { Sidebar } from "./Sidebar";
import { SidebarContent } from "./SidebarContent";
import { Avatar } from "../Avatar";

type AppSidebarProps = {
  forceExpanded?: boolean;
  onNewRecipe: () => void;
  onImportRecipe: () => void;
  onMenuOpenChange?: (open: boolean) => void;
};

const loadProfileMenu = () =>
  import("./ProfileMenu").then((m) => m.ProfileMenu);

export const AppSidebar = ({
  forceExpanded,
  onNewRecipe,
  onImportRecipe,
  onMenuOpenChange,
}: AppSidebarProps): React.ReactElement => {
  const { data: session } = useSession();
  const router = useRouter();

  const profileName = session?.user?.name ?? "Account";
  const profileImage = session?.user?.image ?? undefined;

  return (
    <Sidebar
      {...(forceExpanded ? { collapsed: false, showToggle: false } : {})}
    >
      <SidebarContent
        currentPath={router.pathname}
        onNewRecipe={onNewRecipe}
        onImportRecipe={onImportRecipe}
        onMenuOpenChange={onMenuOpenChange}
      />
      <div className={styles.profileFooter}>
        <LazyMenuRow
          loader={loadProfileMenu}
          menuProps={{ profileName, profileImage, onMenuOpenChange }}
          icon={<Avatar name={profileName} imageURL={profileImage} size="sm" />}
          label={profileName}
        />
      </div>
    </Sidebar>
  );
};
