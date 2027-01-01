import * as React from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/router";

import { COMMUNITY_KEY } from "src/clientToServer/fetch/community";
import { addCookbook } from "src/clientToServer/post/addCookbook";
import { countOf } from "src/utils/countOf";
import { type CookbookRecipe, splitCookbook } from "src/utils/splitCookbook";
import { Button } from "../Button";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../Dialog";
import { Input } from "../Input";

/** Publishes a file of recipes in Community under a cookbook's name. */
export const AddCookbookDialog = ({
  onClose,
}: {
  onClose: () => void;
}): React.ReactElement => {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [name, setName] = React.useState("");
  const [recipes, setRecipes] = React.useState<CookbookRecipe[]>([]);
  const [error, setError] = React.useState<string>();
  const [sent, setSent] = React.useState<number>();
  const isSending = sent !== undefined;

  const read = async (file: File | undefined): Promise<void> => {
    const found = file ? splitCookbook(await file.text()) : [];
    setRecipes(found);
    setError(
      file && found.length === 0 ? "No recipes found in that file." : undefined,
    );
  };

  const upload = async (): Promise<void> => {
    setError(undefined);
    try {
      const id = await addCookbook(name.trim(), recipes, setSent);
      void queryClient.invalidateQueries({ queryKey: [COMMUNITY_KEY] });
      await router.push(`/cooks/${id}`);
    } catch {
      setError("Couldn't add all of it. Try again to finish.");
      setSent(undefined);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && !isSending && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add a cookbook</DialogTitle>
        </DialogHeader>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void upload();
          }}
        >
          <DialogBody>
            <DialogDescription>
              Everyone will see its recipes in Community. Only add books in the
              public domain, or that you have permission to share.
            </DialogDescription>
            <Input
              label="Name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              maxLength={100}
              disabled={isSending}
              autoFocus
              fullWidth
              autoComplete="off"
            />
            <Input
              label="Recipes"
              description="A Markdown or text file. Start each recipe with a line like “# Apple Pie”."
              type="file"
              accept=".md,.txt"
              onChange={(event) => void read(event.target.files?.[0])}
              error={error}
              disabled={isSending}
              fullWidth
            />
          </DialogBody>
          <DialogFooter>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              isLoading={isSending}
              disabled={!name.trim() || recipes.length === 0}
            >
              {isSending
                ? `Added ${sent} of ${recipes.length}`
                : recipes.length > 0
                  ? `Add ${countOf(recipes.length, "recipe")}`
                  : "Add"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
