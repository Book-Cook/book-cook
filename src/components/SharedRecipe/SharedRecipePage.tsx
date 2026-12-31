import { Fragment, useEffect, useState } from "react";
import {
  CaretLeftIcon,
  DotsThreeIcon,
  GitForkIcon,
  StarIcon,
} from "@phosphor-icons/react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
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
} from "src/clientToServer/fetch/community";
import type { Credit } from "src/clientToServer/types/recipes.types";
import { collectionTitle } from "src/utils/collections";
import { groupOf } from "src/utils/communityTags";
import { shortCount } from "src/utils/countOf";
import { HttpError } from "src/utils/fetchJson";
import { isOwnImage } from "src/utils/isOwnImage";
import { publicRecipePath, publicRecipeUrl } from "src/utils/publicSite";
import { sendLink } from "src/utils/sendLink";
import { toast } from "src/utils/toast";
import { Reviews } from "./Reviews";
import type { SharedRecipeActions } from "./SharedRecipeMenu";
import styles from "./SharedRecipePage.module.css";
import { Avatar } from "../Avatar";
import { BookCookMark } from "../BookCookMark";
import { Button } from "../Button";
import { communityUrl } from "../Community/communityUrl";
import { FollowButton } from "../Community/FollowButton";
import { RecipeShelf } from "../Community/RecipeShelf";
import { ErrorScreen, LoadingScreen } from "../FallbackScreens";
import { Score } from "../Rating";
import bar from "../RecipePage/RecipeTopBar.module.css";
import { ShareButton } from "../RecipePage/ShareButton";
import { SaveButton } from "../SaveButton";
import tagStyles from "../TagRow/TagRow.module.css";
import { MarkdownPreview } from "../TextEditor/MarkdownPreview";

import { useDeferredMenu } from "../../hooks/useDeferredMenu";
import { goBack } from "../../utils/appHistory";

const loadMenu = () =>
  import("./SharedRecipeMenu").then((m) => m.SharedRecipeMenu);

/** As people search for it: "Garden-Bean Chili Recipe". */
const recipeTitle = (title: string): string =>
  /\brecipe\b/i.test(title) ? title : `${title} Recipe`;

const CreditName = ({
  credit: { id, name },
  isSignedIn,
}: {
  credit: Credit;
  isSignedIn: boolean;
}) =>
  id ? (
    <Link href={isSignedIn ? `/community/${id}` : publicRecipePath(id)}>
      {name}
    </Link>
  ) : (
    <span>{name}</span>
  );

/** Whose recipe this is a version of. */
const Credits = ({
  recipe: { basedOn, original },
  isLoading,
  isSignedIn,
}: {
  recipe: SharedRecipe;
  isLoading: boolean;
  isSignedIn: boolean;
}) => (
  <p className={styles.credits}>
    <GitForkIcon size={14} aria-hidden="true" />
    <span>
      Adapted from{" "}
      {basedOn ? (
        <CreditName credit={basedOn} isSignedIn={isSignedIn} />
      ) : (
        !isLoading && "another recipe"
      )}
      {original && (
        <>
          {" · Original by "}
          <CreditName credit={original} isSignedIn={isSignedIn} />
        </>
      )}
    </span>
  </p>
);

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

const showReviews = (): void =>
  document.getElementById("reviews")?.scrollIntoView({ behavior: "smooth" });

const Actions = ({
  recipe,
  canReview,
}: {
  recipe: SharedRecipe;
  canReview: boolean;
}) => {
  const { status } = useSession();
  const save = useAddShared();
  return (
    <div className={styles.actions}>
      <SaveButton
        recipe={recipe}
        className={styles.action}
        onSave={() =>
          void (status === "authenticated"
            ? save(recipe._id)
            : signIn("google", { callbackUrl: `/community/${recipe._id}` }))
        }
      />
      {canReview && (
        <Button
          variant="secondary"
          size="lg"
          shape="pill"
          className={styles.action}
          startIcon={<StarIcon size={18} />}
          onClick={showReviews}
        >
          {recipe.myStars ? "Your review" : "Review"}
        </Button>
      )}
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
      <button type="button" className={styles.score} onClick={showReviews}>
        <Score stars={stars} showCount />
      </button>
    ),
    views > 0 && `${shortCount(views)} ${views === 1 ? "view" : "views"}`,
    adds > 0 && `${shortCount(adds)} saved`,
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
  const save = useAddShared();
  const others = data?.recipes.filter(({ _id }) => _id !== id) ?? [];
  return others.length > 0 ? (
    <RecipeShelf
      name="More like this"
      recipes={others}
      moreHref={communityUrl({ tags: [tag] })}
      onAdd={({ _id }) => void save(_id)}
    />
  ) : null;
};

