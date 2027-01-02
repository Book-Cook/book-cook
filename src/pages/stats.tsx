import { useQuery } from "@tanstack/react-query";
import { useSession } from "next-auth/react";

import { ErrorScreen, Unauthorized } from "src/components/FallbackScreens";
import type { Stat } from "src/server/stats";
import { fetchJson } from "src/utils";
import styles from "../styles/Stats.module.css";

const shown = (count: number): string => count.toLocaleString("en-US");

/** How much the app is used, for the people who run it. */
export default function Stats() {
  const { status } = useSession();
  const { data, error } = useQuery({
    queryKey: ["stats"],
    queryFn: () => fetchJson<Stat[]>("/api/stats"),
    enabled: status === "authenticated",
    staleTime: 0,
    retry: false,
  });
  if (status === "unauthenticated") {
    return <Unauthorized />;
  }
  if (error && !data) {
    return <ErrorScreen title="Can’t show stats" message={error.message} />;
  }
  return (
    <div className={styles.page}>
      <h1>Stats</h1>
      {data && (
        <table className={styles.table}>
          <thead>
            <tr>
              <th scope="col">
                <span className={styles.hidden}>What</span>
              </th>
              <th scope="col">This week</th>
              <th scope="col">Last week</th>
              <th scope="col">All time</th>
            </tr>
          </thead>
          <tbody>
            {data.map(({ name, thisWeek, lastWeek, total }) => (
              <tr key={name}>
                <th scope="row">{name}</th>
                <td className={styles.now}>{shown(thisWeek)}</td>
                <td>{shown(lastWeek)}</td>
                <td>{total === undefined ? "–" : shown(total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
