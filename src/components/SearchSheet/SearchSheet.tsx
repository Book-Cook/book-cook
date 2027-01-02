import { useEffect, useId, useMemo, useRef, useState } from "react";
import { HashIcon, MagnifyingGlassIcon } from "@phosphor-icons/react";
import {
  keepPreviousData,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import Link from "next/link";
import { useSession } from "next-auth/react";

import {
  communityFrontQueryOptions,
  communitySearchQueryOptions,
  communityTagsQueryOptions,
  sharedRecipeQueryOptions,
} from "src/clientToServer/fetch/community";
import { recipeTextsQueryOptions } from "src/clientToServer/fetch/recipeTexts";
import type { Recipe } from "src/clientToServer/types";
import { collectionTitle } from "src/utils/collections";
import { recentRecipes } from "src/utils/recentRecipes";
import {
  eachOnce,
  knownIds,
  type Match,
  readAhead,
  searchOwn,
} from "./searchOwn";
import styles from "./SearchSheet.module.css";
import { communityUrl } from "../Community/communityUrl";
import { PlanThumb } from "../Plan/PlanThumb";
import { Score } from "../Rating";
import { SearchBox } from "../SearchBox";
import { Sheet } from "../Sheet/Sheet";

import { useSettled } from "../../hooks/useSettled";

const SHOWN_AT_FIRST = 5;
const TAGS_SHOWN = 3;
const SUGGESTED = 8;
// A few more than are shown, as some may be the cook's own.
const COMMUNITY_LIMIT = 12;
/** How long a shared recipe is highlighted before it is fetched, ready to open. */
const REST_MS = 80;

type Row = {
  id: string;
  title: string;
  caption?: string;
  icon: React.ReactNode;
  end?: React.ReactNode;
  /** Opens this, or else does `onSelect`. */
  href?: string;
  onSelect?: () => void;
  /** Opens this shared recipe. */
  sharedId?: string;
};

type Group = { name?: string; rows: Row[]; isWaiting?: boolean };

const ownRow = ({ recipe, ingredient }: Match): Row => ({
  id: recipe._id,
  title: recipe.title || "Untitled Recipe",
  caption: ingredient,
  icon: <PlanThumb recipe={recipe} />,
  href: `/recipes/${recipe._id}`,
});

const sharedRow = (recipe: Recipe): Row => ({
  id: recipe._id,
  title: recipe.title || "Untitled Recipe",
  caption: recipe.creatorName && `By ${recipe.creatorName}`,
  icon: <PlanThumb recipe={recipe} />,
  end: recipe.stars && <Score stars={recipe.stars} className={styles.score} />,
  href: `/community/${recipe._id}`,
  sharedId: recipe._id,
});

const tagRow = (tag: string): Row => ({
  id: `tag ${tag}`,
  title: collectionTitle(tag),
  icon: (
    <span className={styles.icon}>
      <HashIcon size={18} />
    </span>
  ),
  href: communityUrl({ tags: [tag] }),
});

const searchIcon = (
  <span className={styles.icon}>
    <MagnifyingGlassIcon size={18} />
  </span>
);

const ResultRow = ({
  row: { title, caption, icon, end, href, onSelect },
  onOpen,
  ...option
}: {
  row: Row;
  onOpen: () => void;
  id: string;
  "aria-selected": boolean;
  onPointerMove: () => void;
}) => {
  const props = {
    ...option,
    role: "option",
    tabIndex: -1,
    className: styles.row,
  };
  const content = (
    <>
      {icon}
      <span className={styles.text}>
        <span className={styles.title}>{title}</span>
        {caption && <span className={styles.caption}>{caption}</span>}
      </span>
      {end}
    </>
  );
  return href ? (
    <Link {...props} href={href} prefetch={false} onClick={onOpen}>
      {content}
    </Link>
  ) : (
    <button {...props} type="button" onClick={onSelect}>
      {content}
    </button>
  );
};

/**
 * The one search: the cook's recipes by name or ingredient, tags, and recipes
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
  const inputRef = useRef<HTMLInputElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const listId = useId();
  const [text, setText] = useState(initialText);
  const typed = text.trim();
  const canAsk = typed.length > 1;

  const { data: session, status } = useSession();
  const viewer = session?.user?.id;
  const isVisitor = status === "unauthenticated";
  const { data: downloaded, isPending } = useQuery({
    ...recipeTextsQueryOptions,
    enabled: !isVisitor,
    staleTime: Infinity,
  });
  const isDownloading = isPending && !isVisitor;
  const library = useMemo(
    () =>
      eachOnce(downloaded ?? [], viewer).sort((a, b) =>
        String(b.createdAt).localeCompare(String(a.createdAt)),
      ),
    [downloaded, viewer],
  );
  useEffect(() => readAhead(library), [library]);
  const own = useMemo(() => searchOwn(library, typed), [library, typed]);
  const [recent] = useState(recentRecipes);
  const suggested = [
    ...recent.flatMap((id) => library.find(({ _id }) => _id === id) ?? []),
    ...library.filter(({ _id }) => !recent.includes(_id)),
  ].slice(0, SUGGESTED);

  // The server is asked once typing pauses.
  const asked = useSettled(typed);
  // Both at once, so that nothing moves as the second arrives.
  const queryClient = useQueryClient();
  const { data: answer, isFetching } = useQuery({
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
  const isAsking = canAsk && (typed !== asked || isFetching);
  // While more of a word is typed, what its start found stays.
  const found =
    canAsk &&
    answer &&
    (!isAsking ||
      typed.startsWith(answer.text) ||
      answer.text.startsWith(typed))
      ? answer
      : undefined;
  // Those the cook has, or saved a copy of, are already among their own.
  const known = useMemo(() => knownIds(downloaded ?? []), [downloaded]);
  const shared = (found?.recipes ?? []).filter(({ _id }) => !known.has(_id));

  // The first, until another is chosen for what is typed now.
  const [chosen, setChosen] = useState({ typed, id: "" });
  const [allShownFor, setAllShownFor] = useState<string>();
  const isCut = own.length > SHOWN_AT_FIRST && allShownFor !== typed;
  const ownGroup: Group = {
    name: "Your recipes",
    rows: [
      ...(isCut ? own.slice(0, SHOWN_AT_FIRST) : own).map(ownRow),
      ...(isCut
        ? [
            {
              id: "all",
              title: `Show all ${own.length}`,
              icon: searchIcon,
              onSelect: () => {
                setAllShownFor(typed);
                setChosen({ typed, id: own[SHOWN_AT_FIRST].recipe._id });
              },
            },
          ]
        : []),
    ],
  };
  const searchRow: Row = {
    id: "search",
    title: `Search Community for “${typed}”`,
    icon: searchIcon,
    href: communityUrl({ search: typed }),
  };
  const sharedGroup: Group = {
    name: "Community",
    isWaiting: isAsking && !found,
    rows: [
      ...(found?.tags ?? []).map(tagRow),
      ...shared.slice(0, SHOWN_AT_FIRST).map(sharedRow),
      ...(!inCommunity && shared.length > SHOWN_AT_FIRST ? [searchRow] : []),
    ],
  };
  const unasked: Group = inCommunity
    ? { name: "Browse", rows: (front?.tags ?? []).map(tagRow) }
    : {
        name: recent.length > 0 ? "Recent" : "Newest",
        rows: suggested.map((recipe) => ownRow({ recipe })),
      };
  const isEmpty =
    !isAsking &&
    !isDownloading &&
    (typed
      ? own.length === 0 && sharedGroup.rows.length === 0
      : unasked.rows.length === 0 && !inCommunity);
  const answers = inCommunity
    ? [{ rows: isEmpty ? [] : [searchRow] }, sharedGroup, ownGroup]
    : [ownGroup, sharedGroup];
  const groups: Group[] = typed ? answers : [unasked];
  const rows = groups.flatMap((group) => group.rows);

  const chosenAt =
    chosen.typed === typed ? rows.findIndex(({ id }) => id === chosen.id) : -1;
  const activeAt = Math.max(chosenAt, 0);
  const active = rows.at(activeAt);
  const optionId = (row: Row): string =>
    `${listId} ${row.id}`.replace(/\s/g, "-");

  const sharedId = active?.sharedId;
  useEffect(() => {
    if (!sharedId) {
      return;
    }
    const timer = setTimeout(
      () => void queryClient.prefetchQuery(sharedRecipeQueryOptions(sharedId)),
      REST_MS,
    );
    return () => clearTimeout(timer);
  }, [sharedId, queryClient]);

  const move = (by: number): void => {
    const next = rows.at((activeAt + by) % rows.length);
    if (!next) {
      return;
    }
    setChosen({ typed, id: next.id });
    if (next === rows[0]) {
      // Its heading too.
      bodyRef.current?.scrollTo({ top: 0 });
    } else {
      document
        .getElementById(optionId(next))
        ?.scrollIntoView({ block: "nearest" });
    }
  };

  const onKeyDown = (event: React.KeyboardEvent): void => {
    if (event.nativeEvent.isComposing) {
      return;
    }
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      move(event.key === "ArrowDown" ? 1 : -1);
    } else if (event.key === "Enter") {
      // Or it also presses the button that focus returns to.
      event.preventDefault();
      if (window.matchMedia("(hover: none)").matches) {
        // Nothing is highlighted on a phone: this only uncovers the results.
        inputRef.current?.blur();
      } else if (active) {
        document.getElementById(optionId(active))?.click();
      }
    } else if (
      event.key.toLowerCase() === "k" &&
      (event.metaKey || event.ctrlKey)
    ) {
      event.preventDefault();
      event.stopPropagation();
      onClose();
    }
  };

  return (
    <Sheet
      open
      palette
      onOpenChange={(open) => !open && onClose()}
      title="Search"
      initialFocus={inputRef}
      bodyRef={bodyRef}
      search={
        <SearchBox
          ref={inputRef}
          plain
          // A phone only shows its keyboard for focus given during the tap.
          autoFocus
          placeholder="Search recipes, ingredients or tags"
          aria-label="Search recipes"
          role="combobox"
          aria-expanded
          aria-controls={listId}
          aria-activedescendant={active && optionId(active)}
          value={text}
          onChange={(_event, value) => {
            setText(value);
            bodyRef.current?.scrollTo({ top: 0 });
          }}
          onKeyDown={onKeyDown}
          enterKeyHint="search"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
        />
      }
    >
      <div
        id={listId}
        role="listbox"
        aria-label="Results"
        className={styles.results}
      >
        {groups.map(
          ({ name, rows: shown, isWaiting }) =>
            (shown.length > 0 || isWaiting) && (
              <div key={name ?? "first"} role="group" aria-label={name}>
                {name && (
                  <p className={styles.heading} aria-hidden="true">
                    {name}
                  </p>
                )}
                {shown.map((row) => (
                  <ResultRow
                    key={row.id}
                    row={row}
                    id={optionId(row)}
                    aria-selected={row === active}
                    onPointerMove={() =>
                      row !== active && setChosen({ typed, id: row.id })
                    }
                    onOpen={onClose}
                  />
                ))}
                {isWaiting &&
                  Array.from({ length: SHOWN_AT_FIRST }, (_, index) => (
                    <div
                      key={index}
                      className={`${styles.row} ${styles.waiting}`}
                      aria-hidden="true"
                    />
                  ))}
              </div>
            ),
        )}
      </div>
      {isEmpty && (
        <p className={styles.empty} role="status">
          {typed ? `Nothing found for “${typed}”` : "No recipes yet"}
        </p>
      )}
    </Sheet>
  );
};
