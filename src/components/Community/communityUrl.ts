import type { CommunityQuery, Shelf } from "src/clientToServer/fetch/community";
import { collectionTitle } from "src/utils/collections";
import { groupOf } from "src/utils/communityTags";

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
  forYou: "For you",
  following: "From cooks you follow",
  trending: "Trending",
  picks: "Picked by Book Cook",
  top: "Top rated",
  new: "New",
};

const isRow = (name: string): name is keyof typeof TITLES =>
  Object.hasOwn(TITLES, name);

/** As it is written within a sentence: "Thai", but "soup". */
const inSentence = (tag: string): string =>
  groupOf(tag) === "Cuisines"
    ? tag.split(" ").map(collectionTitle).join(" ")
    : tag;

export const shelfTitle = ({ name, why }: Omit<Shelf, "recipes">): string => {
  if (isRow(name)) {
    return TITLES[name];
  }
  return why
    ? `${why === "liked" ? "Because you like" : "Try something"} ${inSentence(name)}`
    : collectionTitle(name);
};

/** Where the rest are; what is chosen for the day has no more. */
export const shelfUrl = (name: Shelf["name"]): string | undefined => {
  if (!isRow(name)) {
    return communityUrl({ tags: [name] });
  }
  if (name === "forYou") {
    return undefined;
  }
  return name === "following" || name === "picks"
    ? communityUrl({ from: name })
    : communityUrl({ sort: name });
};
