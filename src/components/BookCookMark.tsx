/** Inline the path from public/icons/favicon.svg so the first paint needs no icon request. */
export const BookCookMark = ({
  size,
}: {
  size: number;
}): React.ReactElement => (
  <svg
    aria-hidden="true"
    focusable="false"
    width={size}
    height={size}
    viewBox="0 0 64 64"
    fill="var(--ui-TextPrimary)"
  >
    <path d="M10 33.5A12.5 12.5 0 0 1 18 10A16 16 0 0 1 46 10A12.5 12.5 0 0 1 54 33.5V36.5Q49 36.5 44 37.5Q44.5 31.5 46 27Q40.5 31.25 39 38.75Q35.5 39.8 32 41.5Q28.5 39.8 25 38.75Q23.5 31.25 18 27Q19.5 31.5 20 37.5Q15 36.5 10 36.5ZM10 42C17 42 23.5 43.7 29 46.5V63Q20 58.5 10 58.5ZM54 42C47 42 40.5 43.7 35 46.5V63Q44 58.5 54 58.5Z" />
  </svg>
);
