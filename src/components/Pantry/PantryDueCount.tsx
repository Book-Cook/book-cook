import { useSession } from "next-auth/react";

import styles from "./PantryDue.module.css";
import { useDueSoon } from "./useDueSoon";

/** How much in the pantry needs using soon; nothing when nothing does. */
const PantryDueCount = ({ asDot = false }: { asDot?: boolean }) => {
  const signedIn = useSession().status === "authenticated";
  const count = useDueSoon(signedIn).length;
  if (!signedIn || count === 0) {
    return null;
  }
  return asDot ? (
    <span className={styles.dot} />
  ) : (
    <span title="To use up soon">
      {count}
      <span className={styles.hidden}> to use up soon</span>
    </span>
  );
};

export default PantryDueCount;