/**
 * Another cook's recipe, to read and to add. Works signed out, from a link.
 * `shared` is what the server already read of it.
 */
export const SharedRecipePage = ({ shared }: { shared?: SharedRecipe }) => {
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
    dataUpdatedAt,
  } = useQuery({
    ...sharedRecipeQueryOptions(id),
    enabled: id !== "",
    // Built for anyone, so it is asked for again as this viewer.
    initialData: shared,
    initialDataUpdatedAt: 0,
    placeholderData: () => listedRecipe(queryClient, id),
  });

  const isSignedOut = status === "unauthenticated";
  const isSignedIn = status === "authenticated";
  const isViewed =
    isSignedIn &&
    !isPlaceholderData &&
    dataUpdatedAt > 0 &&
    recipe?.isOwn === false;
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
          title="This recipe isn't available"
          message="Its cook may have made it private."
        />
      ) : (
        <ErrorScreen />
      );
    }
    const { cook, creatorName, imageURL } = recipe;
    // Built for anyone: it can't say yet whether this is the viewer's own.
    const isUnknown = isSignedIn && !isPlaceholderData && dataUpdatedAt === 0;
    const canReview = !recipe.isOwn && !recipe.isUnlisted && !isUnknown;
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
          <title>{`${recipeTitle(recipe.title)} · Book Cook`}</title>
        </Head>
        <div className={styles.columns}>
          <div className={styles.photo}>
            {imageURL && imageURL !== brokenImage ? (
              <Image
                src={imageURL}
                alt={recipe.title}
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
            {recipe.isFork && (
              <Credits
                recipe={recipe}
                isLoading={isPlaceholderData}
                isSignedIn={isSignedIn}
              />
            )}
            <Actions recipe={recipe} canReview={canReview} />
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
          </div>
        </div>
        {!isPlaceholderData && !recipe.isUnlisted && !isUnknown && (
          <Reviews key={id} recipe={recipe} />
        )}
        {isSignedIn && likeness && <MoreLikeThis id={id} tag={likeness} />}
      </article>
    );
  };

  return (
    <div data-immersive className={isSignedOut ? styles.standalone : undefined}>
      <div className={`${bar.bar} ${styles.bar}`}>
        <Link
          href={isSignedOut ? "/" : "/community"}
          className={styles.back}
          onClick={(event) => {
            // Back to where they were in the list, not to the top of it.
            if (!isSignedOut && !event.metaKey && !event.ctrlKey) {
              event.preventDefault();
              goBack(router, "/community");
            }
          }}
        >
          {isSignedOut ? (
            <BookCookMark size={22} />
          ) : (
            <CaretLeftIcon size={16} />
          )}
          <span className={isSignedOut ? undefined : styles.backLabel}>
            {isSignedOut ? "Book Cook" : "Community"}
          </span>
        </Link>
        {recipe && !isGone && (
          <div className={bar.actions}>
            <ShareButton
              onShare={() =>
                void sendLink(publicRecipeUrl(id, recipe.title), recipe.title)
              }
            />
            {isSignedIn && (!recipe.isOwn || recipe.canFeature) && (
              <MoreMenu
                onReport={recipe.isOwn ? undefined : () => void report()}
                onFeature={recipe.canFeature ? () => void feature() : undefined}
                isFeatured={recipe.isFeatured}
              />
            )}
          </div>
        )}
      </div>
      {content()}
    </div>
  );
};
