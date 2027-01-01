import { useDeferredValue, useMemo, useRef, useState } from "react";
import {
  keepPreviousData,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/router";
import { useSession } from "next-auth/react";

import {
  communityFrontQueryOptions,
  communitySearchQueryOptions,
  communityTagsQueryOptions,
} from "src/clientToServer/fetch/community";
import { recipeTextsQueryOptions } from "src/clientToServer/fetch/recipeTexts";
import type { Recipe } from "src/clientToServer/types";
import { collectionTitle } from "src/utils/collections";
import { eachOnce, knownIds, searchOwn } from "./searchOwn";
import styles from "./SearchSheet.module.css";
import { Button } from "../Button";
import { communityUrl } from "../Community/communityUrl";
import { PlanThumb } from "../Plan/PlanThumb";
import { Score } from "../Rating";
import { SearchBox } from "../SearchBox";
import { Sheet } from "../Sheet/Sheet";
import tagStyles from "../TagRow/TagRow.module.css";

import { useSettled } from "../../hooks/useSettled";

const SHOWN_AT_FIRST = 6;
// A few more than are shown, as some may be the cook's own.
const COMMUNITY_LIMIT = 12;

const Results = ({
  title,
  recipes,
  path,
  moreHref,
  onOpen,
}: {
  title: string;
  recipes: Recipe[];
  path: "/recipes" | "/community";
  /** Where the rest are, when they are not here. */
  moreHref?: string;
  onOpen: () => void;
}) => {
  const [showAll, setShowAll] = useState(false);
  if (recipes.length === 0) {
    return null;
  }
  return (
    <section>
      <h3 className={styles.heading}>{title}</h3>
      {(showAll ? recipes : recipes.slice(0, SHOWN_AT_FIRST)).map((recipe) => (
        <Link
          key={recipe._id}
          href={`${path}/${recipe._id}`}
          className={styles.row}
          onClick={onOpen}
        >
          <PlanThumb recipe={recipe} />
          <span className={styles.text}>
            <span className={styles.title}>
              {recipe.title || "Untitled Recipe"}
            </span>
            {recipe.creatorName && (
              <span className={styles.creator}>By {recipe.creatorName}</span>
            )}
          </span>
          {recipe.stars && (
            <Score stars={recipe.stars} className={styles.score} />
          )}
        </Link>
      ))}
      {!showAll && recipes.length > SHOWN_AT_FIRST && (
        <Button
          variant="ghost"
          className={styles.more}
          {...(moreHref
            ? { as: Link, href: moreHref, onClick: onOpen }
            : { onClick: () => setShowAll(true) })}
        >
          {moreHref ? "See all in Community" : `Show all ${recipes.length}`}
        </Button>
      )}
    </section>
  );
};

const Tag = ({ tag, onOpen }: { tag: string; onOpen: () => void }) => (
  <Link
    href={communityUrl({ tags: [tag] })}
    className={tagStyles.tag}
    onClick={onOpen}
  >
    <span className={tagStyles.tagName}>{collectionTitle(tag)}</span>
  </Link>
);

const TAGS_SHOWN = 6;

/**
 * The one search: tags, the cook's recipes by name or ingredient, and those
 * shared in Community, which come first when searching from there.
 */
export const SearchSheet = ({
  inCommunity = false,
  initialText = "",
  onClose,
}: {
  inCommunity?: boolean;
  initialText?: string;
  onClose: () => void;
}) => {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [text, setText] = useState(initialText);
  const typed = text.trim();

  const { data: downloaded, isPending: isDownloading } = useQuery({
    ...recipeTextsQueryOptions,
    staleTime: Infinity,
  });
  const viewer = useSession().data?.user?.id;
  const library = useMemo(
    () => eachOnce(downloaded ?? [], viewer),
    [downloaded, viewer],
  );
  // The server is asked once typing pauses.
  const asked = useSettled(typed);
  // Both at once, so that nothing moves as the second arrives.
  const queryClient = useQueryClient();
  const { data: found, isFetching } = useQuery({
    queryKey: ["search", asked],
    queryFn: async () => {
      const [tags, { recipes }] = await Promise.all([
        queryClient.fetchQuery(communityTagsQueryOptions(asked)),
        queryClient.fetchQuery(
          communitySearchQueryOptions(asked, COMMUNITY_LIMIT),
        ),
      ]);
      return { text: asked, tags: tags.slice(0, TAGS_SHOWN), recipes };
    },
    enabled: asked.length > 1,
    placeholderData: keepPreviousData,
    staleTime: 60 * 1000,
  });
  const { data: front } = useQuery({
    ...communityFrontQueryOptions,
    enabled: inCommunity,
  });
  const tags =
    (typed.length > 1 ? found?.tags : typed ? [] : front?.tags) ?? [];

  // Under the shared ones, the cook's own wait for them.
  const query = useDeferredValue(
    inCommunity && typed ? (found?.text ?? "") : typed,
  );
  const own = useMemo(() => searchOwn(library, query), [library, query]);
  // Those the cook has, or saved a copy of, are already in the first list.
  const known = knownIds(downloaded ?? []);
  const shared =
    typed.length > 1
      ? (found?.recipes ?? []).filter(({ _id }) => !known.has(_id))
      : [];

  const isSettled =
    (inCommunity || typed === query) &&
    typed === asked &&
    !isFetching &&
    !isDownloading;
  const isEmpty = own.length === 0 && shared.length === 0 && tags.length === 0;

  const submit = (): void => {
    const [first] = inCommunity ? [] : searchOwn(library, typed);
    if (typed) {
      onClose();
      void router.push(
        first ? `/recipes/${first._id}` : communityUrl({ search: typed }),
      );
    }
  };

  const ownResults = (
    <Results
      key={`own ${query}`}
      title={query ? "Your recipes" : "Newest"}
      recipes={query ? own : own.slice(0, SHOWN_AT_FIRST)}
      path="/recipes"
      onOpen={onClose}
    />
  );
  const tagResults = tags.length > 0 && (
    <section key="tags">
      <h3 className={styles.heading}>{typed ? "Tags" : "Browse"}</h3>
      <div className={tagStyles.group}>
        {tags.map((tag) => (
          <Tag key={tag} tag={tag} onOpen={onClose} />
        ))}
      </div>
    </section>
  );
  const sharedResults = (
    <Results
      key={`community ${asked}`}
      title="Community"
      recipes={shared}
      path="/community"
      moreHref={communityUrl({ search: asked })}
      onOpen={onClose}
    />
  );

  return (
    <Sheet
      open
      onOpenChange={(open) => !open && onClose()}
      title="Search"
      initialFocus={inputRef}
      search={
        <SearchBox
          ref={inputRef}
          placeholder="Recipes, ingredients or tags"
          aria-label="Search recipes"
          value={text}
          onChange={(_event, value) => setText(value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.nativeEvent.isComposing) {
              // Or it also presses the button that focus returns to.
              event.preventDefault();
              submit();
            }
          }}
          enterKeyHint="search"
          autoComplete="off"
        />
      }
    >
      <div className={styles.results}>
        {inCommunity
          ? [tagResults, sharedResults, query && ownResults]
          : [ownResults, tagResults, sharedResults]}
        {isEmpty && isSettled && (
          <p className={styles.empty}>
            {typed ? "Nothing found." : "No recipes yet."}
          </p>
        )}
      </div>
    </Sheet>
  );
};
