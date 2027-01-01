import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Head from "next/head";
import { useRouter } from "next/router";
import { useSession } from "next-auth/react";

import { RecipeEarlySlot } from "./RecipeEarlySlot";
import styles from "./RecipePage.module.css";
import { RecipeTopBar } from "./RecipeTopBar";
import { useRecipeAccess } from "./useRecipeAccess";
import type { RecipeFields } from "./useRecipeAutosave";
import { useRecipeAutosave } from "./useRecipeAutosave";
import { LoadingScreen, ErrorScreen } from "../FallbackScreens";
import { PLAN_KEY } from "../Plan/planApi";
import { RecipeView } from "../RecipeView";
import type { Recipe } from "../RecipeView";
import { SCALES } from "../ScaleControl/ScaleControl";
import type { RecipeEditorHandle } from "../TextEditor/TextEditor.types";

import {
  createRecipe,
  deleteRecipe,
  duplicateRecipe,
  updateRecipe,
} from "../../clientToServer";
import {
  forgetCopy,
  sharedRecipeQueryOptions,
} from "../../clientToServer/fetch/community";
import {
  recipeQueryOptions,
  removeRecipeText,
  storeRecipeText,
} from "../../clientToServer/fetch/recipeTexts";
import { useHydrated } from "../../hooks/useHydrated";
import { useIdleImport } from "../../hooks/useIdleImport";
import { HttpError } from "../../utils/fetchJson";
import { isBlankRecipe } from "../../utils/isBlankRecipe";
import { publicRecipeUrl } from "../../utils/publicSite";
import { rememberOpened } from "../../utils/recentRecipes";
import { DEFAULT_EMOJI } from "../../utils/recipeEmoji";
import { sendLink } from "../../utils/sendLink";
import { toast } from "../../utils/toast";
import { wordsIn } from "../../utils/wordsIn";

const loadCookMode = () => import("../CookMode").then((m) => m.CookMode);
const loadConfirmDialog = () =>
  import("../ConfirmDialog").then((m) => m.ConfirmDialog);
const loadAddToPlan = () =>
  import("../Plan/AddToPlanSheet").then((m) => m.AddToPlanSheet);
const loadReviews = () =>
  import("../SharedRecipe/OriginalReviews").then((m) => m.OriginalReviews);
const loadPublishSheet = () =>
  import("./PublishSheet").then((m) => m.PublishSheet);

/**
 * Route id for a recipe that has not been saved yet. "New recipe" opens this
 * draft instead of inserting a blank document, so abandoning it leaves no
 * Untitled Recipe behind; the first words or tag create the recipe.
 */
const NEW_RECIPE_ID = "new";

const createDraft = (): Recipe => ({
  _id: "",
  title: "",
  data: "",
  tags: [],
  imageURL: "",
  emoji: DEFAULT_EMOJI,
  owner: "",
  isPublic: false,
  createdAt: new Date().toISOString(),
});

/** Once the menu has closed, as printing stops everything. */
const printPage = (): void => {
  setTimeout(() => window.print());
};

const isSameContent = (a: Recipe, b: Recipe) =>
  a.title === b.title &&
  a.data === b.data &&
  a.emoji === b.emoji &&
  JSON.stringify(a.tags ?? []) === JSON.stringify(b.tags ?? []);

/** Reviews of the shared recipe this is a copy of; nothing waits for them. */
const CopyReviews = ({ id }: { id: string }) => {
  const [OriginalReviews] = useIdleImport(loadReviews);
  return OriginalReviews ? (
    <div className={styles.reviews}>
      <OriginalReviews id={id} />
    </div>
  ) : null;
};

type RecipeDocumentProps = {
  /**
   * Seeds the document once; later changes only matter before the first
   * edit. Null opens a new, unsaved draft.
   */
  recipe: Recipe | null;
  /** Asks for a fresh document when newer content arrives before any edit. */
  onOutdated: () => void;
  onCreated: (recipeId: string) => void;
};

