import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/router";
import { signIn, useSession } from "next-auth/react";

import styles from "./AppShell.module.css";
import { TabBar } from "./TabBar";
import { Avatar } from "../Avatar";
import { BookCookMark } from "../BookCookMark";
import { Button } from "../Button";
import { AppSidebar } from "../Sidebar";
import { loadProfileMenu } from "../Sidebar/AppSidebar";
import { LazyMenuRow } from "../Sidebar/LazyMenuRow";
import { loadNewRecipeMenu } from "../Sidebar/SidebarContent";
import { SidebarIcon } from "../Sidebar/SidebarIcon";

import { useIdleImport } from "../../hooks/useIdleImport";
import { useMediaQuery } from "../../hooks/useMediaQuery";
import { useScrollMemory } from "../../hooks/useScrollMemory";
import {
  closeOverlaysOnBack,
  rememberFirstEntry,
} from "../../utils/appHistory";
import { findUrl, isSingleUrl } from "../../utils/recipeImportLinks";

const loadImportDialog = () =>
  import("../ImportRecipeDialog").then((m) => m.ImportRecipeDialog);

const loadSearchSheet = () =>
  import("../SearchSheet/SearchSheet").then((m) => m.SearchSheet);

/** The share sheet target: the shared link is imported over the recipe list. */
export const IMPORT_PATH = "/import";

/** Open to visitors, with a way to sign in where the app's navigation goes. */
const PUBLIC_PATHS = [
  "/community",
  "/community/[id]",
  "/cooks/[id]",
  "/r/[id]",
];

export type AppShellProps = {
  children: React.ReactNode;
};

export const AppShell = ({ children }: AppShellProps) => {
  const { data: session, status } = useSession();
  const router = useRouter();
  const isMobile = useMediaQuery("(max-width: 640px)");
  const [SearchSheet, loadSearchNow] = useIdleImport(loadSearchSheet);
  const [searchOpen, setSearchOpen] = useState(false);
  // `key` remounts the dialog so each import starts fresh.
  const [importDialog, setImportDialog] = useState<{
    key: number;
    url?: string;
  } | null>(null);
  const [ImportRecipeDialog, loadImportDialogNow] =
    useIdleImport(loadImportDialog);

  const openImport = (url?: string): void => {
    loadImportDialogNow();
    setImportDialog({ key: Date.now(), url });
  };

  // Opens an unsaved draft; the recipe is only created on its first Save.
  const handleNewRecipe = (): void => {
    void router.push("/recipes/new");
  };

  const openSearch = (): void => {
    loadSearchNow();
    setSearchOpen(true);
  };

  useEffect(rememberFirstEntry, []);
  useEffect(closeOverlaysOnBack, []);
  const mainRef = useRef<HTMLElement>(null);
  useScrollMemory(mainRef);

  const signedIn = Boolean(session);
  const profileName = session?.user?.name ?? "Account";
  const profileImage = session?.user?.image ?? undefined;
  const isImportRoute = router.pathname === IMPORT_PATH;
  useEffect(() => {
    if (!signedIn || !isImportRoute || !router.isReady) {
      return;
    }
    const { url, text, title } = router.query;
    const sharedUrl = findUrl(url, text, title);
    void router.replace("/recipes");
    if (sharedUrl) {
      openImport(sharedUrl);
    }
    // Runs once per visit to the share target.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signedIn, isImportRoute, router.isReady]);

  // Pasting a link anywhere outside a text field imports it.
  useEffect(() => {
    if (!signedIn) {
      return;
    }
    const handlePaste = (event: ClipboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (
        target?.closest(
          "input, textarea, select, [contenteditable], [role=dialog]",
        )
      ) {
        return;
      }
      const text = event.clipboardData?.getData("text/plain") ?? "";
      if (!isSingleUrl(text)) {
        return;
      }
      event.preventDefault();
      openImport(text.trim());
    };
    document.addEventListener("paste", handlePaste);
    return () => document.removeEventListener("paste", handlePaste);
    // openImport only sets state.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signedIn]);

  useEffect(() => {
    if (!signedIn) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (
        event.key.toLowerCase() !== "k" ||
        !(event.metaKey || event.ctrlKey) ||
        event.shiftKey ||
        event.altKey ||
        // Whatever is open keeps the keyboard, cook mode included.
        document.querySelector("[role=dialog]")
      ) {
        return;
      }
      event.preventDefault();
      openSearch();
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
    // openSearch only sets state.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signedIn]);

  // App routes keep the shell while the session resolves. Swapping it in
  // afterwards remounted the whole page (losing its state and refetching)
  // and shifted the layout by the sidebar's width on every cold open.
  const isLandingRoute = router.pathname === "/";
  const isPublicRoute = PUBLIC_PATHS.includes(router.pathname);
  const isVisitor = status === "unauthenticated";
  if (!session && (isVisitor ? !isPublicRoute : isLandingRoute)) {
    return children as React.ReactElement;
  }

  return (
    <div
      className={styles.shell}
      data-unconfirmed={!signedIn || undefined}
      data-own-bar={router.pathname === "/recipes/[recipes]" || undefined}
    >
      {!signedIn && isPublicRoute && (
        <header className={styles.visitorHeader}>
          <Link href="/" className={styles.logo}>
            <BookCookMark size={24} />
            Book Cook
          </Link>
          <Button
            variant="primary"
            onClick={() =>
              void signIn("google", { callbackUrl: router.asPath })
            }
          >
            Sign in
          </Button>
        </header>
      )}

      {/* Phones only: the sidebar's place is taken by this and the tabs. */}
      {!isVisitor && (
        <header className={styles.mobileHeader}>
          <Link href="/home" className={styles.logo}>
            <BookCookMark size={24} />
            Book Cook
          </Link>
          <button
            type="button"
            className={styles.headerButton}
            aria-label="Search"
            onClick={openSearch}
          >
            <SidebarIcon name="search" size={20} />
          </button>
          <LazyMenuRow
            loader={loadNewRecipeMenu}
            menuProps={{
              onNewRecipe: handleNewRecipe,
              onImportRecipe: () => openImport(),
            }}
            icon={<SidebarIcon name="newRecipe" size={20} />}
            label="New recipe"
            iconOnly
            className={styles.headerButton}
          />
          <LazyMenuRow
            loader={loadProfileMenu}
            menuProps={{ profileName, profileImage }}
            icon={
              <Avatar name={profileName} imageURL={profileImage} size="sm" />
            }
            label={profileName}
            iconOnly
            className={styles.headerButton}
          />
        </header>
      )}

      {!isVisitor && (
        <div className={styles.sidebarWrap}>
          <AppSidebar
            onSearch={openSearch}
            onNewRecipe={handleNewRecipe}
            onImportRecipe={() => openImport()}
          />
        </div>
      )}

      <main ref={mainRef} className={styles.main}>
        {children}
      </main>

      {!isVisitor && <TabBar markPantry={isMobile} />}

      {searchOpen && SearchSheet && (
        <SearchSheet onClose={() => setSearchOpen(false)} />
      )}

      {importDialog && ImportRecipeDialog && (
        <ImportRecipeDialog
          key={importDialog.key}
          open
          initialUrl={importDialog.url}
          onOpenChange={(open) => {
            if (!open) {
              setImportDialog(null);
            }
          }}
        />
      )}
    </div>
  );
};
