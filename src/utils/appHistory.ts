import type { NextRouter } from "next/router";
import Router from "next/router";

type EntryState = { key?: string } | null;

let firstKey: string | undefined;

/** Next's id for the current history entry; replacing a page keeps it. */
export const entryKey = (): string | undefined =>
  (window.history.state as EntryState)?.key;

/** Notes the page the app opened on; nothing of ours sits behind it. */
export const rememberFirstEntry = (): void => {
  firstKey ??= entryKey();
};

/** Whether a page of ours sits behind this one. */
const canGoBack = (): boolean =>
  // Knows across reloads, but came to iPhones only with iOS 26.2.
  (window as { navigation?: { canGoBack: boolean } }).navigation?.canGoBack ??
  (firstKey !== undefined && entryKey() !== firstKey);

/** Back a page, or to `fallback` when the app opened on this one. */
export const goBack = (router: NextRouter, fallback: string): void => {
  if (canGoBack()) {
    router.back();
  } else {
    void router.replace(fallback);
  }
};

/** What opens over a page. Cook mode has an address, so it is a page itself. */
const OVERLAY =
  "[data-open]:is([role=dialog], [role=alertdialog], [role=menu], [role=listbox]):not([data-page])";

/** The phone's back closes what is open over a page, rather than leave it. */
export const closeOverlaysOnBack = (): void => {
  let isReturning = false;
  Router.beforePopState(() => {
    if (isReturning) {
      isReturning = false;
      return false;
    }
    if (!document.querySelector(OVERLAY)) {
      return true;
    }
    // The address has already changed by now, so it is put back.
    isReturning = true;
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    window.history.forward();
    return false;
  });
};
