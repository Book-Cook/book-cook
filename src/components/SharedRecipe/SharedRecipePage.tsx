import { useEffect, useState } from "react";
import {
  CaretLeftIcon,
  CheckIcon,
  DotsThreeIcon,
  PlusIcon,
  StarIcon,
  TagIcon,
} from "@phosphor-icons/react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Head from "next/head";
import Link from "next/link";
import { useRouter } from "next/router";
import { signIn, useSession } from "next-auth/react";

import {
  COMMUNITY_KEY,
  communityMoreQueryOptions,
  postShared,
  type SharedRecipe,
  sharedRecipeQueryOptions,
  useAddShared,
  useRateShared,
} from "src/clientToServer/fetch/community";
import { recipeTextsQueryOptions } from "src/clientToServer/fetch/recipeTexts";
import { collectionTitle } from "src/utils/collections";
import { type CommunityTag, groupOf } from "src/utils/communityTags";
import { countOf } from "src/utils/countOf";
import { HttpError } from "src/utils/fetchJson";
import { toast } from "src/utils/toast";
import type { SharedRecipeActions } from "./SharedRecipeMenu";
import styles from "./SharedRecipePage.module.css";
import { BookCookMark } from "../BookCookMark";
import { Button } from "../Button";
import { communityUrl } from "../Community/communityUrl";
import { FollowButton } from "../Community/FollowButton";
import { RecipeShelf } from "../Community/RecipeShelf";
import { StarRating } from "../Community/StarRating";
import { ErrorScreen, LoadingScreen } from "../FallbackScreens";
import bar from "../RecipePage/RecipeTopBar.module.css";
import cover from "../RecipeView/RecipeHeader/RecipeCoverUpload/RecipeCoverUpload.module.css";
import emojiStyles from "../RecipeView/RecipeHeader/RecipeEmoji/RecipeEmoji.module.css";
import header from "../RecipeView/RecipeHeader/RecipeHeader.module.css";
import view from "../RecipeView/RecipeView.module.css";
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
        className={styles.add}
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

  if (recipe.inLibrary) {
    return (
      <div className={styles.added}>
        <Button
          variant="secondary"
          size="lg"
          className={styles.add}
          startIcon={<CheckIcon size={18} />}
          onClick={() => void router.push(`/recipes/${recipe.inLibrary}`)}
        >
          {recipe.inLibrary === recipe._id
            ? "Open your recipe"
            : "Open in your recipes"}
        </Button>
        <FileButton recipeId={recipe.inLibrary} />
      </div>
    );
  }
  return (
    <Button
      variant="primary"
      size="lg"
      className={styles.add}
      startIcon={<PlusIcon size={18} />}
      disabled={isPending}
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
  );
};

/** What others made of it. */
const Counts = ({
  recipe: { stars, views, adds },
}: {
  recipe: SharedRecipe;
}) =>
  stars || views > 0 || adds > 0 ? (
    <p className={styles.counts}>
      {stars && (
        <span className={styles.stars}>
          <StarIcon size={14} weight="fill" aria-label="Rated" />
          {stars.average.toFixed(1)} ({stars.count.toLocaleString("en")})
        </span>
      )}
      {views > 0 && <span>{countOf(views, "view")}</span>}
      {adds > 0 && <span>{adds.toLocaleString("en")} added</span>}
    </p>
  ) : null;

/** The tag that says most about what else the reader would like. */
const LIKENESS = ["Dishes", "Cuisines", "Ingredients", "Meals"];
const mainTag = (tags: CommunityTag[]): CommunityTag | undefined =>
  LIKENESS.flatMap((group) => tags.filter((tag) => groupOf(tag) === group)).at(
    0,
  );

const MoreLikeThis = ({ id, tag }: { id: string; tag: CommunityTag }) => {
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
  } = useQuery({ ...sharedRecipeQueryOptions(id), enabled: id !== "" });

  const isSignedOut = status === "unauthenticated";
  const isSignedIn = status === "authenticated";
  const rate = useRateShared();
  const isViewed = isSignedIn && recipe?.isOwn === false;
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
    const { cook } = recipe;
    const likeness = mainTag(recipe.tags);
    const hasPhoto = recipe.imageURL && recipe.imageURL !== brokenImage;
    return (
      <article className={view.container}>
        <Head>
          <title>{`${recipe.title} · Book Cook`}</title>
        </Head>
        <header className={header.header}>
          {hasPhoto && (
            <div className={`${cover.root} ${cover.hasCover}`}>
              <img
                src={recipe.imageURL}
                alt=""
                className={cover.cover}
                referrerPolicy="no-referrer"
                onError={() => setBrokenImage(recipe.imageURL)}
              />
            </div>
          )}
          <div className={header.main}>
            {!hasPhoto && (
              <div className={emojiStyles.emoji} aria-hidden="true">
                {recipe.emoji || "🍲"}
              </div>
            )}
            <h1 className={`${header.title} ${styles.title}`}>
              {recipe.title}
            </h1>
            <div className={styles.about}>
              {recipe.creatorName && (
                <div className={styles.creator}>
                  <span>
                    By{" "}
                    {cook && isSignedIn ? (
                      <Link href={`/cooks/${cook.id}`} className={styles.cook}>
                        {cook.name}
                      </Link>
                    ) : (
                      recipe.creatorName
                    )}
                  </span>
                  {cook && isSignedIn && !recipe.isOwn && (
                    <FollowButton
                      isQuiet
                      cook={cook.id}
                      isFollowing={recipe.isFollowing}
                    />
                  )}
                </div>
              )}
              <Counts recipe={recipe} />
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
              <AddButton recipe={recipe} />
            </div>
          </div>
        </header>
        <div className={view.content}>
          <MarkdownPreview text={recipe.data} />
          {isSignedIn && (
            <div className={styles.after}>
              {!recipe.isOwn && (
                <StarRating
                  value={recipe.myStars}
                  onChange={(stars) => void rate(id, stars)}
                />
              )}
              {likeness && <MoreLikeThis id={id} tag={likeness} />}
            </div>
          )}
        </div>
      </article>
    );
  };

  return (
    <div className={isSignedOut ? styles.standalone : undefined}>
      <div className={bar.bar}>
        <Link href={isSignedOut ? "/" : "/community"} className={styles.back}>
          {isSignedOut ? (
            <BookCookMark size={22} />
          ) : (
            <CaretLeftIcon size={16} />
          )}
          {isSignedOut ? "Book Cook" : "Community"}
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
