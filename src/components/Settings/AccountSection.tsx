import * as React from "react";
import { useMutation } from "@tanstack/react-query";
import { useSession } from "next-auth/react";

import styles from "./Settings.module.css";
import { Avatar } from "../Avatar";
import { Button } from "../Button";

import { useIdleImport } from "../../hooks/useIdleImport";
import { signOutAndClear } from "../../utils/appCache";
import { fetchJson } from "../../utils/fetchJson";
import { toast } from "../../utils/toast";

const loadConfirmDialog = () =>
  import("../ConfirmDialog").then((m) => m.ConfirmDialog);

export function Profile() {
  const { data: session } = useSession();
  const user = session?.user;

  return (
    <section className={styles.group}>
      <div className={styles.row}>
        <div className={styles.profile}>
          {user && (
            <>
              <Avatar
                name={user.name ?? "Account"}
                imageURL={user.image ?? undefined}
                size="md"
              />
              <div className={styles.who}>
                <div className={styles.label}>{user.name}</div>
                <div className={styles.detail}>{user.email}</div>
              </div>
            </>
          )}
        </div>
        <Button variant="secondary" onClick={() => void signOutAndClear()}>
          Sign out
        </Button>
      </div>
    </section>
  );
}

export function DeleteAccount() {
  const [ConfirmDialog, loadConfirm] = useIdleImport(loadConfirmDialog);
  const [confirming, setConfirming] = React.useState(false);
  const { mutate: deleteAccount, isPending } = useMutation({
    mutationFn: () => fetchJson("/api/user", { method: "DELETE" }),
    onSuccess: () => signOutAndClear(),
    onError: () => toast.error("Couldn't delete your account. Try again."),
  });

  return (
    <>
      <button
        type="button"
        className={styles.action}
        data-danger
        disabled={isPending}
        onClick={() => {
          loadConfirm();
          setConfirming(true);
        }}
      >
        {isPending ? "Deleting…" : "Delete account"}
      </button>
      {ConfirmDialog && (
        <ConfirmDialog
          open={confirming}
          onOpenChange={setConfirming}
          title="Delete your account?"
          description="This permanently deletes your recipes, plan and photos, including recipes you've published. It cannot be undone."
          confirmLabel="Delete account"
          onConfirm={() => deleteAccount()}
        />
      )}
    </>
  );
}