/** One open recipe: edits autosave in the background and never remount it. */
function RecipeDocument({
  recipe,
  onOutdated,
  onCreated,
}: RecipeDocumentProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [initial] = useState(() => recipe ?? createDraft());
  const [savedId, setSavedId] = useState<string | null>(initial._id || null);
  const savedIdRef = useRef(savedId);
  const [title, setTitle] = useState(initial.title);
  const [emoji, setEmoji] = useState(initial.emoji || DEFAULT_EMOJI);
  const fields = useRef({
    title: initial.title,
    emoji: initial.emoji || DEFAULT_EMOJI,
    tags: initial.tags ?? [],
  });
  const editorRef = useRef<RecipeEditorHandle | null>(null);
  const [ConfirmDialog, preloadConfirmDialog] =
    useIdleImport(loadConfirmDialog);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);

  const bodyEdited = useRef(false);
  const read = useCallback((): RecipeFields => {
    const saved = initial.data ?? "";
    const markdown = editorRef.current?.getMarkdown() ?? saved;
    // An editor that could not load the recipe is empty too; only text the
    // cook cleared may be saved as empty.
    const data = markdown || bodyEdited.current ? markdown : saved;
    return { ...fields.current, data };
  }, [initial.data]);

  const viewer = useSession().data?.user?.id;
  const canTag = !viewer || !initial.owner || initial.owner === viewer;

  const save = async (
    content: RecipeFields,
    { keepalive }: { keepalive: boolean },
  ) => {
    const existingId = savedIdRef.current;
    if (existingId) {
      await updateRecipe(
        existingId,
        canTag ? content : { ...content, tags: undefined },
        { keepalive },
      );
    }
    const recipeId = existingId ?? (await createRecipe(content, { keepalive }));
    // Seeded before a new recipe moves onto its URL, so that route renders
    // from cache instead of loading.
    const before =
      queryClient.getQueryData<Recipe>(["recipe", recipeId]) ?? initial;
    const saved: Recipe = {
      ...before,
      ...content,
      _id: recipeId,
      ...(before.copiedFrom &&
        wordsIn(before.data) !== wordsIn(content.data) && {
          isChanged: true,
        }),
    };
    queryClient.setQueryData<Recipe>(["recipe", recipeId], saved);
    storeRecipeText(queryClient, saved);
    if (!existingId) {
      savedIdRef.current = recipeId;
      setSavedId(recipeId);
      onCreated(recipeId);
    }
    for (const queryKey of [["recipes"], ["collections"]]) {
      void queryClient.invalidateQueries({ queryKey, refetchType: "none" });
    }
    void queryClient.invalidateQueries({ queryKey: [PLAN_KEY] });
  };

  const autosave = useRecipeAutosave({
    read,
    save,
    skip: (content) => savedIdRef.current === null && isBlankRecipe(content),
  });
  const { schedule, setBaseline, hasEdits } = autosave;

  // Cook mode lives in the URL (?cook), so the phone's back gesture leaves
  // it and a reload comes straight back to it.
  const [CookMode, preloadCookMode] = useIdleImport(loadCookMode);
  const cooking = router.query.cook !== undefined;
  useEffect(() => {
    // Its tags come first from now on; nothing here waits for it.
    if (cooking && savedId) {
      fetch(`/api/recipes/${savedId}/cooked`, { method: "POST" })
        .then(() =>
          // Read now, so they don't move once the list is on screen.
          queryClient.invalidateQueries({
            queryKey: ["collections"],
            refetchType: "all",
          }),
        )
        .catch(() => undefined);
    }
  }, [cooking, savedId, queryClient]);
  // A planned meal opens cook mode at the size it was planned for.
  const cookScale = Number(router.query.cook);
  const initialScale = SCALES.includes(cookScale) ? cookScale : 1;
  // The router object changes with every route change; a stable handler keeps
  // the memoised editor from re-rendering.
  const routerRef = useRef(router);
  routerRef.current = router;
  const pushedCook = useRef(false);
  const cookMarkdown = useMemo(
    () => (cooking ? read().data : ""),
    [cooking, read],
  );
  const startCooking = useCallback(() => {
    preloadCookMode();
    pushedCook.current = true;
    void routerRef.current.push(`/recipes/${savedId}?cook`, undefined, {
      shallow: true,
    });
  }, [preloadCookMode, savedId]);
  const stopCooking = () => {
    if (pushedCook.current) {
      pushedCook.current = false;
      router.back();
    } else {
      void router.replace(`/recipes/${savedId}`, undefined, { shallow: true });
    }
  };
  const [AddToPlan, preloadAddToPlan] = useIdleImport(loadAddToPlan);
  const [planning, setPlanning] = useState(false);
  const startPlanning = useCallback(() => {
    preloadAddToPlan();
    setPlanning(true);
  }, [preloadAddToPlan]);

  const [PublishSheet, preloadPublishSheet] = useIdleImport(loadPublishSheet);
  const [publishing, setPublishing] = useState(false);
  const setAccess = useRecipeAccess();
  // A recipe created here a moment ago has no owner on it yet.
  const isOwn =
    savedId !== null && (!initial.owner || initial.owner === viewer);

  useEffect(() => {
    if (savedId) {
      rememberOpened(savedId);
    }
  }, [savedId]);

  useEffect(() => {
    if (cooking) {
      preloadCookMode();
    }
  }, [cooking, preloadCookMode]);

  // What would be saved untouched; a save is only sent once something differs
  // from it. An untouched draft is therefore never created.
  useEffect(() => {
    setBaseline(read());
  }, [read, setBaseline]);

  // The editor may write the same markdown slightly differently than it was
  // stored, so the baseline is taken again once it is the one being read.
  const onEditorReady = useCallback(() => {
    if (!hasEdits()) {
      setBaseline(read());
    }
  }, [hasEdits, read, setBaseline]);

  useEffect(() => {
    if (recipe && !hasEdits() && !isSameContent(recipe, initial)) {
      onOutdated();
    }
  }, [recipe, initial, hasEdits, onOutdated]);

  const onContentChange = useCallback(() => {
    bodyEdited.current = true;
    schedule();
  }, [schedule]);
  const onTitleChange = useCallback(
    (next: string) => {
      fields.current.title = next;
      setTitle(next);
      schedule();
    },
    [schedule],
  );
  const onEmojiChange = useCallback(
    (next: string) => {
      fields.current.emoji = next;
      setEmoji(next);
      schedule();
    },
    [schedule],
  );
  const onTagsChange = useCallback(
    (next: string[]) => {
      fields.current.tags = next;
      schedule();
    },
    [schedule],
  );

  const isCopy = Boolean(initial.copiedFrom);
  const isPublic = Boolean((recipe ?? initial).isPublic) && !initial.sourceUrl;
  const { copiedFrom, sourceUrl } = initial;
  const isUnchanged = copiedFrom && (recipe ?? initial).isChanged === false;
  const hasLink = Boolean((recipe ?? initial).hasLink) && !isPublic;

  const share = (): void => {
    if (!savedId) {
      return;
    }
    if (sourceUrl) {
      const site = new URL(sourceUrl).hostname.replace(/^www\./, "");
      void sendLink(sourceUrl, title, `Link to ${site} copied`);
      return;
    }
    // The same recipe still: theirs is the one to send, while it is there.
    const original = sharedRecipeQueryOptions(copiedFrom?.id ?? "").queryKey;
    if (isUnchanged && queryClient.getQueryData(original)) {
      void sendLink(publicRecipeUrl(copiedFrom.id, title), title);
      return;
    }
    void autosave.flush();
    // Not waited for: a phone only opens its share menu straight after a tap.
    if (!isPublic && !hasLink) {
      setAccess(savedId, { hasLink: true }).catch(() =>
        toast.error("Couldn't turn on the link. Try again."),
      );
    }
    void sendLink(
      publicRecipeUrl(savedId, title),
      title,
      isPublic ? undefined : "Link copied. Anyone with it can see this recipe.",
    );
  };
  const stopLink = (): void => {
    if (savedId) {
      setAccess(savedId, { hasLink: false }).then(
        () => toast.success("Link turned off. Only you can see it."),
        () => toast.error("Couldn't turn off the link. Try again."),
      );
    }
  };
  const askToDelete = (): void => {
    preloadConfirmDialog();
    setIsDeleteDialogOpen(true);
  };

  const { mutate: removeRecipe, isError: deleteFailed } = useMutation({
    mutationFn: (recipeId: string) => deleteRecipe(recipeId),
    onMutate: autosave.stop,
    onError: autosave.resume,
    onSuccess: (_result, recipeId) => {
      removeRecipeText(queryClient, recipeId);
      forgetCopy(queryClient, recipeId);
      void queryClient.invalidateQueries({ queryKey: ["recipes"] });
      void queryClient.invalidateQueries({ queryKey: ["collections"] });
      void queryClient.invalidateQueries({ queryKey: [PLAN_KEY] });
      void router.replace("/recipes");
    },
  });

  const { mutate: duplicate } = useMutation({
    mutationFn: async (recipeId: string) => {
      // With what was typed a moment ago.
      await autosave.flush();
      return duplicateRecipe(recipeId);
    },
    onSuccess: (copy) => {
      storeRecipeText(queryClient, copy);
      void queryClient.invalidateQueries({ queryKey: ["recipes"] });
      void queryClient.invalidateQueries({ queryKey: ["collections"] });
      void router.push(`/recipes/${copy._id}`);
      toast.success("Recipe duplicated");
    },
    onError: () => toast.error("Couldn't duplicate that recipe. Try again."),
  });
  const duplicateThis = (): void => {
    if (savedId) {
      duplicate(savedId);
    }
  };

  // The photo is saved on its own, so it follows the server, not the seed.
  const imageURL = recipe?.imageURL ?? initial.imageURL;
  const shown = useMemo(() => ({ ...initial, imageURL }), [initial, imageURL]);

  return (
    <>
      <Head>
        <title>{`${title.trim() || "New recipe"} · Book Cook`}</title>
      </Head>
      <RecipeTopBar
        title={title}
        emoji={emoji}
        status={autosave.status}
        onRetry={() => void autosave.flush()}
        onCook={savedId ? startCooking : undefined}
        onShare={isOwn ? share : undefined}
        onPublish={
          isOwn && !sourceUrl
            ? () => {
                preloadPublishSheet();
                setPublishing(true);
              }
            : undefined
        }
        onStopLink={hasLink ? stopLink : undefined}
        onDuplicate={isOwn ? duplicateThis : undefined}
        onPrint={savedId ? printPage : undefined}
        isPublic={isPublic}
        isCopy={isCopy}
        onDelete={isOwn ? askToDelete : undefined}
        deleteFailed={deleteFailed}
      />
      <RecipeView
        recipe={shown}
        recipeId={savedId}
        editorRef={editorRef}
        onEditorReady={onEditorReady}
        onContentChange={onContentChange}
        onCook={savedId ? startCooking : undefined}
        onPlan={savedId ? startPlanning : undefined}
        onTitleChange={onTitleChange}
        onEmojiChange={onEmojiChange}
        onTagsChange={onTagsChange}
        canTag={canTag}
      />
      {/* Once it is changed it is their own, and nobody reviews their own. */}
      {isUnchanged && !isPublic && <CopyReviews id={copiedFrom.id} />}
      {cooking && savedId && CookMode && (
        <CookMode
          recipeId={savedId}
          title={title}
          emoji={emoji}
          markdown={cookMarkdown}
          initialScale={initialScale}
          onClose={stopCooking}
        />
      )}
      {planning && savedId && AddToPlan && (
        <AddToPlan
          recipeId={savedId}
          recipe={{ title, emoji, imageURL }}
          onClose={() => setPlanning(false)}
        />
      )}
      {publishing && savedId && PublishSheet && (
        <PublishSheet
          recipe={{ ...(recipe ?? initial), _id: savedId, title }}
          onSave={autosave.flush}
          onClose={() => setPublishing(false)}
        />
      )}
      {ConfirmDialog && (
        <ConfirmDialog
          open={isDeleteDialogOpen}
          onOpenChange={setIsDeleteDialogOpen}
          title={isCopy ? "Remove from your recipes?" : "Delete this recipe?"}
          description={
            isCopy
              ? `Your changes to it go too${isPublic ? ", and your version leaves Community" : ""}. The original stays in Community.`
              : "This permanently deletes the recipe. It cannot be undone."
          }
          confirmLabel={isCopy ? "Remove" : "Delete"}
          onConfirm={() => {
            setIsDeleteDialogOpen(false);
            if (savedId) {
              removeRecipe(savedId);
            }
          }}
          onCancel={() => setIsDeleteDialogOpen(false)}
        />
      )}
    </>
  );
}

