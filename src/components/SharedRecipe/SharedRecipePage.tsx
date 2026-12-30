import { Fragment, useEffect, useState } from "react";
import {
  CaretLeftIcon,
  CaretRightIcon,
  CheckIcon,
  DotsThreeIcon,
  PlusIcon,
  StarIcon,
  TagIcon,
} from "@phosphor-icons/react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Head from "next/head";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/router";
import { signIn, useSession } from "next-auth/react";

import {
  COMMUNITY_KEY,
  communityMoreQueryOptions,
  listedRecipe,
  postShared,
  type SharedRecipe,
  sharedRecipeQueryOptions,
  useAddShared,
  useRateShared,
} from "src/clientToServer/fetch/community";
import { recipeTextsQueryOptions } from "src/clientToServer/fetch/recipeTexts";
import { collectionTitle } from "src/utils/collections";
import { groupOf } from "src/utils/communityTags";
import { shortCount } from "src/utils/countOf";
import { HttpError } from "src/utils/fetchJson";
import { isOwnImage } from "src/utils/isOwnImage";
import { toast } from "src/utils/toast";
import type { SharedRecipeActions } from "./SharedRecipeMenu";
import styles from "./SharedRecipePage.module.css";
import { Avatar } from "../Avatar";
import { BookCookMark } from "../BookCookMark";
import { Button } from "../Button";
import { communityUrl } from "../Community/communityUrl";
import { FollowButton } from "../Community/FollowButton";
import { RecipeShelf } from "../Community/RecipeShelf";
import { StarRating } from "../Community/StarRating";
import { ErrorScreen, LoadingScreen } from "../FallbackScreens";
import bar from "../RecipePage/RecipeTopBar.module.css";
import tagStyles from "../TagRow/TagRow.module.css";
import { MarkdownPreview } from "../TextEditor/MarkdownPreview";

import { useDeferredMenu } from "../../hooks/useDeferredMenu";
import { useIdleImport } from "../../hooks/useIdleImport";

const loadMenu = () =>
  import("./SharedRecipeMenu").then((m) => m.SharedRecipeMenu);

const MoreMenu = (actions: SharedRecipeActions) => {
  const { Menu, menuProps, triggerProps } = useDeferredMenu(loadMenu);
  return Menu ? (
    <Menu {...actions} {...menuProps} />
  ) : (
    <button
      type="button"
      className={bar.iconButton}
      aria-label="More"
      aria-haspopup="menu"
      {...triggerProps}
    >
      <DotsThreeIcon size={18} weight="bold" />
    </button>
  );
};

const loadCollections = () =>
  import("../Collections/RecipeCollections").then((m) => m.RecipeCollections);

/** Once it is in the library, how to find it again. */
const FileButton = ({ recipeId }: { recipeId: string }) => {
  // Only the recipes on the device say what it is in already.
  const { data: recipes } = useQuery({
    ...recipeTextsQueryOptions,
    enabled: false,
  });
  const recipe = recipes?.find(({ _id }) => _id === recipeId);
  const [Collections, request] = useIdleImport(loadCollections);
  const [isOpen, setIsOpen] = useState(false);
  return recipe ? (
    <>
      <Button
        variant="secondary"
        size="lg"
        className={styles.file}
        startIcon={<TagIcon size={18} />}
        onClick={() => {
          request();
          setIsOpen(true);
        }}
      >
        Tags
      </Button>
      {isOpen && Collections && (
        <Collections recipe={recipe} onClose={() => setIsOpen(false)} />
      )}
    </>
  ) : null;
};

const AddButton = ({ recipe }: { recipe: SharedRecipe }) => {
  const router = useRouter();
  const { status } = useSession();
  const add = useAddShared();
  const { mutate, isPending } = useMutation({
    mutationFn: () => add(recipe._id),
  });

  // Said at once: the copy is only waited for to open it.
  if (recipe.inLibrary || isPending) {
    return (
      <div className={styles.actions}>
        <Button
          variant="secondary"
          size="lg"
          className={styles.add}
          startIcon={
            <CheckIcon size={18} weight="bold" className={styles.check} />
          }
          endIcon={<CaretRightIcon size={14} />}
          onClick={() =>
            recipe.inLibrary && void router.push(`/recipes/${recipe.inLibrary}`)
          }
        >
          {recipe.isOwn ? "Your recipe" : "In your recipes"}
        </Button>
        {recipe.inLibrary && <FileButton recipeId={recipe.inLibrary} />}
      </div>
    );
  }
  return (
    <div className={styles.actions}>
      <Button
        variant="primary"
        size="lg"
        className={styles.add}
        startIcon={<PlusIcon size={18} weight="bold" />}
        onClick={() => {
          if (status === "authenticated") {
            mutate();
          } else {
            void signIn("google", { callbackUrl: `/community/${recipe._id}` });
          }
        }}
      >
        Add to your recipes
      </Button>
    </div>
  );
};

