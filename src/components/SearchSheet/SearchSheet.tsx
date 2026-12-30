import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { MagnifyingGlassIcon } from "@phosphor-icons/react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/router";

import { communityQueryOptions } from "src/clientToServer/fetch/community";
import { recipeTextsQueryOptions } from "src/clientToServer/fetch/recipeTexts";
import type { Recipe } from "src/clientToServer/types";
import { searchOwn } from "./searchOwn";
import styles from "./SearchSheet.module.css";
import { PlanThumb } from "../Plan/PlanThumb";
import { SearchBox } from "../SearchBox";
import { Sheet } from "../Sheet/Sheet";

const SHOWN_AT_FIRST = 6;
const COMMUNITY_LIMIT = 50;

const Results = ({
  title,
  recipes,
  path,
  onOpen,
}: {
  title: string;
  recipes: Recipe[];
  path: "/recipes" | "/community";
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
        </Link>
      ))}
      {!showAll && recipes.length > SHOWN_AT_FIRST && (
        <button
          type="button"
          className={styles.more}
          onClick={() => setShowAll(true)}
        >
          Show all {recipes.length}
        </button>
      )}
    </section>
  );
};

/** Finds a recipe of the cook's by name or ingredient, then in Community. */
export const SearchSheet = ({ onClose }: { onClose: () => void }) => {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [text, setText] = useState("");
  const typed = text.trim();

  const { data: downloaded, isPending: isDownloading } = useQuery({
    ...recipeTextsQueryOptions,
    staleTime: Infinity,
  });
  const query = useDeferredValue(typed);
  const own = useMemo(
    () => searchOwn(downloaded ?? [], query),
    [downloaded, query],
  );

  // The server is asked once typing pauses.
  const [asked, setAsked] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => setAsked(typed), 250);
    return () => clearTimeout(timer);
  }, [typed]);
  const { data: community, isFetching } = useQuery({
    ...communityQueryOptions({ search: asked, limit: COMMUNITY_LIMIT }),
    enabled: asked.length > 1,
    placeholderData: keepPreviousData,
  });
  // The cook's own are already in the first list.
  const ownIds = new Set(downloaded?.map(({ _id }) => _id));
  const shared =
    typed.length > 1
      ? (community?.recipes ?? []).filter(({ _id }) => !ownIds.has(_id))
      : [];

  const isSettled =
    typed === query && typed === asked && !isFetching && !isDownloading;
  const isEmpty = own.length === 0 && shared.length === 0;

  const openFirst = (): void => {
    const [first] = searchOwn(downloaded ?? [], typed);
    const href = first
      ? `/recipes/${first._id}`
      : isSettled && shared[0] && `/community/${shared[0]._id}`;
    if (typed && href) {
      onClose();
      void router.push(href);
    }
  };

  return (
    <Sheet
      open
      onOpenChange={(open) => !open && onClose()}
      title="Search"
      initialFocus={inputRef}
      search={
        <SearchBox
          ref={inputRef}
          placeholder="Recipe or ingredient"
          aria-label="Search recipes"
          value={text}
          onChange={(_event, value) => setText(value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.nativeEvent.isComposing) {
              // Or it also presses the button that focus returns to.
              event.preventDefault();
              openFirst();
            }
          }}
          contentBefore={<MagnifyingGlassIcon size={16} />}
          enterKeyHint="search"
          autoComplete="off"
        />
      }
    >
      <div className={styles.results}>
        <Results
          key={`own ${query}`}
          title={query ? "Your recipes" : "Newest"}
          recipes={query ? own : own.slice(0, SHOWN_AT_FIRST)}
          path="/recipes"
          onOpen={onClose}
        />
        <Results
          key={`community ${asked}`}
          title="Community"
          recipes={shared}
          path="/community"
          onOpen={onClose}
        />
        {isEmpty && isSettled && (
          <p className={styles.empty}>
            {typed ? "Nothing found." : "No recipes yet."}
          </p>
        )}
      </div>
    </Sheet>
  );
};
