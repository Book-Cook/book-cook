import { ShareNetworkIcon } from "@phosphor-icons/react";

import styles from "./RecipeTopBar.module.css";

/** Sends a link to the recipe. The same on every recipe, whoever's it is. */
export const ShareButton = ({ onShare }: { onShare: () => void }) => (
  <button
    type="button"
    className={styles.iconButton}
    aria-label="Share link"
    title="Share link"
    onClick={onShare}
  >
    <ShareNetworkIcon size={18} />
  </button>
);
