import { queryOptions, useQuery } from "@tanstack/react-query";

import { fetchAllTags } from "./fetchAllTags";

export const allTagsQueryOptions = queryOptions({
  queryKey: ["allTags"],
  queryFn: fetchAllTags,
});

export function useFetchAllTags() {
  const { data: availableTags = [], isLoading: isTagsLoading } =
    useQuery(allTagsQueryOptions);

  return { availableTags, isTagsLoading };
}
