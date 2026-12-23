import * as React from "react";
import { UserIcon } from "@phosphor-icons/react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useSession } from "next-auth/react";

import { Section, SettingItem } from "./Settings.helpers";
import styles from "./Settings.module.css";
import { Avatar } from "../Avatar";

import { useIdleImport } from "../../hooks/useIdleImport";
import { signOutAndClear } from "../../utils/appCache";
import { toast } from "../../utils/toast";

const loadConfirmDialog = () =>
  import("../ConfirmDialog").then((m) => m.ConfirmDialog);

export function AccountSection(): React.ReactElement {
  const { data: session } = useSession();
  const user = session?.user;
  const queryClient = useQueryClient();
  const [ConfirmDialog, loadConfirm] = useIdleImport(loadConfirmDialog);
  const [confirming, setConfirming] = React.useState(false);
  const { mutate: deleteHistory, isPending: isDeleting } = useMutation({
    mutationFn: async () => {
      const response = await fetch("/api/user/recentlyViewed", {
        method: "DELETE",
      });
      if (!response.ok) {
        throw new Error("Failed to delete history");
      }
    },
    onSuccess: () => queryClient.resetQueries({ queryKey: ["recentlyViewed"] }),
    onError: () => toast.error("Couldn't delete your history. Try again."),
  });

  return (
    <Section value="account" title="Account" icon={<UserIcon size={18} />}>
      <SettingItem label="Profile" description="Your account details.">
        {user && (
          <div className={styles.profileRow}>
            <Avatar
              name={user.name ?? "Account"}
              imageURL={user.image ?? undefined}
              size="sm"
            />
            <div className={styles.profileDetails}>
              <div className={styles.profileName}>{user.name}</div>
              <div className={styles.profileEmail}>{user.email}</div>
            </div>
          </div>
        )}
      </SettingItem>
      <SettingItem
        label="Recently viewed"
        description="The recipes you opened last. Your recipes are not affected."
      >
        <button
          className={`${styles.btn} ${styles.btnDanger}`}
          onClick={() => {
            loadConfirm();
            setConfirming(true);
          }}
          disabled={isDeleting}
        >
          {isDeleting ? "Deleting…" : "Delete history"}
        </button>
      </SettingItem>
      <SettingItem
        label="Sign out"
        description="Sign out of your Book Cook account."
      >
        <button className={styles.btn} onClick={() => void signOutAndClear()}>
          Sign out
        </button>
      </SettingItem>
      <SettingItem label="Danger zone" description="">
        <div className={styles.dangerZone}>
          <p className={styles.dangerTitle}>Delete account</p>
          <p className={styles.dangerDescription}>
            Permanently delete your account and all data. This cannot be undone.
          </p>
          <button
            className={`${styles.btn} ${styles.btnDanger}`}
            onClick={() =>
              toast.error("Account deletion is not yet available.")
            }
          >
            Delete account
          </button>
        </div>
      </SettingItem>
      {ConfirmDialog && (
        <ConfirmDialog
          open={confirming}
          onOpenChange={setConfirming}
          title="Delete your recently viewed history?"
          description="Your recipes are not affected."
          confirmLabel="Delete"
          onConfirm={() => deleteHistory()}
        />
      )}
    </Section>
  );
}
