import { useQuery } from "@tanstack/react-query";

import { sharedRecipeQueryOptions } from "src/clientToServer/fetch/community";
import { Reviews } from "./Reviews";

/** Under a saved copy: the reviews of what it was copied from, if still shared. */
export const OriginalReviews = ({ id }: { id: string }) => {
  const { data } = useQuery(sharedRecipeQueryOptions(id));
  return data ? <Reviews recipe={data} /> : null;
};
