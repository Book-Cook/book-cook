// Four units per CSS pixel keep the 1.5px strokes aligned at 16px.
const paths = {
  collapse:
    "M15 9h34a10 10 0 0 1 10 10v26a10 10 0 0 1-10 10H15A10 10 0 0 1 5 45V19A10 10 0 0 1 15 9ZM23 9v46",
  newRecipe:
    "M29 9H17A10 10 0 0 0 7 19v28a10 10 0 0 0 10 10h28a10 10 0 0 0 10-10V35M56 16 34 38 23 41 26 30 48 8a5.656 5.656 0 0 1 8 8Z",
  recipes:
    "M32 16Q20 9 9 9q-4 0-4 4v32q0 4 4 4Q20 49 32 56q12-7 23-7q4 0 4-4V13q0-4-4-4Q44 9 32 16v40",
  plan: "M17 11h30a10 10 0 0 1 10 10v26a10 10 0 0 1-10 10H17A10 10 0 0 1 7 47V21A10 10 0 0 1 17 11ZM19 5v12m26-12v12M8 27h48M22 41a1 1 0 0 1 0 2a1 1 0 0 1 0-2Z",
  groceries:
    "M5 25h54l-6 26a7 7 0 0 1-7 5H18a7 7 0 0 1-7-5ZM17 25 29 7M47 25 35 7M25 36v9m14-9v9",
  pantry:
    "M21 5h22a8 8 0 0 1 8 8v38a8 8 0 0 1-8 8H21a8 8 0 0 1-8-8V13a8 8 0 0 1 8-8ZM13 27h38M23 14v4m0 18v9",
};

/** Inline in the static page so the sidebar can paint before hydration. */
export const SidebarIcon = ({
  name,
}: {
  name: keyof typeof paths;
}): React.ReactElement => (
  <svg
    width={16}
    height={16}
    viewBox="0 0 64 64"
    fill="none"
    stroke="currentColor"
    strokeWidth={6}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    focusable="false"
  >
    <path d={paths[name]} />
  </svg>
);
