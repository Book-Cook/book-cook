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
};

const loadProfileMenu = () =>
  import("./ProfileMenu").then((m) => m.ProfileMenu);

export const AppSidebar = ({
  forceExpanded,
  onNewRecipe,
  onImportRecipe,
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
      />
      <div className={styles.profileFooter}>
        <LazyMenuRow
          loader={loadProfileMenu}
          menuProps={{ profileName, profileImage }}
          icon={<Avatar name={profileName} imageURL={profileImage} size="sm" />}
          label={profileName}
        />
      </div>
    </Sidebar>
  );
};
