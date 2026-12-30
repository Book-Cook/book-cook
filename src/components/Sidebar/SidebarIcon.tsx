// Four units per CSS pixel keep the 1.5px strokes aligned at 16px.
const paths = {
  collapse:
    "M15 9h34a10 10 0 0 1 10 10v26a10 10 0 0 1-10 10H15A10 10 0 0 1 5 45V19A10 10 0 0 1 15 9ZM23 9v46",
  newRecipe:
    "M29 9H17A10 10 0 0 0 7 19v28a10 10 0 0 0 10 10h28a10 10 0 0 0 10-10V35M56 16 34 38 23 41 26 30 48 8a5.656 5.656 0 0 1 8 8Z",
  search: "M28 7a21 21 0 1 1 0 42a21 21 0 0 1 0-42ZM43 43 58 58",
  community:
    "M24 9a11 11 0 1 1 0 22a11 11 0 0 1 0-22ZM5 55c0-10 8-16 19-16s19 6 19 16M43 10a11 11 0 0 1 0 20M50 41c6 3 9 8 9 14",
  home: "M7 27 32 7l25 20v24a6 6 0 0 1-6 6H13a6 6 0 0 1-6-6ZM25 57V37h14v20",
  collections:
    "M13 23h38a6 6 0 0 1 6 6v22a6 6 0 0 1-6 6H13a6 6 0 0 1-6-6V29a6 6 0 0 1 6-6ZM13 15h38M20 7h24",
  plan: "M17 11h30a10 10 0 0 1 10 10v26a10 10 0 0 1-10 10H17A10 10 0 0 1 7 47V21A10 10 0 0 1 17 11ZM19 5v12m26-12v12M8 27h48M22 41a1 1 0 0 1 0 2a1 1 0 0 1 0-2Z",
  groceries:
    "M5 25h54l-6 26a7 7 0 0 1-7 5H18a7 7 0 0 1-7-5ZM17 25 29 7M47 25 35 7M25 36v9m14-9v9",
  pantry:
    "M21 5h22a8 8 0 0 1 8 8v38a8 8 0 0 1-8 8H21a8 8 0 0 1-8-8V13a8 8 0 0 1 8-8ZM13 27h38M23 14v4m0 18v9",
};

/** Inline in the static page so the sidebar can paint before hydration. */
export const SidebarIcon = ({
  name,
  size = 16,
}: {
  name: keyof typeof paths;
  size?: number;
}): React.ReactElement => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 64 64"
    fill="none"
    stroke="currentColor"
    strokeWidth={size > 16 ? 5 : 6}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    focusable="false"
  >
    <path d={paths[name]} />
  </svg>
);
