import { CaretRightIcon, CheckIcon, PlusIcon } from "@phosphor-icons/react";
import { useMutation } from "@tanstack/react-query";
import { clsx } from "clsx";
import Link from "next/link";

import styles from "./AddRecipeButton.module.css";
import { Button } from "../Button";

/** Adds a shared recipe to the library; then it is the way to it there. */
export const AddRecipeButton = ({
  inLibrary,
  isOwn,
  onAdd,
  className,
}: {
  /** The viewer's own recipe, or the copy they added. */
  inLibrary?: string;
  isOwn?: boolean;
  onAdd: () => Promise<unknown>;
  className?: string;
}) => {
  const { mutate, isPending } = useMutation({ mutationFn: onAdd });
  // Said at once: the copy is only waited for to open it.
  return inLibrary || isPending ? (
    <Button
      {...(inLibrary && { as: Link, href: `/recipes/${inLibrary}` })}
      variant="secondary"
      size="lg"
      shape="pill"
      className={clsx(styles.button, className)}
      startIcon={<CheckIcon size={18} weight="bold" className={styles.check} />}
      endIcon={<CaretRightIcon size={14} />}
    >
      {isOwn ? "Your recipe" : "In your recipes"}
    </Button>
  ) : (
    <Button
      variant="primary"
      size="lg"
      shape="pill"
      className={clsx(styles.button, styles.add, className)}
      startIcon={<PlusIcon size={18} weight="bold" />}
      onClick={() => mutate()}
    >
      Add to your recipes
    </Button>
  );
};
