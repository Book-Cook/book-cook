import * as React from "react";
import { UserIcon } from "@phosphor-icons/react";
import { useMutation } from "@tanstack/react-query";
import { useSession } from "next-auth/react";

import { Section, SettingItem } from "./Settings.helpers";
import styles from "./Settings.module.css";
import { Avatar } from "../Avatar";
import { Button } from "../Button";

import { useIdleImport } from "../../hooks/useIdleImport";
import { signOutAndClear } from "../../utils/appCache";
import { fetchJson } from "../../utils/fetchJson";
import { toast } from "../../utils/toast";

const loadConfirmDialog = () =>
  import("../ConfirmDialog").then((m) => m.ConfirmDialog);

export function AccountSection(): React.ReactElement {
  const { data: session } = useSession();
  const user = session?.user;
  const [ConfirmDialog, loadConfirm] = useIdleImport(loadConfirmDialog);
  const [confirming, setConfirming] = React.useState(false);
  const { mutate: deleteAccount, isPending: isDeleting } = useMutation({
    mutationFn: () => fetchJson("/api/user", { method: "DELETE" }),
    onSuccess: () => signOutAndClear(),
    onError: () => toast.error("Couldn't delete your account. Try again."),
  });

  return (
    <Section title="Account" icon={<UserIcon />}>
      <SettingItem label="Profile" description="Your account details.">
        <div className={styles.profileRow}>
          {user && (
            <>
              <Avatar
                name={user.name ?? "Account"}
                imageURL={user.image ?? undefined}
                size="sm"
              />
              <div className={styles.profileDetails}>
                <div className={styles.profileName}>{user.name}</div>
                <div className={styles.profileEmail}>{user.email}</div>
              </div>
            </>
          )}
        </div>
      </SettingItem>
      <SettingItem
        label="Sign out"
        description="Sign out of your Book Cook account."
      >
        <Button variant="secondary" onClick={() => void signOutAndClear()}>
          Sign out
        </Button>
      </SettingItem>
      <SettingItem
        label="Delete account"
        description="Deletes your recipes, plan and photos for good."
      >
        <Button
          variant="destructive"
          onClick={() => {
            loadConfirm();
            setConfirming(true);
          }}
          disabled={isDeleting}
        >
          {isDeleting ? "Deleting…" : "Delete account"}
        </Button>
      </SettingItem>
      {ConfirmDialog && (
        <ConfirmDialog
          open={confirming}
          onOpenChange={setConfirming}
          title="Delete your account?"
          description="This permanently deletes your recipes, plan and photos. People you share with lose them too. It cannot be undone."
          confirmLabel="Delete account"
          onConfirm={() => deleteAccount()}
        />
      )}
    </Section>
  );
}
