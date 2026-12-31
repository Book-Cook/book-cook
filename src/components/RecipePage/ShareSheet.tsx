import { useState } from "react";
import { CheckIcon, LinkIcon, ShareNetworkIcon } from "@phosphor-icons/react";
import { useQueryClient } from "@tanstack/react-query";
import { useSession } from "next-auth/react";

import { COMMUNITY_KEY } from "src/clientToServer/fetch/community";
import { fetchJson } from "src/utils/fetchJson";
import { publicRecipeUrl } from "src/utils/publicSite";
import { toast } from "src/utils/toast";
import styles from "./ShareSheet.module.css";
import { Button } from "../Button";
import type { Recipe } from "../RecipeView";
import { Sheet } from "../Sheet/Sheet";

/** Sends the link with the phone's own share menu, or copies it. */
const LinkButton = ({ url, title }: { url: string; title: string }) => {
  const [copied, setCopied] = useState(false);
  const canSend =
    typeof navigator.share === "function" &&
    window.matchMedia("(pointer: coarse)").matches;
  const copy = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      toast.error("Couldn't copy the link.");
    }
  };
  if (canSend) {
    return (
      <Button
        size="lg"
        className={styles.link}
        startIcon={<ShareNetworkIcon size={18} />}
        // Rejects when it is closed without sending.
        onClick={() => void navigator.share({ title, url }).catch(() => {})}
      >
        Send link
      </Button>
    );
  }
  return (
    <Button
      size="lg"
      variant="secondary"
      className={styles.link}
      startIcon={copied ? <CheckIcon size={18} /> : <LinkIcon size={18} />}
      onClick={() => void copy()}
    >
      {copied ? "Copied" : "Copy link"}
    </Button>
  );
};

export const ShareSheet = ({
  recipe,
  onClose,
}: {
  recipe: Recipe;
  onClose: () => void;
}) => {
  const queryClient = useQueryClient();
  const name = useSession().data?.user?.name;
  const { _id, title, sourceUrl, copiedFrom } = recipe;
  const [isShared, setIsShared] = useState(recipe.isPublic);
  const [isSaving, setIsSaving] = useState(false);

  const share = async (next: boolean): Promise<void> => {
    const show = (isPublic: boolean): void => {
      setIsShared(isPublic);
      queryClient.setQueryData<Recipe>(
        ["recipe", _id],
        (old) => old && { ...old, isPublic },
      );
    };
    setIsSaving(true);
    try {
      await fetchJson(`/api/recipes/${_id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isPublic: next }),
      });
      show(next);
      void queryClient.invalidateQueries({ queryKey: [COMMUNITY_KEY] });
      for (const queryKey of [["recipes"], ["recipeTexts"]]) {
        void queryClient.invalidateQueries({ queryKey });
      }
    } catch {
      toast.error("Couldn't change that. Try again.");
    }
    setIsSaving(false);
  };

  const url = copiedFrom
    ? publicRecipeUrl(copiedFrom.id)
    : (sourceUrl ?? publicRecipeUrl(_id));
  const isTheirs = Boolean(copiedFrom ?? sourceUrl);

  if (isTheirs) {
    return (
      <Sheet open onOpenChange={(open) => !open && onClose()} title="Share">
        <p className={styles.note}>
          {copiedFrom
            ? `This came from ${copiedFrom.name ?? "Community"}, so the link opens their recipe.`
            : `This came from ${new URL(url).hostname.replace(/^www\./, "")}, so the link opens it there.`}
        </p>
        <LinkButton url={url} title={title} />
      </Sheet>
    );
  }

  return (
    <Sheet
      open
      onOpenChange={(open) => !open && onClose()}
      title={isShared ? "Shared" : "Only you can see this"}
    >
      <p className={styles.note} role="status">
        {isShared
          ? "It's in Community. Anyone can see it and save a copy."
          : "Share it to get a link and add it to Community, where anyone can see it and save a copy."}
        {name && ` ${isShared ? "Shown" : "It will show"} as ${name}.`}
      </p>
      {isShared ? (
        <>
          <LinkButton url={url} title={title} />
          <Button
            size="lg"
            variant="ghost"
            className={styles.link}
            disabled={isSaving}
            onClick={() => void share(false)}
          >
            Make private
          </Button>
        </>
      ) : (
        <Button
          variant="primary"
          size="lg"
          className={styles.link}
          isLoading={isSaving}
          onClick={() => void share(true)}
        >
          Share recipe
        </Button>
      )}
    </Sheet>
  );
};
