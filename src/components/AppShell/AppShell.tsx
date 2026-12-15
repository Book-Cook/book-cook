import { useEffect, useState } from "react";
import { BookOpenIcon, ListIcon, XIcon } from "@phosphor-icons/react";
import Link from "next/link";
import { useRouter } from "next/router";
import { useSession } from "next-auth/react";

import styles from "./AppShell.module.css";
import { AppSidebar } from "../Sidebar";

import { useIdleImport } from "../../hooks/useIdleImport";
import { useMediaQuery } from "../../hooks/useMediaQuery";
import { findUrl, isSingleUrl } from "../../utils/recipeImportLinks";

const loadImportDialog = () =>
  import("../ImportRecipeDialog").then((m) => m.ImportRecipeDialog);

/** The share sheet target: the shared link is imported over the recipe list. */
export const IMPORT_PATH = "/import";

export type AppShellProps = {
  children: React.ReactNode;
};

export const AppShell = ({ children }: AppShellProps) => {
  const { data: session, status } = useSession();
  const router = useRouter();
  const isMobile = useMediaQuery("(max-width: 640px)");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  // `key` remounts the dialog so each import starts fresh.
  const [importDialog, setImportDialog] = useState<{
    key: number;
    url?: string;
  } | null>(null);
  const [ImportRecipeDialog, loadImportDialogNow] =
    useIdleImport(loadImportDialog);

  const openImport = (url?: string): void => {
    setDrawerOpen(false);
    loadImportDialogNow();
    setImportDialog({ key: Date.now(), url });
  };

  // Opens an unsaved draft; the recipe is only created on its first Save.
  const handleNewRecipe = (): void => {
    setDrawerOpen(false);
    void router.push("/recipes/new");
  };

  // Close drawer on route change
  useEffect(() => {
    setDrawerOpen(false);
  }, [router.pathname]);

  // Prevent body scroll when drawer is open
  useEffect(() => {
    if (drawerOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [drawerOpen]);

  const signedIn = Boolean(session);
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

  // App routes keep the shell while the session resolves. Swapping it in
  // afterwards remounted the whole page (losing its state and refetching)
  // and shifted the layout by the sidebar's width on every cold open.
  const isLandingRoute = router.pathname === "/";
  if (!session && (status !== "loading" || isLandingRoute)) {
    return children as React.ReactElement;
  }

  return (
    <div className={styles.shell}>
      {/* Mobile top header — hidden on desktop via CSS */}
      <header className={styles.mobileHeader}>
        <button
          className={styles.mobileMenuBtn}
          onClick={() => setDrawerOpen((o) => !o)}
          aria-label={drawerOpen ? "Close menu" : "Open menu"}
        >
          {drawerOpen ? <XIcon size={20} /> : <ListIcon size={20} />}
        </button>
        <Link href="/recipes" className={styles.mobileLogo}>
          <span className={styles.mobileLogoIcon}>
            <BookOpenIcon size={14} weight="fill" />
          </span>
          <span className={styles.mobileLogoText}>Book Cook</span>
        </Link>
        {/* Mirrors the menu button so the logo stays centred */}
        <span className={styles.mobileHeaderSpacer} aria-hidden="true" />
      </header>

      {/* Backdrop */}
      <div
        className={styles.backdrop}
        data-open={drawerOpen && !menuOpen ? "true" : "false"}
        onClick={() => {
          if (!menuOpen) {
            setDrawerOpen(false);
          }
        }}
        aria-hidden="true"
      />

      {/* Sidebar — normal on desktop, drawer on mobile */}
      <div
        className={styles.sidebarWrap}
        data-open={drawerOpen ? "true" : "false"}
      >
        <AppSidebar
          forceExpanded={isMobile}
          onNewRecipe={handleNewRecipe}
          onImportRecipe={() => openImport()}
          onMenuOpenChange={setMenuOpen}
        />
      </div>

      <main className={styles.main}>{children}</main>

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
