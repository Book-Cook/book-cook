const STORAGE_KEY = "sidebar-collapsed";

/** Below this width the sidebar starts collapsed until the user picks a side. */
export const SIDEBAR_COMPACT_QUERY = "(max-width: 900px)";

/** The user's explicit choice, or null if they have never toggled the sidebar. */
export const readSidebarPreference = (): boolean | null => {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return stored === null ? null : stored === "1";
  } catch {
    return null;
  }
};

export const writeSidebarPreference = (collapsed: boolean) => {
  try {
    localStorage.setItem(STORAGE_KEY, collapsed ? "1" : "0");
  } catch {
    // Storage can be unavailable (private mode); the choice then lasts the visit.
  }
  document.documentElement.dataset.sidebar = collapsed ? "collapsed" : "expanded";
};

/**
 * Runs before first paint: marks <html> with the sidebar state the user last
 * chose, so the server-rendered sidebar is drawn at its final width.
 */
export const sidebarPreferenceScript = `
(function(){
  try {
    var v = localStorage.getItem(${JSON.stringify(STORAGE_KEY)});
    var c = v === null ? window.matchMedia(${JSON.stringify(SIDEBAR_COMPACT_QUERY)}).matches : v === "1";
    document.documentElement.setAttribute('data-sidebar', c ? 'collapsed' : 'expanded');
  } catch(e) {}
})();
`.trim();
