import { useState } from "react";
import { useRouter } from "next/router";
import { useSession } from "next-auth/react";

import { HttpError } from "src/utils/fetchJson";
import { toast } from "src/utils/toast";
import styles from "./PublishSheet.module.css";
import { useRecipeAccess } from "./useRecipeAccess";
import { Button } from "../Button";
import { PlanThumb } from "../Plan/PlanThumb";
import type { Recipe } from "../RecipeView";
import { Sheet } from "../Sheet/Sheet";

const UNCHANGED = "Change the ingredients or steps to publish your version.";

/** Puts a recipe in Community, or takes it out. Links are `ShareButton`'s. */
export const PublishSheet = ({
  recipe,
  onSave,
  onClose,
}: {
  recipe: Recipe;
  /** Saves what was just typed. */
  onSave: () => Promise<void>;
  onClose: () => void;
}) => {
  const router = useRouter();
  const name = useSession().data?.user?.name;
  const setAccess = useRecipeAccess();
  const [isSaving, setIsSaving] = useState(false);
  const { _id, title, isPublic, copiedFrom, isChanged } = recipe;
  // A copy is only the cook's to publish once it says something new.
  const isUnchanged = Boolean(copiedFrom) && isChanged === false && !isPublic;
  const byline = [
    name,
    copiedFrom && `Adapted from ${copiedFrom.name ?? "Community"}`,
  ]
    .filter(Boolean)
    .join(" · ");

  const publish = async (next: boolean): Promise<void> => {
    setIsSaving(true);
    try {
      await onSave();
      await setAccess(_id, { isPublic: next });
      if (!next) {
        toast.success("Unpublished. Only you can see it.");
        onClose();
      }
    } catch (error) {
      toast.error(
        next && error instanceof HttpError && error.status === 403
          ? UNCHANGED
          : "Couldn't change that. Try again.",
      );
    }
    setIsSaving(false);
  };

  return (
    <Sheet
      open
      onOpenChange={(open) => !open && onClose()}
      title={isPublic ? "Published" : "Publish to Community"}
    >
      <div className={styles.preview}>
        <PlanThumb recipe={recipe} />
        <span className={styles.about}>
          <span className={styles.name}>{title || "Untitled"}</span>
          {byline && <span className={styles.byline}>{byline}</span>}
        </span>
      </div>
      <p className={styles.note} role="status">
        {isUnchanged
          ? UNCHANGED
          : isPublic
            ? "It's in Community. Your edits show there too."
            : "Anyone can find it, save a copy and review it. You can unpublish it anytime."}
      </p>
      {isPublic ? (
        <>
          <Button
            variant="secondary"
            size="lg"
            className={styles.action}
            onClick={() => void router.push(`/community/${_id}`)}
          >
            View in Community
          </Button>
          <Button
            variant="ghost"
            size="lg"
            className={styles.action}
            disabled={isSaving}
            onClick={() => void publish(false)}
          >
            Unpublish
          </Button>
        </>
      ) : (
        !isUnchanged && (
          <Button
            variant="primary"
            size="lg"
            className={styles.action}
            isLoading={isSaving}
            onClick={() => void publish(true)}
          >
            Publish
          </Button>
        )
      )}
    </Sheet>
  );
};
