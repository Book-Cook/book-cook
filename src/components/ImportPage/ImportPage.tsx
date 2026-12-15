import * as React from "react";
import {
  ArrowRightIcon,
  BookmarkSimpleIcon,
  LinkIcon,
} from "@phosphor-icons/react";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/router";

import styles from "./ImportPage.module.css";
import { Button } from "../Button";
import { Input } from "../Input";
import { Spinner } from "../Spinner";

import {
  importRecipe,
  RecipeImportError,
  type ImportRecipePayload,
} from "../../clientToServer/post/importRecipe";
import {
  buildBookmarklet,
  findUrl,
  IMPORT_PATH,
  readBookmarkletPayload,
} from "../../utils/recipeImportLinks";

type ImportState =
  | { status: "idle" }
  | { status: "importing"; url: string }
  | { status: "failed"; error: RecipeImportError };

const hostOf = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
};

const Bookmarklet = () => {
  const ref = React.useRef<HTMLAnchorElement>(null);
  // React refuses to render javascript: URLs, so set it after mount.
  React.useEffect(() => {
    ref.current?.setAttribute("href", buildBookmarklet(window.location.origin));
  }, []);
  return (
    <a
      ref={ref}
      className={styles.bookmarklet}
      onClick={(event) => event.preventDefault()}
      title="Drag me to your bookmarks bar"
    >
      <BookmarkSimpleIcon size={14} weight="fill" />
      Save to Book Cook
    </a>
  );
};

export const ImportPage = () => {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [url, setUrl] = React.useState("");
  const [state, setState] = React.useState<ImportState>({ status: "idle" });
  const startedRef = React.useRef(false);

  const run = React.useCallback(
    async (payload: ImportRecipePayload) => {
      setState({ status: "importing", url: payload.url });
      try {
        const { recipeId } = await importRecipe(payload);
        void queryClient.invalidateQueries({ queryKey: ["recipes"] });
        void queryClient.invalidateQueries({ queryKey: ["allTags"] });
        await router.replace(`/recipes/${recipeId}`);
      } catch (error) {
        setUrl(payload.url);
        setState({
          status: "failed",
          error:
            error instanceof RecipeImportError
              ? error
              : new RecipeImportError("error", "Import failed. Try again."),
        });
      }
    },
    [queryClient, router],
  );

  // Start straight away when opened by the bookmarklet, the share sheet or a paste.
  React.useEffect(() => {
    if (!router.isReady || startedRef.current) {
      return;
    }
    const fromBookmarklet = readBookmarkletPayload(window.location.hash);
    const sharedUrl = findUrl(
      router.query.url,
      router.query.text,
      router.query.title,
    );
    const payload = fromBookmarklet ?? (sharedUrl ? { url: sharedUrl } : null);
    if (!payload) {
      return;
    }
    startedRef.current = true;
    window.history.replaceState(window.history.state, "", IMPORT_PATH);
    void run(payload);
  }, [router.isReady, router.query, run]);

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const link = findUrl(url) ?? findUrl(`https://${url.trim()}`);
    if (!link || !url.trim()) {
      setState({
        status: "failed",
        error: new RecipeImportError(
          "invalid-url",
          "Paste a link to a recipe page.",
        ),
      });
      return;
    }
    void run({ url: link });
  };

  if (state.status === "importing") {
    return (
      <div className={styles.page}>
        <div className={styles.importing} role="status" aria-live="polite">
          <Spinner size="small" />
          <div>
            <p className={styles.importingTitle}>Importing recipe</p>
            <p className={styles.importingHost}>{hostOf(state.url)}</p>
          </div>
        </div>
        <div className={styles.skeleton} aria-hidden>
          <span className={styles.skeletonTitle} />
          <span />
          <span />
          <span className={styles.skeletonShort} />
        </div>
      </div>
    );
  }

  const error = state.status === "failed" ? state.error : null;

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <h1 className={styles.title}>Import a recipe</h1>
        <p className={styles.subtitle}>
          Paste a link from any recipe site. Book Cook keeps the ingredients and
          steps and skips the rest.
        </p>
      </header>

      <form className={styles.form} onSubmit={handleSubmit} noValidate>
        <Input
          aria-label="Recipe link"
          placeholder="https://"
          type="url"
          inputMode="url"
          autoFocus
          fullWidth
          size="lg"
          value={url}
          onChange={(event) => setUrl(event.target.value)}
          startIcon={<LinkIcon size={16} />}
          error={error?.message}
        />
        <Button
          type="submit"
          variant="primary"
          size="lg"
          className={styles.submit}
          endIcon={<ArrowRightIcon size={16} />}
        >
          Import
        </Button>
      </form>

      {error && (
        <div className={styles.recovery}>
          {error.reason === "signed-out" ? (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void router.push("/")}
            >
              Sign in
            </Button>
          ) : (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => void router.push("/recipes/new")}
            >
              Start a blank recipe instead
            </Button>
          )}
        </div>
      )}

      <section
        className={
          error?.reason === "blocked"
            ? `${styles.tip} ${styles.tipHighlight}`
            : styles.tip
        }
        aria-labelledby="import-bookmarklet"
      >
        <h2 id="import-bookmarklet" className={styles.tipTitle}>
          Save from any site in one click
        </h2>
        <p className={styles.tipBody}>
          Drag this to your bookmarks bar. Click it on a recipe page and the
          recipe opens here, imported. It also works on sites that block links.
        </p>
        <Bookmarklet />
      </section>

      <section className={styles.tip} aria-labelledby="import-phone">
        <h2 id="import-phone" className={styles.tipTitle}>
          On your phone
        </h2>
        <p className={styles.tipBody}>
          Add Book Cook to your home screen. On Android, tap Share on any recipe
          and pick Book Cook. On iPhone, copy the link and paste it anywhere in
          Book Cook.
        </p>
      </section>
    </div>
  );
};