/** What others made of it, on one line. */
const Facts = ({
  recipe: { stars, views, adds },
  isLoading,
}: {
  recipe: SharedRecipe;
  isLoading: boolean;
}) => {
  const facts = [
    stars && (
      <span className={styles.stars}>
        <StarIcon size={14} weight="fill" aria-label="Rated" />
        {stars.average.toFixed(1)}
        <span className={styles.quiet}>({shortCount(stars.count)})</span>
      </span>
    ),
    adds > 0 && `${shortCount(adds)} added`,
    views > 0 && `${shortCount(views)} ${views === 1 ? "view" : "views"}`,
  ].filter(Boolean);
  if (facts.length === 0 && !isLoading) {
    facts.push("New");
  }
  return (
    <p className={styles.facts}>
      {facts.map((fact, index) => (
        <Fragment key={index}>
          {index > 0 && <span aria-hidden="true">·</span>}
          <span>{fact}</span>
        </Fragment>
      ))}
    </p>
  );
};

/** Lines where the recipe's text will be. */
const TextSkeleton = () => (
  <div className={styles.skeleton} aria-label="Loading" role="status">
    {[40, 85, 70, 90, 60, 40, 95, 80].map((width, index) => (
      <span key={index} style={{ width: `${width}%` }} />
    ))}
  </div>
);

/** The tag that says most about what else the reader would like. */
const LIKENESS = ["Dishes", "Cuisines", "Ingredients", "Meals"];
const mainTag = (tags: string[]): string | undefined =>
  LIKENESS.flatMap((group) => tags.filter((tag) => groupOf(tag) === group)).at(
    0,
  );

const MoreLikeThis = ({ id, tag }: { id: string; tag: string }) => {
  const { data } = useQuery(communityMoreQueryOptions(tag));
  const add = useAddShared();
  const others = data?.recipes.filter(({ _id }) => _id !== id) ?? [];
  return others.length > 0 ? (
    <RecipeShelf
      name="More like this"
      recipes={others}
      moreHref={communityUrl({ tags: [tag] })}
      onAdd={({ _id }) =>
        void add(_id).then(
          (added) => added && toast.success("Added to your recipes"),
        )
      }
    />
  ) : null;
};

