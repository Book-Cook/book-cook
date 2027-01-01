export const RECENT_RECIPES_KEY = "bookcook.recent";

const KEPT = 8;

/** Ids of the cook's recipes last opened on this device, the latest first. */
export const recentRecipes = (): string[] => {
  try {
    const ids: unknown = JSON.parse(
      window.localStorage.getItem(RECENT_RECIPES_KEY) ?? "[]",
    );
    return Array.isArray(ids) ? ids.map(String) : [];
  } catch {
    return [];
  }
};

export const rememberOpened = (id: string): void => {
  try {
    const others = recentRecipes().filter((other) => other !== id);
    window.localStorage.setItem(
      RECENT_RECIPES_KEY,
      JSON.stringify([id, ...others].slice(0, KEPT)),
    );
  } catch {
    // Storage full or blocked: search shows the newest instead.
  }
};
