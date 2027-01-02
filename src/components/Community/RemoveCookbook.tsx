import * as React from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/router";

import { COMMUNITY_KEY, cookUrl } from "src/clientToServer/fetch/community";
import { fetchJson } from "src/utils";
import { toast } from "src/utils/toast";
import { Button } from "../Button";

import { useIdleImport } from "../../hooks/useIdleImport";

const loadConfirmDialog = () =>
  import("../ConfirmDialog").then((m) => m.ConfirmDialog);

/** Takes a cookbook and its recipes out of Community, once confirmed. */
export const RemoveCookbook = ({
  id,
  name,
}: {
  id: string;
  name: string;
}): React.ReactElement => {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [ConfirmDialog, loadConfirm] = useIdleImport(loadConfirmDialog);
  const [isConfirming, setIsConfirming] = React.useState(false);
  const { mutate: remove, isPending } = useMutation({
    mutationFn: () => fetchJson(cookUrl(id), { method: "DELETE" }),
    onSuccess: async () => {
      await router.replace("/community");
      void queryClient.invalidateQueries({ queryKey: [COMMUNITY_KEY] });
    },
    onError: () => toast.error("Couldn't remove it. Try again."),
  });

  return (
    <>
      <Button
        variant="secondary"
        isLoading={isPending}
        onClick={() => {
          loadConfirm();
          setIsConfirming(true);
        }}
      >
        Remove
      </Button>
      {ConfirmDialog && (
        <ConfirmDialog
          open={isConfirming}
          onOpenChange={setIsConfirming}
          title={`Remove ${name}?`}
          description="This permanently deletes its recipes from Community. Copies people saved stay in their recipes."
          confirmLabel="Remove"
          onConfirm={() => remove()}
        />
      )}
    </>
  );
};
