import * as React from "react";

import styles from "./Settings.module.css";
import { Button } from "../Button";

import { useDeleteSharedUser } from "../../clientToServer/delete/useDeleteSharedUser";
import { useSharedUsers } from "../../clientToServer/fetch/useSharedUsers";
import { useIdleImport } from "../../hooks/useIdleImport";
import { toast } from "../../utils/toast";

const loadConfirmDialog = () =>
  import("../ConfirmDialog").then((m) => m.ConfirmDialog);

/**
 * Accounts could once be shared with other people. Nobody new can be added, so
 * this only shows for those who still have someone to remove.
 */
export function PeopleWithAccess() {
  const { data: people = [] } = useSharedUsers();
  const { mutate: remove, isPending } = useDeleteSharedUser();
  const [ConfirmDialog, loadConfirm] = useIdleImport(loadConfirmDialog);
  const [leaving, setLeaving] = React.useState<string | null>(null);

  if (people.length === 0) {
    return null;
  }

  return (
    <section className={styles.group}>
      <div className={styles.heading}>
        <h2 className={styles.label}>People with access</h2>
        <p className={styles.detail}>
          They can see and edit your recipes and plan.
        </p>
      </div>
      {people.map((email) => (
        <div key={email} className={styles.row}>
          <span className={styles.email}>{email}</span>
          <Button
            variant="secondary"
            aria-label={`Remove ${email}`}
            disabled={isPending}
            onClick={() => {
              loadConfirm();
              setLeaving(email);
            }}
          >
            Remove
          </Button>
        </div>
      ))}
      {ConfirmDialog && (
        <ConfirmDialog
          open={leaving !== null}
          onOpenChange={(open) => !open && setLeaving(null)}
          title="Remove access?"
          description={`${leaving ?? "They"} will no longer see your recipes or plan. You can't add them back.`}
          confirmLabel="Remove"
          onConfirm={() =>
            leaving &&
            remove(leaving, {
              onError: () => toast.error("Couldn't remove them. Try again."),
            })
          }
        />
      )}
    </section>
  );
}
