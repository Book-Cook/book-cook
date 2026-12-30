import { useState } from "react";
import { FolderIcon } from "@phosphor-icons/react";
import { clsx } from "clsx";
import Image from "next/image";
import Link from "next/link";

import {
  type Collection,
  collectionTitle,
  type Cover,
} from "src/utils/collections";
import styles from "./CollectionCard.module.css";
import card from "../RecipeCard/RecipeCard.module.css";
import { BodyText, MetaLabel } from "../Typography";

import { isOwnImage } from "../../utils/isOwnImage";

const CoverPhoto = ({ imageURL, emoji }: Cover) => {
  const [isBroken, setIsBroken] = useState(false);
  return (
    <span className={styles.cover}>
      {imageURL && !isBroken ? (
        <Image
          src={imageURL}
          alt=""
          fill
          sizes="(max-width: 720px) 50vw, 320px"
          className={card.mediaImage}
          unoptimized={!isOwnImage(imageURL)}
          referrerPolicy="no-referrer"
          onError={() => setIsBroken(true)}
        />
      ) : (
        <span className={styles.emoji}>{(emoji ?? "") || "🍲"}</span>
      )}
    </span>
  );
};

/** A collection, by what is in it. */
export const CollectionCard = ({ name, count, covers }: Collection) => (
  <Link
    href={{ pathname: "/recipes", query: { collection: name } }}
    className={clsx(card.card, card.interactive)}
  >
    <span className={clsx(card.media, styles.covers)} aria-hidden="true">
      {covers.length === 0 && (
        <span className={styles.cover}>
          <FolderIcon size={32} className={styles.folder} />
        </span>
      )}
      {covers.map((cover, index) => (
        <CoverPhoto key={`${index} ${cover.imageURL ?? ""}`} {...cover} />
      ))}
    </span>
    <span className={card.body}>
      <BodyText as="h2" className={card.title}>
        {collectionTitle(name)}
      </BodyText>
      <MetaLabel as="span" className={card.meta}>
        {count || "No"} {count === 1 ? "recipe" : "recipes"}
      </MetaLabel>
    </span>
  </Link>
);
