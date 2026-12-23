const show =
  (kind: "success" | "error") =>
  (message: string): void =>
    void import("sonner").then(({ toast }) => toast[kind](message));

/** Shows a toast. The library loads with the first one, not with the page. */
export const toast = { success: show("success"), error: show("error") };
