import { useIdleImport } from "../../hooks/useIdleImport";

const loadCount = () => import("./PantryDueCount").then((m) => m.default);

/** Loads once the page is quiet; reading food is too much code to wait for. */
export const PantryDue = ({ asDot }: { asDot?: boolean }) => {
  const [Count] = useIdleImport(loadCount);
  return Count && <Count asDot={asDot} />;
};
