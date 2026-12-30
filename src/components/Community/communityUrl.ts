import type { CommunityQuery, Shelf } from "src/clientToServer/fetch/community";
import { collectionTitle } from "src/utils/collections";
import { isCommunityTag } from "src/utils/communityTags";

/** The address of a list in Community; of its front page, given nothing. */
export const communityUrl = ({
  search,
  tags = [],
  sort,
  from,
}: Omit<CommunityQuery, "cook">): string => {
  const query = new URLSearchParams({
    ...(search && { search }),
    ...(tags.length > 0 && { tags: tags.join(",") }),
    ...(sort && { sort }),
    ...(from && { from }),
  }).toString();
  return query ? `/community?${query}` : "/community";
};

const TITLES = {
  following: "From cooks you follow",
  trending: "Trending",
  picks: "Picked by Book Cook",
  top: "Top rated",
  new: "New",
};

export const shelfTitle = (name: Shelf["name"]): string =>
  name in TITLES ? TITLES[name as keyof typeof TITLES] : collectionTitle(name);

export const shelfUrl = (name: Shelf["name"]) => {
  if (isCommunityTag(name)) {
    return communityUrl({ tags: [name] });
  }
  return name === "following" || name === "picks"
    ? communityUrl({ from: name })
    : communityUrl({ sort: name });
};