export const RecipePage = () => {
  const router = useRouter();
  const queryClient = useQueryClient();
  const routeId = router.query.recipes as string | undefined;
  const isDraft = routeId === NEW_RECIPE_ID;

  // A draft that gets created moves onto its real URL without remounting, so
  // the caret and undo history survive its first save.
  const [adoptedId, setAdoptedId] = useState<string | null>(null);
  const [doc, setDoc] = useState({ routeId, key: 0 });
  if (doc.routeId !== routeId) {
    const isAdoption = routeId !== undefined && routeId === adoptedId;
    setDoc({ routeId, key: isAdoption ? doc.key : doc.key + 1 });
  }

  // The save that creates a draft can finish after the cook has moved on;
  // it must not bring them back.
  const openRoute = useRef(routeId);
  useEffect(() => {
    openRoute.current = routeId;
    return () => {
      openRoute.current = undefined;
    };
  }, [routeId]);

  const onCreated = useCallback(
    (recipeId: string) => {
      if (openRoute.current === NEW_RECIPE_ID) {
        setAdoptedId(recipeId);
        void router.replace(`/recipes/${recipeId}`, undefined, {
          shallow: true,
        });
      }
    },
    [router],
  );
  const onOutdated = useCallback(
    () => setDoc((current) => ({ ...current, key: current.key + 1 })),
    [],
  );

  const { data, isPending, error, refetch } = useQuery({
    ...recipeQueryOptions(queryClient, routeId),
    enabled: Boolean(routeId) && !isDraft,
  });

  // Someone else's recipe is read, and added, in Community.
  const isReadOnly =
    data?.canEdit === false && router.query.cook === undefined && !isDraft;
  useEffect(() => {
    if (isReadOnly) {
      void router.replace(`/community/${routeId}`);
    }
    // The router object changes with every route change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isReadOnly, routeId]);

  const hydrated = useHydrated();
  const [openedHere] = useState(!hydrated);

  // The route is statically optimised, so the id only arrives once the
  // router is ready; until then there is no recipe to load. Not `isLoading`,
  // which is false while the saved cache is restored.
  if (!router.isReady || (isPending && !isDraft)) {
    return (
      <>
        {openedHere && <RecipeEarlySlot />}
        <LoadingScreen />
      </>
    );
  }
  // A failed refresh keeps the saved recipe, unless the server refused it
  // (deleted, or no longer shared).
  const refused = error instanceof HttpError && error.status < 500;
  if (!isDraft && (refused || !data)) {
    return refused && error.status !== 401 ? (
      <ErrorScreen
        title="Recipe not found"
        message="It may have been deleted, or is no longer shared with you."
        action={{
          label: "Your recipes",
          onClick: () => void router.push("/recipes"),
        }}
      />
    ) : (
      <ErrorScreen
        action={{ label: "Try again", onClick: () => void refetch() }}
      />
    );
  }

  if (isReadOnly && !refused) {
    return <LoadingScreen />;
  }

  return (
    <RecipeDocument
      key={doc.key}
      recipe={isDraft ? null : (data ?? null)}
      onOutdated={onOutdated}
      onCreated={onCreated}
    />
  );
};
