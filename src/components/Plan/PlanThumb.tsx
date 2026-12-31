import { NoteIcon } from "@phosphor-icons/react";
import Image from "next/image";

import styles from "./Plan.module.css";
import type { PlannedRecipe } from "./planApi";

import { useRecipePhoto } from "../../hooks/useRecipePhoto";

/** The recipe's photo; its emoji only when there is no photo or it fails. */
export const PlanThumb = ({
  recipe,
  note = false,
}: {
  recipe?: PlannedRecipe | null;
  note?: boolean;
}) => {
  const photo = useRecipePhoto(recipe?.imageURL);
  const emoji = (recipe?.emoji ?? "") || "🍲";
  if (photo) {
    return (
      <span className={styles.thumb}>
        <Image
          {...photo}
          alt=""
          width={40}
          height={40}
          draggable={false}
          // A moved entry is drawn afresh; without this its photo blinks.
          decoding="sync"
          className={styles.thumbImage}
        />
      </span>
    );
  }
  return (
    <span className={styles.thumb} aria-hidden="true">
      {note ? <NoteIcon size={20} /> : emoji}
    </span>
  );
};
