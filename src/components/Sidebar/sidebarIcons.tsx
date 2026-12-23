/** Drawn at 16px so the same strokes land on the grid in the rail and drawer. */
const icon = (drawing: React.ReactNode): React.ReactElement => (
  <svg
    width={16}
    height={16}
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    strokeWidth={1.5}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    focusable="false"
  >
    {drawing}
  </svg>
);

export const sidebarIcons = {
  collapse: icon(
    <>
      <rect x="1.25" y="2.25" width="13.5" height="11.5" rx="2.5" />
      <path d="M5.75 2.25v11.5" />
    </>,
  ),
  newRecipe: icon(
    <path d="M7.25 2.25h-3a2.5 2.5 0 0 0-2.5 2.5v7a2.5 2.5 0 0 0 2.5 2.5h7a2.5 2.5 0 0 0 2.5-2.5v-3M14 4l-5.5 5.5-2.75.75.75-2.75L12 2a1.414 1.414 0 0 1 2 2Z" />,
  ),
  recipes: icon(
    <path d="M8 4Q5 2.25 2.25 2.25q-1 0-1 1v8q0 1 1 1Q5 12.25 8 14q3-1.75 5.75-1.75q1 0 1-1v-8q0-1-1-1Q11 2.25 8 4v10" />,
  ),
  plan: icon(
    <>
      <rect x="1.75" y="2.75" width="12.5" height="11.5" rx="2.5" />
      <path d="M4.75 1.25v3m6.5-3v3M2 6.75h12" />
      <circle cx="5.5" cy="10.5" r="1" fill="currentColor" stroke="none" />
    </>,
  ),
};
