import type { NextRouter } from "next/router";

type EntryState = { key?: string } | null;

let firstKey: string | undefined;

/** Next's id for the current history entry; replacing a page keeps it. */
export const entryKey = (): string | undefined =>
  (window.history.state as EntryState)?.key;

/** Notes the page the app opened on; nothing of ours sits behind it. */
export const rememberFirstEntry = (): void => {
  firstKey ??= entryKey();
};

/** Back a page, or to `fallback` when the app opened on this one. */
export const goBack = (router: NextRouter, fallback: string): void => {
  if (firstKey !== undefined && entryKey() !== firstKey) {
    router.back();
  } else {
    void router.push(fallback);
  }
};
