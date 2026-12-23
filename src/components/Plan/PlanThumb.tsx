import { useState } from "react";
import { NoteIcon } from "@phosphor-icons/react";
import Image from "next/image";

import styles from "./Plan.module.css";
import type { PlannedRecipe } from "./planApi";

import { isOwnImage } from "../../utils/isOwnImage";

/** The recipe's photo; its emoji only when there is no photo or it fails. */
export const PlanThumb = ({
  recipe,
  note = false,
}: {
  recipe?: PlannedRecipe | null;
  note?: boolean;
}) => {
  const [broken, setBroken] = useState<string>();
  const image = recipe?.imageURL;
  const emoji = (recipe?.emoji ?? "") || "🍲";
  if (image && broken !== image) {
    return (
      <span className={styles.thumb}>
        <Image
          src={image}
          alt=""
          width={40}
          height={40}
          draggable={false}
          // A moved entry is drawn afresh; without this its photo blinks.
          decoding="sync"
          className={styles.thumbImage}
          unoptimized={!isOwnImage(image)}
          referrerPolicy="no-referrer"
          onError={() => setBroken(image)}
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