/** Another cook's recipe, to read and to add. Works signed out, from a link. */
export const SharedRecipePage = () => {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { status } = useSession();
  const id = typeof router.query.id === "string" ? router.query.id : "";
  const [brokenImage, setBrokenImage] = useState<string>();
  const {
    data: recipe,
    error,
    isPending,
    isPlaceholderData,
  } = useQuery({
    ...sharedRecipeQueryOptions(id),
    enabled: id !== "",
    placeholderData: () => listedRecipe(queryClient, id),
  });

  const isSignedOut = status === "unauthenticated";
  const isSignedIn = status === "authenticated";
  const rate = useRateShared();
  const isViewed = isSignedIn && !isPlaceholderData && recipe?.isOwn === false;
  useEffect(() => {
    if (isViewed) {
      postShared(id, { action: "view" }).catch(() => undefined);
    }
  }, [id, isViewed]);

  const feature = async (): Promise<void> => {
    const isFeatured = !recipe?.isFeatured;
    try {
      await postShared(id, { action: "feature", isFeatured });
      toast.success(
        isFeatured ? "Featured in Community" : "No longer featured",
      );
      void queryClient.invalidateQueries({ queryKey: [COMMUNITY_KEY] });
    } catch {
      toast.error("Couldn't save that. Try again.");
    }
  };
  const report = async (): Promise<void> => {
    try {
      await postShared(id, { action: "report" });
      toast.success("Thanks. You won't see it again.");
      void queryClient.invalidateQueries({ queryKey: [COMMUNITY_KEY, "list"] });
      void router.push("/community");
    } catch {
      toast.error("Couldn't report that recipe. Try again.");
    }
  };

  const isGone = error instanceof HttpError && error.status < 500;
  const content = (): React.ReactNode => {
    if (isPending) {
      return <LoadingScreen />;
    }
    if (isGone || !recipe) {
      return isGone ? (
        <ErrorScreen
          title="This recipe isn't shared"
          message="Its cook may have stopped sharing it."
        />
      ) : (
        <ErrorScreen />
      );
    }
    const { cook, creatorName, imageURL } = recipe;
    const likeness = mainTag(recipe.tags);
    const canTell = isSignedIn && !isPlaceholderData && !recipe.isOwn;
    const byline = (
      <>
        <Avatar name={creatorName ?? "Cook"} size="sm" />
        <span className={styles.name}>{cook?.name ?? creatorName}</span>
      </>
    );
    return (
      <article className={styles.page}>
        <Head>
          <title>{`${recipe.title} · Book Cook`}</title>
        </Head>
        <div className={styles.columns}>
          <div className={styles.photo}>
            {imageURL && imageURL !== brokenImage ? (
              <Image
                src={imageURL}
                alt=""
                fill
                priority
                sizes="(max-width: 860px) 100vw, 520px"
                className={styles.image}
                unoptimized={!isOwnImage(imageURL)}
                referrerPolicy="no-referrer"
                onError={() => setBrokenImage(imageURL)}
              />
            ) : (
              <span className={styles.emoji} aria-hidden="true">
                {recipe.emoji || "🍲"}
              </span>
            )}
          </div>
          <div className={styles.about}>
            <h1 className={styles.title}>{recipe.title}</h1>
            <Facts recipe={recipe} isLoading={isPlaceholderData} />
            {creatorName && (
              <div className={styles.creator}>
                {cook && isSignedIn ? (
                  <Link href={`/cooks/${cook.id}`} className={styles.cook}>
                    {byline}
                  </Link>
                ) : (
                  <span className={styles.cook}>{byline}</span>
                )}
                {cook && canTell && (
                  <FollowButton
                    isQuiet
                    cook={cook.id}
                    isFollowing={recipe.isFollowing}
                  />
                )}
              </div>
            )}
            <AddButton recipe={recipe} />
            <div className={styles.text}>
              {isPlaceholderData ? (
                <TextSkeleton />
              ) : (
                <MarkdownPreview text={recipe.data} />
              )}
            </div>
            {isSignedIn && recipe.tags.length > 0 && (
              <div className={styles.tags}>
                {recipe.tags.map((tag) => (
                  <Link
                    key={tag}
                    href={communityUrl({ tags: [tag] })}
                    className={tagStyles.tag}
                  >
                    {collectionTitle(tag)}
                  </Link>
                ))}
              </div>
            )}
            {canTell && (
              <div className={styles.rating}>
                <StarRating
                  value={recipe.myStars}
                  onChange={(stars) => void rate(id, stars)}
                />
              </div>
            )}
          </div>
        </div>
        {isSignedIn && likeness && <MoreLikeThis id={id} tag={likeness} />}
      </article>
    );
  };

  return (
    <div data-immersive className={isSignedOut ? styles.standalone : undefined}>
      <div className={`${bar.bar} ${styles.bar}`}>
        <Link href={isSignedOut ? "/" : "/community"} className={styles.back}>
          {isSignedOut ? (
            <BookCookMark size={22} />
          ) : (
            <CaretLeftIcon size={16} />
          )}
          <span className={isSignedOut ? undefined : styles.backLabel}>
            {isSignedOut ? "Book Cook" : "Community"}
          </span>
        </Link>
        {recipe && isSignedIn && (!recipe.isOwn || recipe.canFeature) && (
          <div className={bar.actions}>
            <MoreMenu
              onReport={recipe.isOwn ? undefined : () => void report()}
              onFeature={recipe.canFeature ? () => void feature() : undefined}
              isFeatured={recipe.isFeatured}
            />
          </div>
        )}
      </div>
      {content()}
    </div>
  );
};
