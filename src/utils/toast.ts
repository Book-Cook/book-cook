const show =
  (kind: "success" | "error") =>
  (message: string): void =>
    void import("sonner").then(({ toast }) => toast[kind](message));

/** Says what was done, with a way to take it back. */
const undo = (message: string, onUndo: () => void): void =>
  void import("sonner").then(({ toast }) =>
    toast(message, { action: { label: "Undo", onClick: onUndo } }),
  );

/** Shows a toast. The library loads with the first one, not with the page. */
export const toast = { success: show("success"), error: show("error"), undo };
