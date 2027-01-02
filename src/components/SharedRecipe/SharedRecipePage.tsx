import { Fragment, useEffect, useState } from "react";
import {
  CaretLeftIcon,
  DotsThreeIcon,
  GitForkIcon,
  StarIcon,
} from "@phosphor-icons/react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { clsx } from "clsx";
import Head from "next/head";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/router";
import { useSession } from "next-auth/react";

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
import { groupOf } from "src/utils/communityTags";
import { shortCount } from "src/utils/countOf";
import { HttpError } from "src/utils/fetchJson";
import { photoSource } from "src/utils/photos";
import { publicRecipeUrl } from "src/utils/publicSite";
import { sendLink } from "src/utils/sendLink";
import { toast } from "src/utils/toast";
import { Reviews } from "./Reviews";
import type { SharedRecipeActions } from "./SharedRecipeMenu";
import styles from "./SharedRecipePage.module.css";
import { Avatar } from "../Avatar";
import { BackLink } from "../BackLink";
import { Button } from "../Button";
import { communityUrl } from "../Community/communityUrl";
import { FollowButton } from "../Community/FollowButton";
import { RecipeShelf } from "../Community/RecipeShelf";
import { ErrorScreen, LoadingScreen } from "../FallbackScreens";
import { Score } from "../Rating";
import bar from "../RecipePage/RecipeTopBar.module.css";
import { ShareButton } from "../RecipePage/ShareButton";
import cover from "../RecipeView/RecipeHeader/RecipeCoverUpload/RecipeCoverUpload.module.css";
import emojiStyles from "../RecipeView/RecipeHeader/RecipeEmoji/RecipeEmoji.module.css";
import header from "../RecipeView/RecipeHeader/RecipeHeader.module.css";
import { RecipeTags } from "../RecipeView/RecipeHeader/RecipeTags";
import layout from "../RecipeView/RecipeView.module.css";
import { SaveButton } from "../SaveButton";
import { MarkdownPreview } from "../TextEditor/MarkdownPreview";

import { useDeferredMenu } from "../../hooks/useDeferredMenu";
import { goBack } from "../../utils/appHistory";

const loadMenu = () =>
  import("./SharedRecipeMenu").then((m) => m.SharedRecipeMenu);

/** As people search for it: "Garden-Bean Chili Recipe". */
const recipeTitle = (title: string): string =>
  /\brecipe\b/i.test(title) ? title : `${title} Recipe`;

const CreditName = ({ credit: { id, name } }: { credit: Credit }) =>
  id ? <Link href={`/community/${id}`}>{name}</Link> : <span>{name}</span>;

/** Whose recipe this is a version of. */
const Credits = ({
  recipe: { basedOn, original },
  isLoading,
}: {
  recipe: SharedRecipe;
  isLoading: boolean;
}) => (
  <p className={styles.credits}>
    <GitForkIcon size={14} aria-hidden="true" />
    <span>
      Adapted from{" "}
      {basedOn ? (
        <CreditName credit={basedOn} />
      ) : (
        !isLoading && "another recipe"
      )}
      {original && (
        <>
          {" · Original by "}
          <CreditName credit={original} />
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
  const save = useAddShared();
  return (
    <div className={header.actions}>
      <SaveButton
        recipe={recipe}
        className={header.action}
        onSave={() => void save(recipe._id)}
      />
      {canReview && (
        <Button
          variant="secondary"
          size="lg"
          className={header.action}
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
      goBack(router, "/community");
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
    const photo = imageURL !== brokenImage && imageURL;
    // Built for anyone: it can't say yet whether this is the viewer's own.
    const isUnknown = isSignedIn && !isPlaceholderData && dataUpdatedAt === 0;
    const canReview = !recipe.isOwn && !recipe.isUnlisted && !isUnknown;
    const likeness = mainTag(recipe.tags);
    const canFollow =
      status !== "loading" && !isPlaceholderData && !recipe.isOwn;
    const byline = (
      <>
        <Avatar name={creatorName ?? "Cook"} size="sm" />
        <span className={styles.name}>{cook?.name ?? creatorName}</span>
      </>
    );
    return (
      <article className={layout.container}>
        <Head>
          <title>{`${recipeTitle(recipe.title)} · Book Cook`}</title>
          <link
            key="canonical"
            rel="canonical"
            href={publicRecipeUrl(id, recipe.title)}
          />
        </Head>
        <header className={header.header}>
          {photo && (
            <div className={clsx(cover.root, cover.hasCover)}>
              <div className={clsx(cover.cover, styles.photo)}>
                <Image
                  src={photo}
                  alt={recipe.title}
                  fill
                  priority
                  sizes="(max-width: 720px) 100vw, 704px"
                  className={styles.image}
                  {...photoSource(photo)}
                  referrerPolicy="no-referrer"
                  onError={() => setBrokenImage(photo)}
                />
              </div>
            </div>
          )}
          <div className={header.main}>
            {!photo && (
              <span className={emojiStyles.emoji} aria-hidden="true">
                {recipe.emoji || "🍲"}
              </span>
            )}
            <h1 className={header.title}>{recipe.title}</h1>
            <div className={header.properties}>
              <Facts recipe={recipe} isLoading={isPlaceholderData} />
              {recipe.tags.length > 0 && (
                <RecipeTags
                  tags={recipe.tags}
                  hrefOf={(tag) => communityUrl({ tags: [tag] })}
                />
              )}
              {creatorName && (
                <div className={styles.creator}>
                  {cook ? (
                    <Link href={`/cooks/${cook.id}`} className={styles.cook}>
                      {byline}
                    </Link>
                  ) : (
                    <span className={styles.cook}>{byline}</span>
                  )}
                  {cook && canFollow && (
                    <FollowButton
                      isQuiet
                      cook={cook.id}
                      isFollowing={recipe.isFollowing}
                    />
                  )}
                </div>
              )}
              {recipe.isFork && (
                <Credits recipe={recipe} isLoading={isPlaceholderData} />
              )}
              <Actions recipe={recipe} canReview={canReview} />
            </div>
          </div>
        </header>
        <div className={clsx(layout.content, styles.sections)}>
          {isPlaceholderData ? (
            <TextSkeleton />
          ) : (
            <MarkdownPreview text={recipe.data} />
          )}
          {!isPlaceholderData && !recipe.isUnlisted && !isUnknown && (
            <Reviews key={id} recipe={recipe} />
          )}
          {likeness && <MoreLikeThis id={id} tag={likeness} />}
        </div>
      </article>
    );
  };

  return (
    <div data-immersive>
      <div className={bar.bar}>
        <BackLink fallback="/community" className={styles.back}>
          <CaretLeftIcon size={16} />
          <span className={styles.backLabel}>Back</span>
        </BackLink>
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
