import { useState } from "react";
import {
  CaretLeftIcon,
  CheckIcon,
  DotsThreeIcon,
  FolderPlusIcon,
  PlusIcon,
} from "@phosphor-icons/react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Head from "next/head";
import Link from "next/link";
import { useRouter } from "next/router";
import { signIn, useSession } from "next-auth/react";

import {
  addSharedRecipe,
  COMMUNITY_KEY,
  reportSharedRecipe,
  type SharedRecipe,
  sharedRecipeQueryOptions,
} from "src/clientToServer/fetch/community";
import {
  recipeTextsQueryOptions,
  storeRecipeText,
} from "src/clientToServer/fetch/recipeTexts";
import { HttpError } from "src/utils/fetchJson";
import { toast } from "src/utils/toast";
import styles from "./SharedRecipePage.module.css";
import { BookCookMark } from "../BookCookMark";
import { Button } from "../Button";
import { ErrorScreen, LoadingScreen } from "../FallbackScreens";
import bar from "../RecipePage/RecipeTopBar.module.css";
import cover from "../RecipeView/RecipeHeader/RecipeCoverUpload/RecipeCoverUpload.module.css";
import emojiStyles from "../RecipeView/RecipeHeader/RecipeEmoji/RecipeEmoji.module.css";
import header from "../RecipeView/RecipeHeader/RecipeHeader.module.css";
import view from "../RecipeView/RecipeView.module.css";
import { MarkdownPreview } from "../TextEditor/MarkdownPreview";

import { useDeferredMenu } from "../../hooks/useDeferredMenu";
import { useIdleImport } from "../../hooks/useIdleImport";

const loadMenu = () => import("./ReportMenu").then((m) => m.ReportMenu);

const Report = ({ onReport }: { onReport: () => void }) => {
  const { Menu, menuProps, triggerProps } = useDeferredMenu(loadMenu);
  return Menu ? (
    <Menu onReport={onReport} {...menuProps} />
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

/** Once it is in the library, where to keep it. */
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
        startIcon={<FolderPlusIcon size={18} />}
        onClick={() => {
          request();
          setIsOpen(true);
        }}
      >
        Add to collection
      </Button>
      {isOpen && Collections && (
        <Collections recipe={recipe} onClose={() => setIsOpen(false)} />
      )}
    </>
  ) : null;
};

const AddButton = ({ recipe }: { recipe: SharedRecipe }) => {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { data: session } = useSession();
  const viewer = session?.user?.id;
  const { mutate, isPending } = useMutation({
    mutationFn: () => addSharedRecipe(recipe._id),
    onSuccess: ({ recipeId }) => {
      queryClient.setQueryData(
        sharedRecipeQueryOptions(recipe._id).queryKey,
        (old) => old && { ...old, inLibrary: recipeId },
      );
      if (viewer) {
        const { title, emoji, imageURL, data, creatorName } = recipe;
        storeRecipeText(queryClient, {
          _id: recipeId,
          title,
          emoji,
          imageURL,
          data,
          tags: [],
          owner: viewer,
          isPublic: false,
          createdAt: new Date().toISOString(),
          copiedFrom: { id: recipe._id, name: creatorName },
        });
      }
      void queryClient.invalidateQueries({ queryKey: ["recipes"] });
    },
    onError: () => toast.error("Couldn't add that recipe. Try again."),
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
      size="lg"
      className={styles.add}
      startIcon={<PlusIcon size={18} />}
      disabled={isPending}
      onClick={() => {
        if (viewer) {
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
  const report = async (): Promise<void> => {
    try {
      await reportSharedRecipe(id);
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
                <p className={styles.creator}>By {recipe.creatorName}</p>
              )}
              <AddButton recipe={recipe} />
            </div>
          </div>
        </header>
        <div className={view.content}>
          <MarkdownPreview text={recipe.data} />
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
        {recipe && status === "authenticated" && recipe.inLibrary !== id && (
          <div className={bar.actions}>
            <Report onReport={() => void report()} />
          </div>
        )}
      </div>
      {content()}
    </div>
  );
};
