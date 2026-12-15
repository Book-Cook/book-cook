import * as React from "react";
import { LinkIcon } from "@phosphor-icons/react";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/router";

import { Button } from "../Button";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../Dialog";
import { Input } from "../Input";

import {
  importRecipe,
  RecipeImportError,
} from "../../clientToServer/post/importRecipe";
import { findUrl } from "../../utils/recipeImportLinks";

export type ImportRecipeDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Starts importing this link as soon as the dialog opens. */
  initialUrl?: string;
};

/** Accepts "example.com/recipe" as well as full links. */
const toLink = (text: string) => {
  const trimmed = text.trim();
  return trimmed ? (findUrl(trimmed) ?? findUrl(`https://${trimmed}`)) : null;
};

export const ImportRecipeDialog = ({
  open,
  onOpenChange,
  initialUrl,
}: ImportRecipeDialogProps) => {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [url, setUrl] = React.useState(initialUrl ?? "");
  const [error, setError] = React.useState<string>();
  const [pending, setPending] = React.useState(false);

  const run = async (text: string) => {
    const link = toLink(text);
    if (!link) {
      setError("Paste a link to a recipe page.");
      return;
    }
    setError(undefined);
    setPending(true);
    try {
      const { recipeId } = await importRecipe({ url: link });
      void queryClient.invalidateQueries({ queryKey: ["recipes"] });
      void queryClient.invalidateQueries({ queryKey: ["allTags"] });
      onOpenChange(false);
      await router.push(`/recipes/${recipeId}`);
    } catch (caught) {
      setError(
        caught instanceof RecipeImportError
          ? caught.message
          : "Import failed. Try again.",
      );
    } finally {
      setPending(false);
    }
  };

  // A pasted or shared link imports straight away.
  const startedRef = React.useRef(false);
  React.useEffect(() => {
    if (open && initialUrl && !startedRef.current) {
      startedRef.current = true;
      void run(initialUrl);
    }
    // Runs once per link; `run` is recreated every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialUrl]);

  return (
    <Dialog open={open} onOpenChange={(next) => !pending && onOpenChange(next)}>
      <DialogContent size="sm" aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>Import from link</DialogTitle>
        </DialogHeader>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void run(url);
          }}
        >
          <DialogBody>
            <Input
              aria-label="Recipe link"
              placeholder="Paste a recipe link"
              startIcon={<LinkIcon size={16} />}
              value={url}
              onChange={(event) => {
                setUrl(event.target.value);
                setError(undefined);
              }}
              error={error}
              disabled={pending}
              autoFocus
              fullWidth
              inputMode="url"
              autoComplete="off"
              spellCheck={false}
            />
          </DialogBody>
          <DialogFooter>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              isLoading={pending}
              disabled={!url.trim()}
            >
              {pending ? "Importing" : "Import"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
