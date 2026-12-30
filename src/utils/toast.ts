const show =
  (kind: "success" | "error") =>
  (message: string): void =>
    void import("sonner").then(({ toast }) => toast[kind](message));

/** Says what was done, with something to do next. */
const action = (message: string, label: string, onClick: () => void): void =>
  void import("sonner").then(({ toast }) =>
    toast(message, { action: { label, onClick } }),
  );

/** Says what was done, with a way to take it back. */
const undo = (message: string, onUndo: () => void): void =>
  action(message, "Undo", onUndo);

/** Shows a toast. The library loads with the first one, not with the page. */
export const toast = {
  success: show("success"),
  error: show("error"),
  action,
  undo,
};
