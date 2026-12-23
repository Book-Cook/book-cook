/** Reuse the favicon's silhouette with the current app theme, not the browser theme. */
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
    <use href="/icons/favicon.svg#mark" />
  </svg>
);
